import { stateProbe } from "../../src/tools/stateProbe.js";
import { functionProbe } from "../../src/tools/functionProbe.js";
import { modCases } from "./modding.js";
import { modCheck, modIni } from "../../src/tools/mods.js";
import { modPackage, modArchive } from "../../src/tools/modArchives.js";
import { repositoryMap, grepTool } from "../../src/tools/repository.js";
import { serviceFixture } from "./services.js";
import { sampling } from "../../src/api/client.js";
import { browserProbe } from "../../src/tools/browserProbe.js";
import { calculateTool } from "../../src/tools/calculate.js";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { agentLoop, createSession } from "../../src/agent/loop.js";
import { checkpointState } from "../../src/agent/store.js";
import { redact } from "../../src/tools/redact.js";
import type { LoopOptions } from "../../src/agent/types.js";
import type { ServerInfo } from "../../src/api/client.js";
import {
  rangeEditTool,
  batchEditTool,
  fileEditTool,
  fileWriteTool,
  multiEditTool,
  patchTool,
  version,
  type Workspace,
} from "../../src/tools/files.js";
import { fileReadTool } from "../../src/tools/fileRead.js";
import { todoTool } from "../../src/tools/workflow.js";
import type { Tool } from "../../src/tools/types.js";
import { grade, type Scenario, type Stage } from "./cases.js";

// Called only after both public diagnostics and the separate challenge passed.
export function passedAssertions(c: Scenario) {
  return [c.examples, c.challenge]
    .flatMap((group) =>
      Object.entries(group).map(([name, test]) => (test === "true" ? name : name + " => " + test)),
    )
    .join("\n")
    .slice(0, 1000);
}

export function project(c: Scenario) {
  const root = path.resolve("/bridge-bench");
  const files = new Map(Object.entries(c.initial));
  const binary = (name: string) => name.startsWith("bridge-packages/") || !!c.binaryInputs?.includes(name);
  const workspace: Workspace = {
    writableFiles: c.writable,
    async list() {
      return [...files.keys()];
    },
    async read(key) {
      const name = path.relative(root, key).split(path.sep).join("/");
      if (binary(name)) return null;
      return files.get(name) ?? null;
    },
    async readBinary(key) {
      const name = path.relative(root, key).split(path.sep).join("/");
      if (!binary(name) || !files.has(name)) return null;
      return Buffer.from(files.get(name)!, "base64");
    },
    async createBinary(key, data) {
      const name = path.relative(root, key).split(path.sep).join("/");
      if (
        !name.startsWith("bridge-packages/") ||
        !c.writable.includes(name) ||
        files.has(name) ||
        data.length > 90000
      )
        throw Error("Not an allowed new package");
      files.set(name, data.toString("base64"));
    },
    async publish(key, before, after) {
      const name = path.relative(root, key).split(path.sep).join("/");
      if (
        path.isAbsolute(name) ||
        name.split("/").some((p) => !p || p === ".." || p.includes(":")) ||
        !c.writable.includes(name) ||
        after.length > 90000
      )
        throw Error("Only edit " + c.writable.join(", "));
      if ((files.get(name) ?? null) !== before) throw Error("Stale edit");
      files.set(name, after);
    },
  };
  return { root, files, workspace };
}

