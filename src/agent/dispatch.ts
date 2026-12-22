import { UnknownOutcome } from "../tools/types.js";
import { diagnosticDifference } from "../tools/difference.js";
import path from "node:path";
import { redact, externalTool } from "../tools/redact.js";
import { invalidateSteps } from "./goal.js";
import { requirement, applyGroups, compareFacts } from "./requirements.js";
import type { AgentEvent, LoopOptions, Session } from "./types.js";
import type { Call } from "./stream.js";
import type { ToolRegistry } from "../tools/registry.js";
import type { ToolResult } from "../tools/types.js";
import { diagnosticsTool } from "../tools/workflow.js";
import { shellTool } from "../tools/shell.js";
import { inspectionPath } from "../tools/sins.js";
import { disk } from "../tools/files.js";
import { clip } from "./context.js";
import { milestoneDetail } from "./recovery.js";

export async function* dispatch(
  call: Call,
  registry: ToolRegistry,
  session: Session,
  opts: LoopOptions,
  requireObservation = false,
): AsyncGenerator<AgentEvent, ToolResult> {
  const start = performance.now();
  const trace = { name: call.name.slice(0, 100), provider: "unknown", access: "unknown" };
  let result: ToolResult | undefined;
  try {
    result = yield* invoke(call, registry, session, opts, trace, requireObservation);
    return result;
  } finally {
    const route = session.route;
    if (route) {
      const status = opts.signal?.aborted
        ? "cancelled"
        : result?.content.startsWith("Action denied")
          ? "denied"
          : result?.pause
            ? "paused"
            : !result || result.isError
              ? "failed"
              : "ok";
      route.audit.push({
        ...trace,
        status,
        ms: Math.round(performance.now() - start),
        size: result?.content.length ?? 0,
      });
      if (route.audit.length > 80) route.audit.shift();
    }
  }
}

