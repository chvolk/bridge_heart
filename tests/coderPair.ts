// Manual Spark smoke test. Only inert source and precomputed facts go to the model.
import assert from "node:assert/strict";
import { createClient, detectServer, sampling, target } from "../src/api/client.js";
import { canPairReviews, normalCoder } from "../src/api/coderCapacity.js";
import { acquireCoderLock } from "../src/api/coderLock.js";
import { createSession } from "../src/agent/loop.js";
import { parseGoal } from "../src/agent/goal.js";
import { Team } from "../src/agent/team.js";
import { ToolRegistry } from "../src/tools/registry.js";
import { fileReadTool } from "../src/tools/fileRead.js";

const model = "qwen3-coder";
assert.ok(normalCoder(model), "Use the Normal Mode Coder endpoint");
const expected = Number(process.argv[2]);
assert.ok([1, 2].includes(expected), "Supply expected slot count (1 or 2)");
const expectedPeak = process.env.BH_PARALLEL_REVIEWS === "0" ? 1 : expected;
const lock = await acquireCoderLock();
try {
  const signal = AbortSignal.any([lock.lost, AbortSignal.timeout(90000)]);
  const info = await detectServer(model, signal);
  assert.equal(info.contextWindow, 32768);
  const { baseURL } = target(model);
  async function busy() {
    const res = await fetch(new URL("/slots", baseURL), { signal, redirect: "error" });
    assert.ok(res.ok);
    const slots = (await res.json()) as { is_processing: boolean; n_ctx: number }[];
    assert.equal(slots.length, expected);
    assert.ok(slots.every((s) => s.n_ctx === 32768 && typeof s.is_processing === "boolean"));
    return slots.filter((s) => s.is_processing).length;
  }
  assert.equal(await busy(), 0, "Coder already busy");
  const session = createSession(model, 32768, "Synthetic review");
  session.goal = parseGoal('--check "sum-fixture" Implement sum(a,b) for integer addition in sum.ts.');
  session.task = session.goal.objective;
  session.goal.evidence = "sum(3,4)=7, sum(-1,1)=0 and sum(0,0)=0 passed";
  const usage: unknown[] = [];
  const team = new Team(
    session,
    {
      workspace: {
        list: async () => ["sum.ts"],
        read: async () => "export function sum(a:number,b:number){return a+b}",
        publish: async () => {
          throw Error("read-only");
        },
      },
      signal,
      canPairReviews: (s) => canPairReviews(model, 32768, s),
      verify: async () => ({ content: session.goal!.evidence }),
      onUsage: (role, u, ms, finish) =>
        usage.push({ role, tokens: u?.completion_tokens, ms: Math.round(ms ?? 0), finish }),
    },
    new ToolRegistry([fileReadTool]),
    createClient(model, 32768),
    sampling(model),
  );
  const start = performance.now();
  let peak = 0,
    done = false;
  const work = async () => {
    const stream = team.inspect();
    try {
      while (true) {
        const event = await stream.next();
        if (event.done) return event.value;
      }
    } finally {
      done = true;
    }
  };
  const watch = async () => {
    while (!done) {
      peak = Math.max(peak, await busy());
      await new Promise((r) => setTimeout(r, 120));
    }
  };
  const results = await Promise.allSettled([work(), watch()]);
  for (const r of results) if (r.status === "rejected") throw r.reason;
  const verdicts = session.goal.reports.map(({ role, verdict }) => ({ role, verdict }));
  console.log(
    JSON.stringify({
      expected,
      expectedPeak,
      peak,
      elapsedMs: Math.round(performance.now() - start),
      verdicts,
      usage,
    }),
  );
  assert.equal(peak, expectedPeak);
  assert.deepEqual(new Set(verdicts.map((v) => v.role)), new Set(["reviewer", "tester"]));
  assert.ok(verdicts.every((v) => v.verdict === "pass" || v.verdict === "coverage"));
} finally {
  await lock.release();
}
