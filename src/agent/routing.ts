import { z } from "zod";
import { skillId } from "./skills.js";
import { generatorGuide, scenarioHint, sinsRequest } from "../tools/sins.js";

const guidance = {
  modding:
    "Identify game, target version and loader. Work in a separate mod folder. Use mod_check for metadata and Lua and mod_archive for existing indexes. For legacy text use mod_text with the known encoding. Use mod_ini after file_read for section-specific settings. Preserve unrelated settings, game files and saves. Package original files only when requested. Inspect the result with mod_archive. Do not rewrite a successful package. After validation run diagnostics and git_diff. Report exactly what was statically verified and what needs in-game testing.",
  answer: "Answer directly. Inspect sources only if facts depend on the workspace.",
  fix: "Read the relevant code, make the smallest supported change and test the affected behavior.",
  operations:
    "Inspect actual records, calculate before changing settings and compare preserved fields. Avoid hypothetical code changes.",
  refactor:
    "Use repository_map when available. Map definitions, callers and tests first. Use batch_edit if available for identical replacements after reading all files. Update dependents together and check remaining references.",
  application:
    "Build the smallest runnable journey first. Use browser_probe if available to inspect actual controls, errors and state before styling. Extend one tested behavior at a time.",
  diagnosis:
    "Reproduce, compare competing causes with a discriminating observation, repair, and retest earlier behavior.",
  research: "Use permitted sources. Report provenance, conflicts and unresolved uncertainty.",
};
export const routeSchema = z.object({
  direct: z.boolean().optional(),
  requestLog: z
    .array(
      z.object({
        role: z.string(),
        finish: z.string(),
        ms: z.number(),
        prompt: z.number().optional(),
        completion: z.number().optional(),
        cached: z.number().optional(),
        settings: z.record(z.number()),
        estimatedPrompt: z.number().optional(),
        outputLimit: z.number().optional(),
        prefixHash: z.string().optional(),
      }),
    )
    .max(160)
    .default([]),
  trimmed: z.number().default(0),
  summarized: z.number().default(0),
  duplicateChars: z.number().default(0),
  unchangedCalls: z.number().default(0),
  skills: z.array(skillId).max(3).optional(),
  audit: z
    .array(
      z.object({
        name: z.string(),
        provider: z.string(),
        access: z.string(),
        status: z.enum(["ok", "failed", "paused", "denied", "cancelled"]),
        ms: z.number(),
        size: z.number(),
      }),
    )
    .max(80)
    .default([]),
  kind: z.enum([
    "modding",
    "answer",
    "fix",
    "operations",
    "refactor",
    "application",
    "diagnosis",
    "research",
  ]),
  reason: z.string(),
  limit: z.number().int().positive(),
  turns: z.number(),
  tools: z.number(),
  errors: z.number(),
  input: z.number(),
  output: z.number(),
  requests: z.number(),
  missing: z.number(),
  byRole: z.record(z.number()).default({}),
  peakPrompt: z.number().default(0),
  cached: z.number().optional(),
  inferenceMs: z.number().default(0),
  toolMs: z.number().default(0),
  firstEventMs: z.number().default(0),
  elapsedMs: z.number(),
  team: z.boolean(),
});
export type Route = z.infer<typeof routeSchema>;

// A host may restrict edits to a single target. An explicit user limit is also
// useful for scheduling, but never confers write permission or changes scope.
export function directTask(task: string, writable?: readonly string[]) {
  if (
    /\b(?:plan|planning|checklist|todos?|todo_write|milestones?|stages?|steps?|phases?|multi[- ]file|across files)\b/i.test(
      task,
    )
  )
    return false;
  if (writable) return writable.length === 1;
  return /\b(?:edit|modify|change|update|write)\s+only\s+\S+\.\w{1,12}[.!]?\s*$/i.test(task.trim());
}