async function* invoke(
  call: Call,
  registry: ToolRegistry,
  session: Session,
  opts: LoopOptions,
  trace: { name: string; provider: string; access: string },
  requireObservation: boolean,
): AsyncGenerator<AgentEvent, ToolResult> {
  let validated = false;
  try {
    if (session.route) session.route.tools++;
    let { tool, args } = registry.resolve(call.name, call.arguments);
    validated = true;
    // A profile alias won't exist in a subprocess. Resolve only this exact
    // built-in operation, with the same approval, goal and audit as diagnostics.
    if (
      tool.name === "shell" &&
      tool.call === shellTool.call &&
      inspectionPath(String(args.command)) &&
      registry.tools.some(
        (t) => t.name === "diagnostics" && t.call === diagnosticsTool.call && t.needsApproval,
      )
    ) {
      ({ tool, args } = registry.resolve("diagnostics", call.arguments));
    }
    trace.name = tool.name;
    trace.provider = tool.provider ?? "native";
    trace.access =
      tool.access ?? (tool.effect === "edit" ? "write" : tool.needsApproval ? "unknown" : "read");
    const ctx = { signal: opts.signal, workspace: opts.workspace ?? disk, session };
    ctx.signal?.throwIfAborted();
    const goal = session.goal?.status === "active" ? session.goal : undefined;
    const binding = tool.groupedInput;
    const groups =
      goal &&
      binding &&
      (!binding.applies || binding.applies(goal.objective)) &&
      requirement(goal.objective, binding.members)?.groups;
    yield { type: "tool_start", name: tool.name, id: call.id, args };
    if (requireObservation && tool.effect === "edit")
      return {
        isError: true,
        rejectedBeforeEdit: true,
        content:
          "Repeated repair failed. No edit attempted. Inspect the current implementation or run a focused probe before another edit. Use that evidence to test a different hypothesis.",
      };
    if (ctx.workspace !== disk && ctx.workspace.writableFiles && tool.effect === "edit") {
      const allowed = ctx.workspace.writableFiles;
      const target = registry.editTarget(call.name, call.arguments, session.cwd);
      const files = target ? [target] : registry.batchTargets(call.name, call.arguments, session.cwd);
      if (
        files.some((file) => !allowed.includes(path.relative(session.root, file).split(path.sep).join("/")))
      )
        return {
          isError: true,
          rejectedBeforeEdit: true,
          content:
            "Request rejected before editing. Use only these writable paths: " +
            allowed.join(", ") +
            ". Do not create extra files. Verify the allowed deliverables.",
        };
    }
    if (ctx.workspace !== disk && tool.virtual && !tool.virtual.accepts(args, ctx))
      throw Error(tool.virtual.description);
    if (groups && binding) {
      args = structuredClone(args);
      applyGroups(args, binding, groups);
      args = registry.resolve(tool.name, JSON.stringify(args)).args;
    }
    const priorEvidence = goal?.evidence;
    // A prepared edit has no side effects. Reject unmet requirements and
    // unchanged retries before asking for approval or invalidating good proof.
    const edit = tool.effect === "edit" ? await tool.prepare?.(args, ctx) : undefined;
    const proposal = edit?.proposal;
    const comparison = goal && proposal && compareFacts(goal.objective, proposal.facts);
    if (goal && proposal && comparison) {
      if (comparison.errors.length) {
        goal.feedback = clip("Before exporting, repair: " + comparison.errors.join("; "), 1200);
        goal.evidence = "";
        throw Error(goal.feedback);
      }
      if (goal.artifact?.target === proposal.target && goal.artifact.digest === proposal.digest)
        return {
          content: "Unchanged output already created. No copy written. Verify using " + goal.artifact.check,
        };
    }
    if (tool.effect === "edit") {
      session.verification = "";
      session.reviewed = false;
    }
    if (
      goal &&
      (tool.effect === "verify" ||
        tool.effect === "edit" ||
        (tool.needsApproval && trace.access !== "read" && trace.access !== "network"))
    ) {
      goal.evidence = "";
      if (goal.artifact) goal.artifact.verified = false;
      invalidateSteps(goal);
      goal.lastCheck = undefined;
      if (tool.effect === "verify") {
        goal.pendingRetest = false;
        goal.attempts++;
        goal.feedback = "Verification did not complete.";
        if (goal.command && (args.command !== goal.command || session.cwd !== session.root))
          throw Error("Required diagnostics command in project root: " + goal.command);
        for (const [index, step] of goal.steps.entries()) {
          ctx.signal?.throwIfAborted();
          const id = call.id + "-step-" + index;
          const isolated = {
            ...session,
            goal: undefined,
            messages: [],
            versions: {},
            changed: [],
            todos: [],
            editFailures: {},
          };
          const probe = yield* dispatch(
            { id, name: tool.name, arguments: JSON.stringify({ command: step.command }) },
            registry,
            isolated,
            opts,
          );
          ctx.signal?.throwIfAborted();
          const regression = step.state === "stale";
          step.state = probe.isError ? "failed" : "passed";
          step.detail = milestoneDetail(probe.content, !!probe.isError);
          yield { type: "tool_result", name: tool.name, id, isError: !!probe.isError, content: step.detail };
          yield {
            type: "notice",
            message: "Milestone " + (index + 1) + " " + step.state + " - " + step.label,
          };
          if (probe.isError) {
            goal.feedback =
              (regression ? "Regression: " : "Milestone failed: ") + step.label + " - " + step.detail;
            session.verification = "Failed " + step.label;
            return probe.pause || probe.content.startsWith("Action denied")
              ? probe
              : { isError: true, content: goal.feedback };
          }
        }
      }
    }
    const prepared = tool.effect === "edit" ? edit : await tool.prepare?.(args, ctx);
    if (tool.needsApproval) {
      const decision = await opts.approve?.(
        { tool: tool.name, args, preview: prepared?.preview },
        ctx.signal,
      );
      if (!decision?.allow)
        return {
          isError: true,
          pause: true,
          content: "Action denied. Do not retry. " + (decision?.feedback ?? ""),
        };
    }
    ctx.signal?.throwIfAborted();
    const startCwd = ctx.session.cwd;
    const result = prepared ? await prepared.execute() : await tool.call(args, ctx);
    if (tool.name === "diagnostics" && result.isError) {
      const detail = diagnosticDifference(result.content);
      if (detail) result.content = "First structured mismatch: " + detail + "\n" + result.content;
    }
    if (externalTool(tool.name)) result.content = redact(result.content);
    if (goal && proposal && comparison && !result.isError && !goal.command) {
      goal.artifact = {
        target: proposal.target,
        digest: proposal.digest,
        check: proposal.check,
        required: comparison.checked,
        verified: false,
      };
      goal.feedback = "";
    }
    if (tool.effect === "verify") {
      if (goal) {
        if (!result.isError && (goal.artifact || result.observation)) {
          const actual = result.observation;
          const { errors, checked } = compareFacts(goal.objective, actual?.facts ?? []);
          if (goal.artifact) {
            if (actual?.digest !== goal.artifact.digest)
              errors.push("Wrong or stale output. Run " + goal.artifact.check);
            for (const label of goal.artifact.required)
              if (!checked.includes(label)) errors.push("No measurements for " + label);
            goal.artifact.verified = !errors.length;
          }
          if (errors.length) {
            result.isError = true;
            result.content = "Requirements failed: " + errors.join("; ");
          } else if (checked.length)
            result.content = "Checked against the objective: " + checked.join(", ") + "\n" + result.content;
        }
        goal.lastCheck =
          result.isError || tool.name !== "diagnostics" || !tool.needsApproval
            ? undefined
            : { cwd: startCwd, args };
        goal.feedback = result.isError ? clip(result.content, 1200) : "";
        if (!result.isError) {
          const evidence = [
            String(args.command ?? tool.name),
            ...goal.steps.map((step) => "Passed milestone: " + step.label),
            result.content,
          ].join("\n");
          goal.evidence = clip(
            goal.command ? evidence : [priorEvidence, evidence].filter(Boolean).join("\n"),
            4800,
          );
          goal.verifiedInputs = {
            ...goal.dependencies,
            ...Object.fromEntries(
              [...new Set([...(goal.inputs ?? []), ...session.changed])]
                .filter((file) => Object.hasOwn(session.versions, file))
                .map((file) => [file, session.versions[file]]),
            ),
          };
        }
      }
      session.verification =
        (result.isError ? "Failed " : "Passed ") + clip(String(args.command ?? tool.name), 300);
    }
    if (!result.isError) {
      if (tool.effect === "edit") {
        if (goal?.command && goal.attempts && goal.feedback) goal.pendingRetest = true;
        session.verification = "";
        session.reviewed = false;
      }
      if (tool.effect === "review") session.reviewed = true;
    }
    return result;
  } catch (err) {
    return {
      isError: true,
      ...(!validated ? { invalidRequest: true } : {}),
      pause: err instanceof UnknownOutcome,
      content: "Error: " + redact(err instanceof Error ? err.message : String(err)),
    };
  }
}
