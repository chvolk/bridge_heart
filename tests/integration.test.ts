import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stateProbe } from "../src/tools/stateProbe.js";
import { ToolRegistry } from "../src/tools/registry.js";
import { createSession } from "../src/agent/loop.js";
import { parseCosmoteer } from "../src/tools/cosmoteer.js";
import { inferenceMessages } from "../src/agent/context.js";
import { parseGpu, median } from "./telemetry.js";

test("state probe finds the first mismatched transition inside a fresh sandbox", async () => {
  const session = createSession("fixture", 8192, "");
  let source = "function next(s,a){const n=s.n+a;return {n,total:s.total+n}}";
  const ctx = {
    session,
    workspace: {
      async read() {
        return source;
      },
      async publish() {
        assert.fail();
      },
    },
  };
  const registry = new ToolRegistry([stateProbe]);
  const data = { file: "game.js", fn: "next", initial: { n: 0, total: 0 }, actions: [1, 1, 0] };
  const run = (extra: object) => {
    const { tool, args } = registry.resolve("state_probe", JSON.stringify({ ...data, ...extra }));
    return tool.call(args, ctx);
  };
  const answer = await run({ expected: [{ total: 1 }, { total: 3 }, { total: 5 }] });
  assert.deepEqual(JSON.parse(answer.content).states[2], { n: 2, total: 5 });
  const error = await run({ expected: [{}, { total: 2 }, {}] });
  assert.ok(error.isError);
  assert.equal(JSON.parse(error.content).step, 2);
  await assert.rejects(run({ file: "../game.js" }), /relative/);
  await assert.rejects(run({ expected: [{}] }), /one expected/);
  source = "function next(s,a){return {player:{score:a,level:1}}}";
  assert.ok(!(await run({ expected: [{ player: { score: 1 } }, {}, { player: { score: 0 } }] })).isError);
  source = "function next(s,a){s.n+=a;return s}";
  await assert.rejects(run({}), /Input mutated/);
  assert.equal(session.verification, "");
});
test("Cosmoteer overrides report dimensions and reject invalid or unsupported rules", () => {
  const source = readFileSync("examples/modding/pocket_yard/mod.rules", "utf8");
  const mod = parseCosmoteer("// Pocket Yard\n" + source);
  assert.deepEqual(mod.targets[0].grid, { width: 80, height: 80 });
  for (const bad of ["Left = 40", "Left = -40 Left = -10", "Left = &~/Width", "Left = -4.5"])
    assert.throws(() => parseCosmoteer(source.replace("Left = -40", bad)));
  assert.throws(() => parseCosmoteer(source.replace("Gameplay = true", "Gameplay = false")));
  assert.throws(() => parseCosmoteer(source.replace("<ships/", "<../")));
  assert.throws(() => parseCosmoteer(source.slice(0, -3)));
});
test("stable layout keeps transient observations out of the cached prefix and persisted transcript", () => {
  const s = createSession("test", 8192, "Rules");
  s.messages.push({ role: "user", content: "make an app" }, { role: "assistant", content: "checking" });
  const first = inferenceMessages(s, true);
  s.verification = "new evidence";
  const next = inferenceMessages(s, true);
  assert.deepEqual(first.slice(0, -1), next.slice(0, -1));
  assert.match(String(next.at(-1)?.content), /new evidence/);
  assert.equal(s.messages.length, 2);
  assert.match(String(inferenceMessages(s, false)[0].content), /new evidence/);
});
test("GPU parser handles missing unified memory counters and multiple devices", () => {
  const values = parseGpu("0, GB10, 590, 80, [N/A], N/A, 66, 50.2\n1, RTX, 590, 35, 2048, 8192, 50, 80");
  assert.equal(values[0].usedMiB, null);
  assert.equal(values[1].totalMiB, 8192);
  assert.equal(median([undefined, 4, 20, 10, 8]), 9);
  assert.equal(median([]), null);
  assert.throws(() => parseGpu("no GPU"));
});

import { ciReport, githubCI } from "../src/tools/github.js";
test("public CI results are pinned to the requested run and commit", async () => {
  const revision = "a".repeat(40),
    repo = "demo/sample",
    run = 4;
  const job = {
    name: "check",
    id: 2,
    head_sha: revision,
    status: "completed",
    conclusion: "failure",
    run_id: run,
  };
  const data = { total_count: 1, jobs: [{ ...job, steps: [{ ...job, name: "lint" }], extra: "ignored" }] };
  assert.deepEqual(ciReport({ repo, run, revision }, data).jobs?.[0].failedSteps, ["lint"]);
  assert.throws(() => ciReport({ repo, run: 7 }, data), /run mismatch/);
  assert.throws(() => ciReport({ repo, run, revision: "b".repeat(40) }, data), /revision mismatch/);
  assert.throws(() => ciReport({ repo: "demo/..", run }, data));
  const ctx = {
    session: createSession("test", 8192, ""),
    workspace: {
      async read() {
        return null;
      },
      async publish() {
        throw Error();
      },
    },
  };
  await assert.rejects(githubCI.call({ repo }, ctx), /disabled/);
});