export function classify(text: string, goal: boolean, override?: boolean): Route {
  const t = text.toLowerCase();
  const kind: Route["kind"] =
    sinsRequest.test(t) ||
    /\b(mods?|modding|cosmoteer|mod\.rules|fabric\.mod\.json|mod\.conf|mod\.ini|pwads?|pk3|quake pak|luanti)\b/.test(
      t,
    )
      ? "modding"
      : /\b(debug|diagnose|troubleshoot|reproduce|regression|keeps failing|timeout|crashes?)\b/.test(t)
        ? "diagnosis"
        : /\b(refactor|rename|migrate|multi[- ]file|all callers|across (files|packages))\b/.test(t)
          ? "refactor"
          : /\b(build|implement|make|develop|create|scaffold)\b/.test(t) &&
              /\b(app|application|webapp|game|dashboard|website|from scratch|end.to.end)\b/.test(t)
            ? "application"
            : /\b(inventory|service|printer|disk|free space|capacity|dns|ports?|configuration|settings)\b/.test(
                  t,
                )
              ? "operations"
              : /\b(research|compare libraries|look up|find documentation)\b/.test(t)
                ? "research"
                : !goal && /^(hi\b|hello\b|what\b|why\b|explain\b|how\b|where\b|describe\b)/.test(t.trim())
                  ? "answer"
                  : "fix";
  const team = goal && (override ?? ["application", "refactor"].includes(kind));
  return {
    requestLog: [],
    trimmed: 0,
    summarized: 0,
    duplicateChars: 0,
    unchangedCalls: 0,
    audit: [],
    kind,
    team,
    reason:
      (goal && override !== undefined ? "Explicit or restored mode. " : "") +
      (sinsRequest.test(t)
        ? "Inspect local examples first with mod_archive. Set member to read each relevant JSON inside a ZIP. " +
          scenarioHint +
          " " +
          generatorGuide +
          " Keep originals intact. Avoid shell packaging. Run diagnostics and git_diff after edits. Distinguish static checks from in-game testing."
        : guidance[kind]),
    limit: goal ? 100 : kind === "answer" ? 16 : 100,
    turns: 0,
    tools: 0,
    errors: 0,
    input: 0,
    output: 0,
    requests: 0,
    missing: 0,
    byRole: {},
    peakPrompt: 0,
    inferenceMs: 0,
    toolMs: 0,
    firstEventMs: 0,
    elapsedMs: 0,
  };
}
export function routeStatus(r?: Route) {
  return r
    ? [
        r.kind,
        ...(r.skills?.length ? [r.skills.join("+")] : []),
        r.team ? "team" : "solo",
        r.turns + "/" + r.limit + " turns",
        r.tools + " tools",
        r.errors + " failures",
        r.requests + " requests",
        r.peakPrompt + " peak prompt tokens",
        r.unchangedCalls + " unchanged repeats",
        r.input + r.output + " reported tokens" + (r.missing ? " (partial)" : ""),
        Math.round(r.elapsedMs / 100) / 10 + "s",
      ].join(" | ") +
        "\n" +
        r.reason +
        (r.audit.length
          ? "\nRecent operations: " +
            r.audit
              .slice(-5)
              .map((a) => a.name + " " + a.status + " (" + a.ms + "ms)")
              .join(", ")
          : "")
    : "";
}

export function singleStarMap(task: string) {
  return (
    sinsRequest.test(task) &&
    !/\b(?:generator|generated|procedural|multi[- ]star|MCP|shell|script)\b/i.test(task) &&
    /\b(?:single|one)[ -](?:\w+ )?star\b|\b(?:our|the) solar system\b/i.test(task) &&
    /\b(?:make|build|create|design)\b/i.test(task)
  );
}
export const mapGuidance =
  "For a new single-star map: call sins_examples first. Use a fixed example from its results. Inspect with mod_archive if needed. Use sins_map ONCE with your ordered orbital design, a fresh output filename and the inspected example. Do not include the star in bodies. List two different planet names in homes for opponents unless a solo map is requested. If moons are requested, list their names in the moons array of each parent planet. Never list moons as separate orbits. Use a bare filename with underscores. It creates and packages the entire map directly. No shell, file_write or mod_package needed. Run diagnostics with staticCheck from sins_map, then git_diff. Explain compressed distances and gameplay compromises. Only claim static checks.";
