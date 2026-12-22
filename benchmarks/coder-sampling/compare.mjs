// Usage: node benchmarks/coder-sampling/compare.mjs <BridgeBench sampling-pair directory>
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { join } from "node:path";
const dir = process.argv[2];
if (!dir) throw Error("Supply one sampling-pair directory");
const read = (name) => JSON.parse(readFileSync(join(dir, name + ".json"), "utf8"));
const manifest = read("manifest"),
  rows = read("results");
const profiles = ["baseline", "qwen"];
assert.equal(manifest.model, "qwen3-coder");
assert.ok(manifest.coderProfiles && manifest.mode === "auto");
assert.equal(manifest.seeds.length, manifest.repeats);
assert.equal(new Set(manifest.seeds).size, manifest.repeats);
const pairs = new Map();
const routes = (r) => [...(r.routeBeforeResume ?? []), r.route].filter(Boolean);
for (const row of rows) {
  const { profile, seed } = row.sampling;
  assert.ok(profiles.includes(profile));
  assert.equal(row.revision, manifest.revision);
  assert.equal(row.model, manifest.model);
  assert.equal(row.context, manifest.context);
  assert.equal(row.timeout, manifest.timeout * 1000);
  assert.equal(row.mode, manifest.mode);
  assert.equal(row.sampling.layout, manifest.sampling.layout);
  assert.equal(row.sampling.specialist, manifest.sampling.specialist);
  assert.equal(row.sampling.lead, manifest.coderProfiles[profile].temperature);
  assert.ok(manifest.selected.includes(row.id));
  assert.equal(seed, manifest.seeds[row.repeat - 1]);
  const key = row.id + " " + seed;
  const pair = pairs.get(key) ?? {};
  assert.ok(!pair[profile], "Duplicate " + key + " " + profile);
  pair[profile] = row;
  pairs.set(key, pair);
  if (row.infrastructure) continue;
  for (const route of routes(row)) {
    assert.equal(route.requests, route.requestLog.length, "Incomplete request log");
    for (const req of route.requestLog) {
      const expected = { ...manifest.coderProfiles[req.role === "lead" ? profile : "baseline"], seed };
      if (!["lead", "assessment", "summary"].includes(req.role))
        expected.temperature = manifest.sampling.specialist;
      assert.deepEqual(req.settings, expected, key + " " + req.role);
    }
  }
}
assert.equal(pairs.size, manifest.selected.length * manifest.repeats, "Incomplete paired run");
const ready = [];
let excluded = 0;
const verdict = (r) =>
  r.infrastructure
    ? "infra"
    : r.timedOut
      ? "timeout"
      : r.passed
        ? "pass"
        : r.falseCompletion
          ? "false completion"
          : r.correct
            ? "unfinished"
            : "failed";
const results = [];
for (const [key, { baseline: a, qwen: b }] of pairs) {
  assert.ok(a && b, "Missing partner for " + key);
  assert.equal(a.fixture, b.fixture, key + " fixture changed");
  assert.deepEqual(a.availableTools, b.availableTools, key + " tools changed");
  if (a.infrastructure || b.infrastructure) excluded++;
  else ready.push([a, b]);
  results.push([
    a.id,
    a.sampling.seed,
    verdict(a),
    verdict(b),
    a.seconds,
    b.seconds,
    a.route?.unchangedCalls,
    b.route?.unchangedCalls,
  ]);
}
const sum = (a, fn) => a.reduce((s, x) => s + (fn(x) ?? 0), 0);
const groups = profiles.map((_, i) => ready.map((p) => p[i]));
const metrics = groups.map((group) => {
  const turns = group.flatMap(routes);
  const requests = turns.flatMap((r) => r.requestLog);
  const lead = requests.filter((r) => r.role === "lead");
  const elapsed = sum(group, (r) => r.seconds);
  const passes = group.filter((r) => r.passed).length;
  const counted = requests.filter((r) => r.cached != null);
  const prompt = sum(counted, (r) => r.prompt);
  return {
    "Completed and correct": passes + "/" + group.length,
    "Correct artifacts": group.filter((r) => r.correct).length,
    "False completions": group.filter((r) => r.falseCompletion).length,
    Timeouts: group.filter((r) => r.timedOut).length,
    "Agent seconds": elapsed.toFixed(1),
    "Passes per agent hour": elapsed ? ((passes * 3600) / elapsed).toFixed(2) : "unknown",
    "Repeated tool requests": sum(group, (r) => r.repeatCalls),
    "Unchanged repeats": sum(turns, (r) => r.unchangedCalls),
    "Failed tool results": sum(group, (r) => r.failedCalls),
    "Diagnostic recovery hints": sum(group, (r) => r.recoveryHints),
    Requests: requests.length,
    "Missing usage": requests.filter((r) => r.prompt == null).length,
    "Reported prompt tokens": sum(requests, (r) => r.prompt),
    "Reported generated tokens": sum(requests, (r) => r.completion),
    "Reported cached tokens": counted.length ? sum(counted, (r) => r.cached) : "unknown",
    "Cached fraction when reported": prompt
      ? ((100 * sum(counted, (r) => r.cached)) / prompt).toFixed(1) + "%"
      : "unknown",
    "Peak lead prompt": Math.max(0, ...lead.map((r) => r.prompt ?? 0)),
    "Lead prompts above estimated input budget": lead.filter(
      (r) => r.prompt + r.outputLimit > manifest.context,
    ).length,
    "Lead prefix changes": sum(turns, (r) =>
      Math.max(
        0,
        new Set(r.requestLog.filter((x) => x.role === "lead" && x.prefixHash).map((x) => x.prefixHash)).size -
          1,
      ),
    ),
    "History compactions": sum(turns, (r) => r.summarized),
    "Older result trims": sum(turns, (r) => r.trimmed),
    "Duplicate characters removed": sum(turns, (r) => r.duplicateChars),
    "Finish reasons": Object.entries(Object.groupBy(requests, (r) => r.finish))
      .map(([k, v]) => k + " " + v.length)
      .join(", "),
  };
});
const table = (rows) =>
  [rows[0], rows[0].map(() => "---"), ...rows.slice(1)]
    .map((row) => "| " + row.join(" | ") + " |")
    .join("\n");
console.log("# Matched Coder trials\n");
console.log(
  ready.length +
    " comparable pairs, " +
    excluded +
    " infrastructure exclusions. Qwen gained " +
    ready.filter(([a, b]) => !a.passed && b.passed).length +
    " passes and lost " +
    ready.filter(([a, b]) => a.passed && !b.passed).length +
    " relative to baseline.\n",
);
console.log(
  table([
    ["Metric", "Baseline", "Qwen"],
    ...Object.keys(metrics[0]).map((k) => [k, ...metrics.map((group) => group[k])]),
  ]),
);
console.log(
  "\n" +
    table([
      [
        "Task",
        "Seed",
        "Baseline",
        "Qwen",
        "Base seconds",
        "Qwen seconds",
        "Base unchanged",
        "Qwen unchanged",
      ],
      ...results,
    ]),
);
