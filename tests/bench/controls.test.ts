import test from "node:test";
import assert from "node:assert/strict";
import { cases, grade } from "./cases.js";
import { reference } from "./controls.js";
import { project } from "./trial.js";
import { inBrowser } from "./browser.js";

for (const c of cases)
  test(c.id + " rejects starting state and accepts independent reference", async () => {
    const { files } = project(c);
    const good = reference(c);
    for (const step of c.milestones ?? []) assert.deepEqual(await step.check(good), [], step.label);
    for (const stage of ["examples", "challenge", "heldOut"] as const) {
      assert.deepEqual(await grade(c, good, stage), [], stage);
    }
    // Don't treat failed browser launches as negative-test successes.
    for (const stage of ["examples", "challenge", "heldOut"] as const) {
      const broken = await grade(c, files, stage).catch((e) => {
        if (/browserType.launch|Executable doesn't exist/.test(String(e))) throw e;
        return [String(e)];
      });
      if (broken.length) return;
    }
    assert.fail("unchanged project passed all checks");
  });

test("browser denies storage, external scripts and data requests", async () => {
  const files = new Map([["index.html", '<script src="https://example.invalid/file.js"></script>']]);
  const result = await inBrowser(files, (p) =>
    p.evaluate(`(async()=>{
 let store=false;try{localStorage.setItem("test","blocked");store=true}catch{}
 const fetchable=await fetch("https://example.invalid/").then(()=>true,()=>false);
 return [store,fetchable]
 })()`),
  );
  assert.deepEqual(result, [false, false]);
});

test("a browser failure during challenge becomes repair feedback with observed market buttons", async () => {
  const c = cases.find((c) => c.id === "engine")!;
  const files = reference(c);
  files.set("index.html", files.get("index.html")!.replace(">Generator<", ">Buy<"));
  const problems = await grade(c, files, "challenge");
  assert.match(problems.join(" "), /Expected a clickable #market button containing Generator.*Buy/);
  const cancelled = AbortSignal.abort();
  await assert.rejects(grade(c, files, "challenge", cancelled), /abort/i);
});

test("only public diagnostic failures include their assertion source", async () => {
  const c = cases.find((c) => c.id === "api")!;
  const { files } = project(c);
  assert.match((await grade(c, files, "examples")).join(" "), /notes\/8/);
  for (const stage of ["challenge", "heldOut"] as const) {
    const failures = await grade(c, files, stage);
    assert.ok(failures.length);
    assert.doesNotMatch(failures.join(" "), /handle\(/);
  }
});

test("IT grading detects collateral settings changes and threshold mistakes", async () => {
  for (const [id, file, change, stage] of [
    ["printer", "queue.json", { duplex: false }, "heldOut"],
    ["service", "client.json", { retries: 9 }, "challenge"],
    ["capacity", "capacity.json", { alerts: [{ drive: "D", freePercent: 5 }] }, "examples"],
  ] as const) {
    const c = cases.find((c) => c.id === id)!;
    const good = reference(c);
    good.set(file, JSON.stringify({ ...JSON.parse(good.get(file)!), ...change }));
    assert.ok((await grade(c, good, stage)).length, id);
  }
});

test("service milestone reports observed availability from the supplied inventory", async () => {
  const c = cases.find((c) => c.id === "service")!;
  const files = reference(c),
    listener = c.milestones![0];
  assert.match(listener.observation!(files), /8002,8003/);
  files.set("ports.json", JSON.stringify({ allowed: [8003, 8002], occupied: { 8002: "other" } }));
  assert.ok((await listener.check(files)).length);
});

import { serviceCases, serviceFixture } from "./services.js";
import { createSession } from "../../src/agent/loop.js";
import { ToolRegistry } from "../../src/tools/registry.js";
test("in-memory Git and MCP cases require observed evidence and reject unknown records", async () => {
  for (const c of serviceCases) {
    const fixture = (await serviceFixture(c.id))!;
    try {
      const registry = new ToolRegistry([fixture.tool]);
      const { workspace } = project(c);
      const session = createSession("test", 4096, "isolated");
      const git = fixture.tool.name === "git_inspect";
      const read = (key: string) => registry.resolve(fixture.tool.name, JSON.stringify(git ? { action: key } : { key }));
      assert.throws(() => read("missing"));
      const names = fixture.missing();
      assert.ok(names.length >= 2);
      for (const key of names) {
        const { tool, args } = read(key);
        const result = await tool.call(args, { session, workspace });
        if (git) assert.match(result.content, key === "status" ? /^## / : /^diff --git /);
        else assert.doesNotThrow(() => JSON.parse(result.content));
      }
      assert.deepEqual(fixture.missing(), []);
    } finally {
      await fixture.close();
    }
  }
});

test("Git review rejects a report that confuses the index with the working tree", async () => {
  const c = cases.find(c => c.id === "git-index")!;
  const files = reference(c);
  const doc = JSON.parse(files.get("report.json")!);
  files.set("report.json",JSON.stringify({...doc, index: doc.workingTree}));
  assert.match((await grade(c, files, "challenge")).join(" "), /index/);
});

test("engine rejects an impossible rival score even when the winner label is consistent", async () => {
  const c = cases.find((c) => c.id === "engine")!;
  const files = reference(c);
  files.set("game.js", files.get("game.js")!.replace("ai+=r", "ai+=99"));
  assert.match((await grade(c, files, "heldOut")).join(" "), /Impossible rival score/);
});

test("service challenges identify only the inconsistent field and withhold its answer", async () => {
  const c = serviceCases.find((c) => c.id === "ci-review")!;
  const files = reference(c);
  const doc = JSON.parse(files.get("report.json")!);
  files.set("report.json", JSON.stringify({ ...doc, line: "unknown" }));
  const detail = (await grade(c, files, "challenge")).join("");
  assert.match(detail, /line.*number/);
  assert.doesNotMatch(detail, /27|a93c8e|src\/bill/);
});

import type OpenAI from "openai";
import { trial } from "./trial.js";
test("integration replay exposes production and premature game end, then verifies both repairs", async () => {
  const c = cases.find((c) => c.id === "engine")!;
  const good = reference(c);
  const source = good.get("game.js")!;
  const broken = source.replace("m=g+3", "m=7").replace("r++;", "r++;end.disabled=r===6;");
  assert.notEqual(source, broken);
  let id = 0;
  const call = (name: string, args: object) => ({
    index: 0,
    id: "tool" + ++id,
    function: { name, arguments: JSON.stringify(args) },
  });
  const check = () => call("diagnostics", { command: "test" });
  const edit = (old_string: string, new_string: string) =>
    call("file_edit", { file_path: "game.js", old_string, new_string });
  const calls = [
    ...c.writable.map((file_path) =>
      call("file_write", { file_path, content: file_path === "game.js" ? broken : good.get(file_path) }),
    ),
    check(),
    edit("m=7", "m=g+3"),
    check(),
    edit("r++;end.disabled=r===6;", "r++;"),
    check(),
    call("git_diff", {}),
  ];
  const client = {
    chat: {
      completions: {
        create: async () => {
          const next = calls.shift();
          return [
            {
              choices: [
                {
                  delta: next ? { tool_calls: [next] } : { content: "verified" },
                  finish_reason: next ? "tool_calls" : "stop",
                },
              ],
            },
          ];
        },
      },
    },
  } as unknown as OpenAI;
  // Auto normally invokes specialists for a full app. This fixture tests the
  // lead and verifier through a fix-only objective with identical checks.
  const row = await trial(
    { ...c, task: "Fix the existing engine and replay all rounds." },
    "auto",
    { model: "replay", contextWindow: 32768 },
    45000,
    1,
    client,
  );
  assert.ok(row.passed, JSON.stringify({ errors: row.failures, stopped: row.stopped }));
  assert.ok(row.failures.some((f) => f.detail.includes("Observed round 2 with 7")));
  assert.ok(row.failures.some((f) => f.detail.includes("End disabled too early")));
  assert.ok(row.challenges.some((x) => x.passed));
});