export async function trial(
  c: Scenario,
  mode: "single" | "team" | "auto",
  server: ServerInfo,
  timeout: number,
  repeat: number,
  client?: LoopOptions["client"],
  revision?: string,
  coderTrial?: LoopOptions["coderTrial"],
) {
  const { root, files, workspace } = project(c);
  const started = performance.now();
  let firstWorkingMs: number | undefined;
  let lastVerifiedMs: number | undefined;
  const counts: Record<string, number> = Object.create(null);
  const usage: Record<string, { calls: number; input: number; output: number; missing: number }> = {};
  const reviews: { role: string; run: number; verdict: string; finding?: string }[] = [];
  const failures: { name: string; detail: string }[] = [];
  const browserEvidence: string[] = [];
  const repeated = new Set<string>();
  const readPaths = new Set<string>();
  let repeatCalls = 0,
    parallelReviews = 0,
    failedCalls = 0,
    completed = false,
    stopped = "",
    recoveryHints = 0,
    duplicateChars = 0,
    checks = 0,
    compactions = 0;
  const signal = AbortSignal.timeout(timeout);
  const fixture = await serviceFixture(c.id);
  const challenges: { passed: boolean; elapsedMs: number; issue?: string }[] = [];
  const mod = modCases.some((x) => x.id === c.id);
  const pack = c.writable.some((name) => name.startsWith("bridge-packages/"));
  const expectedTool = pack ? "mod_archive" : mod && c.id !== "legacy-video" ? "mod_check" : undefined;
  const checkedNames = pack
    ? c.writable.filter((n) => n.startsWith("bridge-packages/"))
    : c.id === "mod-order"
      ? Object.keys(c.initial)
      : c.writable;
  const currentStamp = () => version(JSON.stringify(checkedNames.map((n) => [n, files.get(n)])));
  let observedStamp: string | undefined;
  const observedTool = () => observedStamp !== undefined && currentStamp() === observedStamp;
  const qualifying = new Set<string>();
  const check = async (stage: Exclude<Stage, "heldOut">, abort?: AbortSignal) => {
    checks++;
    if (expectedTool && !observedTool())
      return {
        isError: true,
        content:
          "Run " +
          expectedTool +
          " on the current " +
          (c.id === "luanti-item"
            ? "mod.conf and lua list containing init.lua"
            : c.id === "mod-order"
              ? "three manifest paths"
              : "output") +
          " successfully before diagnostics.",
      };
    if (fixture?.missing().length)
      return {
        isError: true,
        content: "Read missing records via " + fixture.tool.name + ": " + fixture.missing().join(", "),
      };
    const failures = await grade(c, files, stage, abort);
    if (!failures.length) {
      firstWorkingMs ??= Math.round(performance.now() - started);
      if (stage === "challenge") lastVerifiedMs = Math.round(performance.now() - started);
    }
    return {
      content: failures.length
        ? "Failed: " + failures.join("; ")
        : stage === "challenge"
          ? "Passed assertions:\n" + passedAssertions(c)
          : "Behavior checks passed: " + Object.keys(c[stage]).join(", "),
      isError: !!failures.length,
    };
  };
  const steps = c.milestones ?? [];
  const commands = steps.map((_, i) => "probe-" + (i + 1));
  const prefix = steps.map((step, i) => '--step "' + commands[i] + '" "' + step.label + '" ').join("");
  const milestones: string[] = [];
  const tools: Tool[] = [
    ...(fixture ? [fixture.tool] : []),
    ...(c.writable.some((p) => p.endsWith(".js")) ? [functionProbe] : []),
    ...(pack ? [modPackage, modArchive] : mod ? [modCheck, modIni] : []),
    ...(Object.keys(c.initial).filter((n) => n.endsWith(".js")).length > 2 ? [repositoryMap, grepTool] : []),
    ...(c.writable.includes("index.html") || c.initial["index.html"]
      ? [browserProbe, stateProbe, rangeEditTool]
      : []),
    fileReadTool,
    batchEditTool,
    fileEditTool,
    fileWriteTool,
    multiEditTool,
    patchTool,
    todoTool,
    calculateTool,
    {
      name: "diagnostics",
      effect: "verify",
      description: "Run behavior tests. Use command test.",
      parameters: {
        type: "object",
        properties: { command: { type: "string", enum: ["test", ...commands] } },
        required: ["command"],
      },
      async call(args, ctx) {
        const step = steps[commands.indexOf(String(args.command))];
        if (step) {
          const failures = await step.check(files, ctx.signal);
          return {
            isError: !!failures.length,
            content: failures.join("; ") || step.observation?.(files) || step.label + " passed",
          };
        }
        return check("examples", ctx.signal);
      },
    },
    {
      name: "git_diff",
      effect: "review",
      description: "Inspect recorded patches.",
      parameters: { type: "object", properties: {} },
      async call(_, ctx) {
        return { content: ctx.session.patches || "No changes" };
      },
    },
  ];
  let session = createSession(
    server.model,
    server.contextWindow,
    "You are a coding agent in a virtual project. Use structured tools to implement the request. Read existing files before editing. No network, eval or storage. Only use imports required by the requested framework. Use only the specified files and formats. After editing call diagnostics with command test and git_diff, then answer briefly. No other files. Available files: " +
      [...files.keys()].join(", ") +
      ". Writable: " +
      c.writable.join(", ") +
      ".",
  );
  session.root = session.cwd = root;
  let resumed = false,
    finalAnswer = "";
  const routeBeforeResume = [];
  // Long trials can spend minutes in a single generation. Emit counters only,
  // never tool arguments, model text, file names or fixture data.
  const progress = client
    ? undefined
    : setInterval(() => {
        const elapsed = Math.round((performance.now() - started) / 1000);
        const calls = Object.values(usage).reduce((n, u) => n + u.calls, 0);
        const actions = Object.values(counts).reduce((n, count) => n + count, 0);
        const passed = session.goal?.steps.filter((step) => step.state === "passed").length ?? 0;
        console.log(
          `  ${elapsed}s / ${timeout / 1000}s | model calls ${calls} | tools ${actions} | checks ${checks} | milestones ${passed}/${steps.length} | errors ${failedCalls}`,
        );
      }, 60000).unref();
  try {
    for (let phase = 0; phase < (c.resumeAfterCheck ? 2 : 1); phase++) {
      let restart = false;
      let snapshot = "";
      for await (const event of agentLoop(
        phase ? "/goal resume" : "/goal " + prefix + '--check "test" ' + c.task,
        session,
        {
          client,
          coderTrial,
          checkpoint: c.resumeAfterCheck
            ? async (s) => {
                snapshot = JSON.stringify(checkpointState(s));
              }
            : undefined,
          signal,
          workspace,
          tools,
          team: mode === "auto" ? undefined : mode === "team",
          adaptive: mode === "auto",
          verificationScope:
            "Checks used isolated fixtures only. No live service or deployment was verified.",
          maxTurns: 40,
          verify: async (s) => {
            const start = performance.now();
            const result = await check("challenge", s);
            challenges.push({
              passed: !result.isError,
              elapsedMs: Math.round(performance.now() - start),
              issue: result.isError ? result.content.slice(0, 400) : undefined,
            });
            return result;
          },
          approve: async () => ({ allow: true }),
          onUsage(role, u) {
            const x = (usage[role] ??= { calls: 0, input: 0, output: 0, missing: 0 });
            x.calls++;
            x.input += u?.prompt_tokens ?? 0;
            x.output += u?.completion_tokens ?? 0;
            if (!u) x.missing++;
          },
        },
      )) {
        if (event.type === "notice" && (event.reportRole === "reviewer" || event.reportRole === "tester")) {
          const latest = session.goal?.reports.find((r) => r.role === event.reportRole);
          if (latest)
            reviews.push({
              role: latest.role,
              run: latest.run,
              verdict: latest.verdict,
              finding: latest.verdict === "revise" ? latest.summary.slice(0, 240) : undefined,
            });
        }
        if (event.type === "notice" && event.message.startsWith("Milestone ")) milestones.push(event.message);
        if (event.type === "tool_start") {
          if (event.name === "file_read" && typeof event.args.file_path === "string") {
            const pathName = path
              .relative(root, path.resolve(root, event.args.file_path))
              .split(path.sep)
              .join("/");
            if (files.has(pathName)) readPaths.add(pathName);
          }
          if (event.name === expectedTool) {
            const supplied = [event.args.manifests, event.args.lua, event.args.archives]
              .flatMap((a) => (Array.isArray(a) ? a : []))
              .filter((v) => typeof v === "string")
              .map((n) => path.resolve(root, n));
            if (checkedNames.every((n) => supplied.includes(path.resolve(root, n)))) qualifying.add(event.id);
          }
          counts[event.name] = (counts[event.name] ?? 0) + 1;
          const key = version(event.name + JSON.stringify(event.args));
          if (repeated.has(key)) repeatCalls++;
          repeated.add(key);
        }
        if (event.type === "tool_result" && !event.isError) {
          if (event.name === expectedTool && qualifying.has(event.id)) observedStamp = currentStamp();
        }
        if (
          event.type === "tool_result" &&
          ["browser_probe", "state_probe"].includes(event.name) &&
          browserEvidence.length < 5
        )
          browserEvidence.push(event.content.slice(0, 1000));
        if (event.type === "tool_result" && event.isError) {
          failedCalls++;
          if (failures.length < 16) failures.push({ name: event.name, detail: event.content.slice(0, 320) });
        }
        if (event.type === "notice") {
          if (event.parallelReview) parallelReviews++;
          if (event.message.startsWith("Recovery:")) recoveryHints++;
          duplicateChars += Number(event.message.match(/^Removed duplicate tool output .([0-9]+)/)?.[1] ?? 0);
        }
        if (event.type === "notice" && event.message.includes("Compacted")) compactions++;
        if (event.type === "notice" && /^(explorer|planner|reviewer|tester) started/.test(event.message))
          console.log("  " + event.message);
        if (event.type === "error") stopped = event.message.slice(0, 400);
        if (
          event.type === "tool_result" &&
          event.name === "diagnostics" &&
          !/-step-\d+$/.test(event.id) &&
          !event.isError &&
          !phase &&
          c.resumeAfterCheck &&
          firstWorkingMs != null
        ) {
          restart = true;
          break;
        }
        if (event.type === "turn_complete") {
          completed = true;
          finalAnswer = redact(String(event.message.content ?? "")).slice(0, 1000);
        }
      }
      if (!restart) break;
      routeBeforeResume.push(session.route);
      session = Object.assign(
        createSession(session.model, session.contextWindow, session.systemPrompt),
        JSON.parse(snapshot),
      );
      if (session.goal) session.goal.status = "paused";
      resumed = true;
    }
  } catch (e) {
    stopped = String(e).slice(0, 400);
  } finally {
    clearInterval(progress);
    await fixture?.close();
  }
  const seconds = Math.round((performance.now() - started) / 100) / 10;
  const timedOut = signal.aborted;
  if (timedOut) completed = false;
  const results: Record<string, string[]> = {};
  if (!client && seconds >= 60) console.log("  Agent stopped. Scoring the final workspace independently.");
  let infrastructure =
    /Karen coding lock|Karen is switching modes|Coder is parked|Karen workload lock|connection error|cannot reach the model server|does not advertise turing|turing context decreased|ECONNRESET|EHOSTUNREACH|ENETUNREACH|ECONNREFUSED|browserType.launch|Executable doesn.t exist|fetch failed/i.test(
      stopped,
    );
  for (const stage of ["examples", "challenge", "heldOut"] as const) {
    try {
      results[stage] = await grade(c, files, stage);
    } catch (e) {
      results[stage] = [String(e).slice(0, 260)];
      if (/Lab unavailable|browserType.launch|Executable doesn't exist/.test(String(e)))
        infrastructure = true;
    }
  }
  if (expectedTool && !observedTool()) results.tools = ["Missing verification " + expectedTool];
  if (c.resumeAfterCheck && !resumed) results.resume = ["No successful slice to resume"];
  if (fixture?.missing().length)
    results.evidence = ["Missing service records " + fixture.missing().join(", ")];
  const correct = Object.values(results).every((f) => !f.length);
  return {
    id: c.id,
    revision,
    sampling: sampling(server.model, coderTrial),
    ...(c.resumeAfterCheck ? { resumed, routeBeforeResume } : {}),
    ...(finalAnswer
      ? {
          finalAnswer,
          answerEvidence: {
            mentionsCheck: /check|verified|tested|pass/i.test(finalAnswer),
            identifiesChanges: [...files].some(
              ([file, body]) => body !== c.initial[file] && finalAnswer.includes(path.basename(file)),
            ),
            statesScope: /fixture|synthetic|simulat|offline|untested/i.test(finalAnswer),
          },
        }
      : {}),
    timedOut,
    failures,
    browserEvidence,
    route: session.route,
    availableTools: tools.map((t) => t.name),
    mode,
    repeat,
    timeout,
    model: server.model,
    context: server.contextWindow,
    fixture: version(
      JSON.stringify(c) +
        String(c.exercise) +
        (c.milestones?.map((step) => String(step.check) + String(step.observation ?? "")).join("") ?? "") +
        (c.evaluate ? String(c.evaluate) : ""),
    ).slice(0, 16),
    passed: completed && correct,
    completed,
    correct,
    falseCompletion: completed && !correct && !infrastructure,
    infrastructure,
    stopped,
    seconds,
    firstWorkingMs,
    afterVerificationMs:
      lastVerifiedMs == null ? undefined : Math.max(0, Math.round(seconds * 1000) - lastVerifiedMs),
    usage,
    tools: counts,
    milestones,
    reviews,
    roles: session.goal?.reports.map(({ role, run, verdict, reads }) => ({
      role,
      run,
      verdict,
      reads: reads.length,
    })),
    repeatCalls,
    parallelReviews,
    readPaths: [...readPaths],
    failedCalls,
    challenges,
    checks,
    recoveryHints,
    duplicateChars,
    compactions,
    changed: [...files].filter(([name, v]) => v !== c.initial[name]).map(([n]) => n),
    results,
  };
}
export type Result = Awaited<ReturnType<typeof trial>>;
