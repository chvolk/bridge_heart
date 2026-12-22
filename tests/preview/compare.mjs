// Emit only aggregate counters. Keep private paths, prompts and screenshots local.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

const pairs = new Map();
let expected;
for (const dir of process.argv.slice(2)) {
  const r = JSON.parse(readFileSync(join(dir, "report.json"), "utf8"));
  assert.match(r.snapshot, /^[a-f0-9]{64}$/);
  const control = [r.snapshot, r.image, r.files, r.readable, r.context];
  expected ??= control;
  assert.deepEqual(control, expected, "Snapshot, image or context changed");
  assert.ok(["default", "stable"].includes(r.layout));
  assert.ok(Number.isInteger(r.seed));
  const pair = pairs.get(r.seed) ?? {};
  assert.ok(!Object.hasOwn(pair, r.layout), "Duplicate profile for " + r.seed);
  if (r.passed) {
    assert.equal(r.outcome, "turn_complete");
    assert.deepEqual(
      r.evidence
        .filter((x) => x.passed)
        .slice(-2)
        .map((x) => x.width),
      [1366, 390],
    );
  }
  const requests = r.requestLog;
  const lead = requests.filter((x) => x.role === "lead");
  assert.ok(lead.length > 0);
  for (const x of lead)
    assert.deepEqual(x.settings, {
      temperature: 0.2,
      top_k: 40,
      top_p: 0.9,
      min_p: 0.05,
      repeat_penalty: 1,
      seed: r.seed,
    });
  const sum = (field) =>
    requests.every((x) => Number.isFinite(x[field])) ? requests.reduce((s, x) => s + x[field], 0) : null;
  pair[r.layout] = {
    passed: r.passed,
    seconds: r.seconds,
    tools: r.calls.length,
    requests: requests.length,
    prefixes: new Set(lead.map((x) => x.prefixHash)).size,
    peak: Math.max(...lead.map((x) => x.prompt ?? 0)),
    prompt: sum("prompt"),
    cached: sum("cached"),
    completion: sum("completion"),
    inferenceMs: sum("ms"),
  };
  pairs.set(r.seed, pair);
}
assert.ok(pairs.size > 0, "Pass pairs of preview report directories");
for (const pair of pairs.values()) assert.ok(pair.default && pair.stable, "Missing partner");
console.log(
  JSON.stringify(
    { files: expected[2], readable: expected[3], context: expected[4], pairs: Object.fromEntries(pairs) },
    null,
    2,
  ),
);
