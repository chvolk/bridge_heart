import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import type OpenAI from "openai";
import { cases, type Scenario } from "./bench/cases.js";
import { passedAssertions, project, trial } from "./bench/trial.js";
import { report } from "./bench/report.js";

test("each trial gets a fresh private project with fixed writable paths", async () => {
  const c = cases.find((x) => x.id === "pagination")!;
  const { root, workspace, files } = project(c);
  for (const name of ["../page.js", "other.js", "nested/page.js"]) {
    const file = path.resolve(root, name);
    assert.equal(await workspace.read(file), null);
    await assert.rejects(workspace.publish(file, null, "x"), /Only edit/);
  }
  const file = path.resolve(root, "page.js");
  await assert.rejects(workspace.publish(file, null, "x"), /Stale/);
  await workspace.publish(file, c.initial["page.js"], "changed");
  assert.equal(files.get("page.js"), "changed");
  assert.equal(project(c).files.get("page.js"), c.initial["page.js"]);
});

test("a declared success can still fail hidden grading and pair only with its own configuration", async () => {
  const observed: string[] = [];
  const fixture: Scenario = {
    ...cases[0],
    async evaluate(_, stage) {
      observed.push(stage);
      return stage === "heldOut" ? ["unseen input"] : [];
    },
  };
  const replies = [
    {
      choices: [
        {
          delta: {
            tool_calls: [
              {
                index: 0,
                id: "c",
                function: { name: "diagnostics", arguments: JSON.stringify({ command: "test" }) },
              },
            ],
          },
          finish_reason: "tool_calls",
        },
      ],
    },
    { choices: [{ delta: { content: "done" }, finish_reason: "stop" }] },
  ];
  const client = { chat: { completions: { create: async () => [replies.shift()] } } } as unknown as OpenAI;
  const row = await trial(fixture, "single", { model: "mock", contextWindow: 32768 }, 30000, 1, client);
  assert.deepEqual(observed, ["examples", "examples", "challenge", "heldOut"]);
  assert.equal(row.falseCompletion, true);
  assert.equal(row.passed, false);
  const team = {
    ...row,
    mode: "team" as const,
    passed: true,
    correct: true,
    falseCompletion: false,
    results: {},
  };
  assert.match(report([row, team]), /1 matched pair. Only team mode passed 1/);
  assert.match(report([row, { ...team, timeout: 1 }]), /0 matched pairs/);
  assert.match(report([row, { ...team, fixture: "different" }]), /0 matched pairs/);
  assert.match(report([{ ...row, timedOut: true }]), /Timeout/);
  assert.throws(() => report([row, row]), /Duplicate/);
  const comparison = report([row, { ...row, model: "turing", context: 65536 }]);
  assert.match(comparison, /Model turing · 65536 tokens/);
  assert.equal(comparison.match(/# BridgeBench results/g)?.length, 2);
  const turing = { ...row, model: "turing", context: 65536 };
  const modes = report([turing, { ...turing, sampling: { ...row.sampling, thinking: "off" } }]);
  assert.equal(modes.match(/# BridgeBench results/g)?.length, 2);
  assert.equal(modes.match(/Lead thinking disabled/g)?.length, 1);
  const mixed = report([team, { ...team, repeat: 2, passed: false, completed: false }]);
  assert.match(mixed, /1\/2 \| 2\/2 .*Mixed/);
  assert.doesNotMatch(report([team, { ...team, repeat: 2, model: "other" }]), /Repeatability/);
  assert.doesNotMatch(report([team, { ...team, repeat: 2, infrastructure: true }]), /Repeatability/);
  assert.match(mixed, /Duplicate characters removed/);
});

test("review evidence includes executed example and challenge assertions only", () => {
  const c = cases.find((c) => c.id === "csv")!;
  const evidence = passedAssertions(c);
  assert.ok(evidence.includes(c.examples.plain));
  assert.ok(evidence.includes(c.challenge["empty fields"]));
  for (const hidden of Object.values(c.heldOut)) assert.ok(!evidence.includes(hidden));
});

test("adaptive solo goals run independent challenges and never see held-out evidence", async () => {
  const stages: string[] = [];
  const scenario: Scenario = {
    ...cases[0],
    async evaluate(_, stage) {
      stages.push(stage);
      return stage === "challenge" ? ["bad boundary"] : [];
    },
  };
  let requests = 0;
  const client = {
    chat: {
      completions: {
        create: async () => {
          requests++;
          if (requests > 2) throw Error("stop");
          return [
            {
              choices: [
                {
                  delta:
                    requests === 1
                      ? {
                          tool_calls: [
                            {
                              id: "a",
                              index: 0,
                              function: { name: "diagnostics", arguments: '{"command":"test"}' },
                            },
                          ],
                        }
                      : { content: "done" },
                  finish_reason: requests === 1 ? "tool_calls" : "stop",
                },
              ],
            },
          ];
        },
      },
    },
  } as unknown as OpenAI;
  const row = await trial(scenario, "auto", { model: "test", contextWindow: 16384 }, 30000, 1, client);
  assert.equal(row.completed, false);
  assert.deepEqual(stages, ["examples", "challenge", "examples", "challenge", "heldOut"]);
  assert.equal(row.route?.team, false);
  assert.ok(row.route?.audit.some((r) => r.name === "diagnostics"));
  assert.match(
    report([row, { ...row, mode: "team", passed: true }]),
    /1 matched pair. Only team mode passed 1, only auto/,
  );
  assert.match(report([row, { ...row, mode: "team", revision: "other" }]), /0 matched pairs/);
});
test("case IDs are unique and every task has independent scoring stages", () => {
  assert.equal(new Set(cases.map((c) => c.id)).size, cases.length);
  for (const c of cases) {
    for (const stage of ["examples", "challenge", "heldOut"] as const)
      assert.ok(Object.keys(c[stage]).length, c.id);
    assert.ok(c.writable.length);
  }
});


test("checkpoint round trip preserves goals and forces fresh verification in a new loop",async()=>{
 const c:Scenario={...cases[0],resumeAfterCheck:true,async evaluate(){return []}};
 let checks=0;
 const client={chat:{completions:{create:async()=>{
   checks++;
   return [checks<3?{choices:[{delta:{tool_calls:[{index:0,id:"check"+checks,function:{name:"diagnostics",arguments:'{"command":"test"}'}}]},finish_reason:"tool_calls"}]}:
     {choices:[{delta:{content:"checked"},finish_reason:"stop"}]}];
 }}}} as unknown as OpenAI;
 const r=await trial(c,"single",{model:"mock",contextWindow:32768},10000,1,client);
 assert.ok(r.resumed && r.passed);
 assert.equal(r.checks,2);
 assert.equal(r.routeBeforeResume?.length,1);
});

