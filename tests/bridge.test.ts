import { parseGoal, goalSchema, goalStatus } from "../src/agent/goal.js";
import { currentExcerpt } from "../src/agent/team.js";
import { prerequisiteDocument, Specification } from "../src/agent/specification.js";
import { directTask } from "../src/agent/routing.js";
import { repairFocus } from "../src/agent/recovery.js";
import { canPairReviews } from "../src/api/coderCapacity.js";
import { Recovery, Repetitions, collapseDuplicates } from "../src/agent/recovery.js";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rm, readdir } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { createPatch } from "diff";
import type OpenAI from "openai";
import { agentLoop, createSession } from "../src/agent/loop.js";
import type { AgentEvent, LoopOptions, Session } from "../src/agent/types.js";
import { compact } from "../src/agent/compact.js";
import { inferenceMessages, messageChars, promptBudget, promptChars } from "../src/agent/context.js";
import { auxiliary, createClient, detectServer, sampling, target } from "../src/api/client.js";
import { calculateTool } from "../src/tools/calculate.js";
import { SessionStore } from "../src/agent/store.js";
import { allTools } from "../src/tools/index.js";
import { ToolRegistry } from "../src/tools/registry.js";
import { fileReadTool } from "../src/tools/fileRead.js";
import { version, disk, fileEditTool, fileWriteTool, multiEditTool, patchTool } from "../src/tools/files.js";
import { shellTool } from "../src/tools/shell.js";
import type { Tool } from "../src/tools/types.js";

function fresh() {
  return createSession("fixture", 32768, "Test system");
}

test("model profiles route to Karen and respect custom API bases", () => {
  assert.equal(target(undefined, {}).baseURL, "http://spark.home:11510/v1");
  assert.equal(target("qwen3.6", {}).model, "qwen3.6:35b-a3b-q8_0");
  assert.equal(target("qwen3.6", {}).baseURL, "http://spark.home:11434/v1");
  assert.equal(target("turing", {}).baseURL, "http://spark.home:11500/v1");
  const env = { BH_BASE_URL: "http://localhost:9911/v1/" };
  assert.equal(target("turing", env).baseURL, "http://localhost:9911/v1");
  assert.equal(target(undefined, env).model, undefined);
  assert.deepEqual(auxiliary("turing"), { chat_template_kwargs: { enable_thinking: false } });
  assert.deepEqual(auxiliary("qwen3-coder"), {});
});

test("Turing streams parallel calls and preserves provider state only on the wire", async (t) => {
  let id = "karen-big";
  let aliases = ["turing", "karen-big"];
  let n_ctx: number | undefined = 131072;
  const posts: {
    model: string;
    messages: { role: string; reasoning_content?: string }[];
    chat_template_kwargs?: { enable_thinking: boolean };
  }[] = [];
  const server = createServer(async (req, res) => {
    if (req.url === "/v1/models") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: [{ id, aliases, meta: { n_ctx } }] }));
      return;
    }
    let body = "";
    for await (const part of req) body += part;
    posts.push(JSON.parse(body));
    const calculation = (index: number) =>
      call("calculate", { operation: "add", rows: [{ label: "a", a: 2, b: index }] }, index);
    const chunks =
      posts.length === 1
        ? [
            chunk({ reasoning_content: "private-" }, null),
            chunk({ reasoning_content: "fixture" }, null),
            batch(calculation(0), calculation(1)),
          ]
        : [answer];
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.end(chunks.map((data) => "data: " + JSON.stringify(data) + "\n\n").join("") + "data: [DONE]\n\n");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const old = {
    BH_BASE_URL: process.env.BH_BASE_URL,
    BH_CONTEXT: process.env.BH_CONTEXT,
    BH_TURING_THINKING: process.env.BH_TURING_THINKING,
  };
  t.after(() => {
    server.close();
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  process.env.BH_BASE_URL = "http://127.0.0.1:" + address.port + "/v1";
  delete process.env.BH_CONTEXT;
  delete process.env.BH_TURING_THINKING;
  const info = await detectServer("turing");
  assert.deepEqual(info, { model: "turing", contextWindow: 131072 });
  const session = createSession(info.model, info.contextWindow, "Test");
  const client = createClient(info.model, info.contextWindow);
  const result = await run([], { tools: [calculateTool], client }, session);
  assert.equal(result.last.type, "turn_complete", JSON.stringify(result.last));
  assert.equal(posts.length, 2);
  assert.equal(posts[1].model, "turing");
  assert.equal(posts[1].chat_template_kwargs, undefined);
  assert.equal(posts[1].messages.find((m) => m.role === "assistant")?.reasoning_content, "private-fixture");
  assert.equal(posts[1].messages.filter((m) => m.role === "tool").length, 2);
  assert.doesNotMatch(JSON.stringify(result), /private-fixture|reasoning_content/);
  const assistant = session.messages.find((m) => m.role === "assistant")!;
  assert.equal(messageChars(assistant) - messageChars({ ...assistant }), "private-fixture".length);
  assert.doesNotMatch(
    JSON.stringify(inferenceMessages({ ...session, model: "qwen3-coder" })),
    /private-fixture/,
  );

  process.env.BH_TURING_THINKING = "off";
  assert.equal(sampling("qwen3-coder").thinking, undefined);
  assert.equal(sampling("turing").thinking, "off");
  await run([], { tools: [calculateTool], client }, createSession("turing", info.contextWindow, "Test"));
  assert.deepEqual(posts[2].chat_template_kwargs, { enable_thinking: false });
  process.env.BH_TURING_THINKING = "invalid";
  assert.throws(() => sampling("turing"), /BH_TURING_THINKING/);
  delete process.env.BH_TURING_THINKING;
  const send = () => client.chat.completions.create({ model: "turing", messages: [] });
  n_ctx = 65536;
  await assert.rejects(send(), /context decreased/);
  process.env.BH_CONTEXT = "131072";
  await assert.rejects(detectServer("turing"), /exceeds/);
  delete process.env.BH_CONTEXT;
  aliases = ["karen-big"];
  await assert.rejects(send(), /does not advertise turing/);
  assert.equal(posts.length, 3, "no inference after mode switch");
  id = "qwen3.6:35b-a3b-q8_0";
  n_ctx = undefined;
  assert.equal((await detectServer("qwen3.6")).contextWindow, 16384);
});
async function fixture(t: import("node:test").TestContext) {
  const root = await mkdtemp(path.join(tmpdir(), "bridge-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const session = fresh();
  session.root = session.cwd = root;
  return { session, workspace: disk };
}
const call = (name: string, args: object, index = 0) => ({
  index,
  id: "id" + index,
  function: { name, arguments: JSON.stringify(args) },
});
const chunk = (delta: object, finish_reason: string | null = "stop") => ({
  choices: [{ delta, finish_reason }],
});
const answer = chunk({ content: "done" });
const batch = (...calls: ReturnType<typeof call>[]) => chunk({ tool_calls: calls }, "tool_calls");
async function run(replies: unknown[], opts: LoopOptions = {}, session = fresh(), prompt = "test") {
  const events: AgentEvent[] = [];
  const client = {
    chat: {
      completions: {
        create: async () => {
          const next = replies.shift();
          if (next instanceof Error) throw next;
          if (!next) throw Error("No mock response");
          return Array.isArray(next) ? next : [next];
        },
      },
    },
  } as unknown as OpenAI;
  for await (const event of agentLoop(prompt, session, { client, ...opts })) events.push(event);
  return { session, events, last: events.at(-1)! };
}

test("structured construction goals get one reminder after successful discovery rounds", async () => {
  const render: Tool = {
    name: "render",
    description: "Render a layout.",
    effect: "edit",
    groupedInput: { collection: "screens", name: "name", members: "buttons" },
    parameters: {
      type: "object",
      properties: {
        screens: {
          type: "array",
          items: { type: "object", properties: { name: { type: "string" }, buttons: { type: "array" } } },
        },
      },
    },
    async call() {
      throw Error("An edit was not requested");
    },
  };
  const inspect: Tool = {
    name: "inspect",
    description: "Read layout data.",
    parameters: { type: "object", properties: { page: { type: "number" } } },
    async call({ page }) {
      return { content: String(page) };
    },
  };
  const reminders = async (prompt: string) => {
    const { events } = await run(
      [1, 2, 3, 4].map((page) => batch(call("inspect", { page }))),
      { tools: [render, inspect], maxTurns: 4 },
      fresh(),
      prompt,
    );
    return events.filter((e) => e.type === "notice" && e.message.includes("call render now"));
  };
  assert.equal(
    (await reminders("/goal Create exactly 3 buttons: Home (Start, Help), Settings (Save).")).length,
    1,
  );
  assert.equal((await reminders("/goal Inspect the layout files.")).length, 0);
});

test("schema rejects absent, mistyped, unknown and nested arguments", () => {
  const registry = new ToolRegistry(allTools);
  for (const [name, args] of [
    ["write_file", { file_path: "x" }],
    ["file_edit", { file_path: "x", old_string: "a" }],
    ["file_write", { file_path: "x", content: 1 }],
    ["file_read", { file_path: "x", offset: -1 }],
    ["multi_edit", { file_path: "x", edits: [{ old_string: "x" }] }],
    ["shell", { command: "test", extra: 123 }],
    ["shell", null],
  ] as const)
    assert.throws(() => registry.resolve(name, JSON.stringify(args)));
  assert.equal(registry.resolve("write_file", '{"file_path":"x","content":""}').tool.name, "file_write");
});

test("approval preview is bound to the read version, even during approval", async (t) => {
  const ctx = await fixture(t);
  const file_path = path.join(ctx.session.cwd, "example.txt");
  await writeFile(file_path, "a\r\nb");
  const change = { file_path, old_string: "a\nb", new_string: "c\n$&" };
  await assert.rejects(fileEditTool.call(change, ctx), /unread/);
  await fileReadTool.call({ file_path }, ctx);
  const prepared = await fileEditTool.prepare!(change, ctx);
  assert.match(prepared.preview, /\+c/);
  await writeFile(file_path, "external");
  await assert.rejects(prepared.execute(), /changed/);
  assert.equal(await readFile(file_path, "utf8"), "external");
  assert.deepEqual(await readdir(ctx.session.root), ["example.txt"]);
});

test("ordered replacements publish all or none, preserve CRLF and literal dollars", async (t) => {
  const ctx = await fixture(t);
  const file_path = "nested/test.txt";
  const full = path.join(ctx.session.cwd, file_path);
  await fileWriteTool.call({ file_path, content: "a\r\nb" }, ctx);
  const edits = [
    { old_string: "a\nb", new_string: "c\n$&" },
    { old_string: "missing", new_string: "d" },
  ];
  await assert.rejects(multiEditTool.call({ file_path, edits }, ctx));
  assert.equal(await readFile(full, "utf8"), "a\r\nb");
  edits[1].old_string = "c";
  await multiEditTool.call({ file_path, edits }, ctx);
  assert.equal(await readFile(full, "utf8"), "d\r\n$&");
});

test("patch uses explicit target and rejects mismatches", async (t) => {
  const ctx = await fixture(t);
  const file_path = "a";
  await fileWriteTool.call({ file_path, content: "one\n" }, ctx);
  const patch = createPatch("other", "one\n", "two\n");
  await patchTool.call({ file_path, patch }, ctx);
  await assert.rejects(patchTool.call({ file_path, patch }, ctx));
  assert.equal(await readFile(path.join(ctx.session.cwd, file_path), "utf8"), "two\n");
});

test("compaction keeps task, latest batch evidence, plan and protocol within budget", async () => {
  const s = fresh();
  s.task = "fix math";
  s.todos = [{ task: "check", status: "pending" }];
  const calls = Array.from({ length: 4 }, (_, i) => call("file_read", { file_path: "x" }, i));
  s.messages.push(
    { role: "user", content: s.task },
    {
      role: "assistant",
      tool_calls: calls.map((c) => ({ ...c, type: "function" as const })),
    },
    ...calls.map((c) => ({
      role: "tool" as const,
      tool_call_id: c.id,
      content: "evidence" + "x".repeat(22000),
    })),
  );
  await compact(s, 5000, async () => {
    throw Error("offline");
  });
  assert.ok(promptChars(s, 5000) * s.tokensPerChar <= promptBudget(s));
  assert.match(JSON.stringify(s.messages), /fix math/);
  assert.equal(s.messages.filter((m) => m.role === "tool").length, 4);
  assert.match(JSON.stringify(s.messages), /evidence/);
  assert.equal(s.todos.length, 1);
  await assert.rejects(compact(s, 100000), /exhausted/);
});

test("compaction allows for token estimate drift near the 32K output reserve", async () => {
  const s = createSession("qwen3-coder", 32768, "fixture");
  s.task = "keep this task";
  s.tokensPerChar = 0.25;
  s.messages.push({ role: "user", content: s.task });
  const target = 24400 * 4;
  const padding = "x".repeat(target - promptChars(s, 0));
  s.messages[0] = { role: "user", content: padding + s.task };
  assert.equal(await compact(s, 0), null);
  s.messages[0] = { role: "user", content: s.task };
  s.messages.push({ role: "assistant", content: padding }, { role: "user", content: "continue" });
  assert.ok(promptChars(s, 0) * s.tokensPerChar < promptBudget(s));
  assert.match((await compact(s, 0)) ?? "", /Compacted/);
  assert.ok(promptChars(s, 0) * s.tokensPerChar < 24064);
  assert.equal(promptBudget(s), 24576);
});

test("Coder compacts old history with exact recent evidence and no inference", async () => {
  const s = createSession("qwen3-coder", 32768, "fixture");
  s.tokensPerChar = 0.25;
  s.task = "Keep data local";
  s.messages.push({ role: "user", content: s.task });
  for (let i = 0; i < 12; i++)
    s.messages.push({ role: "assistant", content: "older activity " + i + " " + "x".repeat(5500) });
  const c = call("diagnostics", { command: "fixture-import" });
  s.messages.push(
    { role: "assistant", tool_calls: [{ ...c, type: "function" }] },
    { role: "tool", tool_call_id: c.id, content: "Only retry-boundary failed with RID-303" },
    { role: "user", content: "inspect src/retry.ts" },
    { role: "assistant", content: "y".repeat(80000) },
  );
  let summaries = 0;
  await compact(s, 0, async () => {
    summaries++;
    return "fabricated";
  });
  assert.equal(summaries, 0);
  assert.ok(s.summary.length <= 2400);
  assert.match(s.summary, /Keep data local/);
  assert.match(s.summary, /fixture-import/);
  assert.match(s.summary, /Only retry-boundary failed with RID-303/);
  assert.match(s.summary, /inspect src\/retry.ts/);
  assert.ok(promptChars(s, 0) * s.tokensPerChar <= promptBudget(s));
});

test("truncation and premature EOF never dispatch even valid-looking tool calls", async () => {
  for (const reason of ["length", null]) {
    let approvals = 0;
    const partial = chunk({ tool_calls: [call("shell", { command: "echo unused" })] }, reason);
    const { last } = await run([partial, partial, partial], {
      approve: async () => {
        approvals++;
        return { allow: false };
      },
    });
    assert.equal(last.type, "error");
    assert.equal(approvals, 0);
  }
});

test("plain JSON examples cannot trigger tools, explicit calls require approval", async () => {
  const json = JSON.stringify({ name: "shell", arguments: { command: "echo unused" } });
  const example = chunk({ content: "Example:\n\x60\x60\x60json\n" + json + "\n\x60\x60\x60" });
  assert.equal((await run([example])).last.type, "turn_complete");
  const denied = await run([chunk({ content: "<tool_call>" + json + "</tool_call>" }), answer]);
  assert.equal(denied.last.type, "error");
  assert.match(denied.session.failure, /denied/);
});

test("streamed arguments are assembled, verified after edits, and reviewed", async () => {
  const seen: string[] = [];
  const tools: Tool[] = (["edit", "verify", "review"] as const).map((effect) => ({
    name: effect,
    effect,
    description: effect,
    parameters: { type: "object", properties: {} },
    async call() {
      seen.push(effect);
      return { content: "ok" };
    },
  }));
  const split = [
    chunk({ tool_calls: [{ index: 0, function: { name: "edit", arguments: "{" } }] }, null),
    chunk({ tool_calls: [{ index: 0, function: { arguments: "}" } }] }, "tool_calls"),
  ];
  const session = fresh();
  tools[0].call = async () => {
    session.changed.push("a");
    return { content: "updated" };
  };
  const result = await run(
    [split, answer, batch(call("verify", {}), call("review", {}, 1)), answer],
    { tools },
    session,
  );
  assert.deepEqual(seen, ["verify", "review"]);
  assert.ok(result.events.some((e) => e.type === "notice"));
  assert.equal(result.last.type, "turn_complete");
});

test("unfinished plans and exhausted retries fail explicitly", async () => {
  const todo = batch(call("todo_write", { todos: [{ task: "build", status: "pending" }] }));
  assert.equal((await run([todo, answer, answer, answer])).last.type, "error");
  assert.equal((await run([new Error("context length exceeded"), answer])).last.type, "turn_complete");
  assert.equal((await run([chunk({}), answer])).last.type, "turn_complete");
});

test("interrupted batches restore paired results without replaying actions", async (t) => {
  const { session } = await fixture(t);
  const store = new SessionStore(session.root, session.root);
  const abort = new AbortController();
  const todo = { todos: [{ task: "build", status: "in_progress" }] };
  await run(
    [batch(call("todo_write", todo), call("todo_write", todo, 1))],
    {
      signal: abort.signal,
      checkpoint: async (s) => {
        await store.save(s);
        if (s.todos.length) abort.abort();
      },
    },
    session,
  );
  const restored = fresh();
  await store.restore(restored);
  assert.equal(restored.id, session.id);
  assert.equal(restored.todos[0].task, "build");
  assert.equal(restored.messages.filter((m) => m.role === "tool").length, 2);
  assert.match(JSON.stringify(restored.messages), /unknown outcome/);
  await assert.rejects(store.restore(restored, "../invalid"));
});

test("fixed shell fixture keeps cwd local to its own session and reports failures", async (t) => {
  const ctx = await fixture(t);
  const original = process.cwd();
  const result = await shellTool.call({ command: "cd .." }, ctx);
  assert.ok(!result.isError, result.content);
  assert.equal(ctx.session.cwd, path.dirname(ctx.session.root));
  assert.equal(process.cwd(), original);
  assert.equal((await shellTool.call({ command: "exit 7" }, ctx)).isError, true);
});

test("a failed edit cannot be cleared by an unrelated success", async () => {
  const invalid = call("file_write", { file_path: "missing-content.txt" });
  const plan = call("todo_write", { todos: [{ task: "edit", status: "done" }] }, 1);
  const { last } = await run([batch(invalid, plan), answer, answer, answer]);
  assert.equal(last.type, "error");
  assert.match(last.message, /required property/);
});

test("a tool allowlist cannot be escaped through aliases", async () => {
  const hidden = batch(call("bash", { command: "echo should-never-run" }));
  let approvals = 0;
  const result = await run([hidden, answer, answer, answer], {
    tools: [fileReadTool],
    approve: async () => {
      approvals++;
      return { allow: false };
    },
  });
  assert.equal(approvals, 0);
  assert.equal(result.last.type, "error");
  assert.match(result.last.message, /Unknown tool/);
});

test("50 tool turns survive repeated compactions, retaining task and paired tool results", async () => {
  const session = fresh();
  session.contextWindow = 8192;
  let step = 0;
  let summaries = 0;
  const inspect: Tool = {
    name: "inspect",
    description: "fixture",
    parameters: { type: "object", properties: {} },
    async call() {
      return { content: "Observation " + ++step + " " + "x".repeat(4000) };
    },
  };
  const client = {
    chat: {
      completions: {
        create: async (request: { stream?: boolean; messages: any[] }) => {
          if (!request.stream) {
            summaries++;
            if (summaries === 1)
              return { choices: [{ finish_reason: "length", message: { content: "TRUNCATED_SUMMARY" } }] };
            return {
              choices: [{ finish_reason: "stop", message: { content: "Inspected through step " + step } }],
            };
          }
          assert.doesNotMatch(JSON.stringify(request.messages), /TRUNCATED_SUMMARY/);
          assert.match(JSON.stringify(request.messages), /track all steps/);
          for (const [i, message] of request.messages.entries()) {
            if (message.role === "tool")
              assert.equal(request.messages[i - 1].tool_calls[0].id, message.tool_call_id);
          }
          return [step < 50 ? batch(call("inspect", {})) : answer];
        },
      },
    },
  } as unknown as OpenAI;
  const events = [];
  for await (const event of agentLoop("track all steps", session, { tools: [inspect], client }))
    events.push(event);
  assert.equal(events.at(-1)?.type, "turn_complete", JSON.stringify(events.at(-1)));
  assert.ok(summaries > 3);
  assert.equal(step, 50);
  assert.equal(session.active, false);
});

test("new file publication refuses a concurrent creator", async (t) => {
  const ctx = await fixture(t);
  const target = path.join(ctx.session.cwd, "concurrent");
  const prepared = await fileWriteTool.prepare!({ file_path: target, content: "ours" }, ctx);
  await writeFile(target, "theirs");
  await assert.rejects(prepared.execute(), /changed/);
  assert.equal(await readFile(target, "utf8"), "theirs");
});

test("review tool includes changes even outside a Git repository", async (t) => {
  const ctx = await fixture(t);
  await fileWriteTool.call({ file_path: "a.txt", content: "new line" }, ctx);
  const review = await allTools.find((tool) => tool.name === "git_diff")!.call({}, ctx);
  assert.match(review.content, /\+new line/);
});

test("a later edit invalidates earlier checks", async () => {
  const tools: Tool[] = [
    fileWriteTool,
    ...(["review", "verify"] as const).map((effect) => ({
      name: effect,
      effect,
      description: effect,
      parameters: { type: "object", properties: {} },
      async call() {
        return { content: "ok" };
      },
    })),
  ];
  const { last, session } = await run(
    [
      batch(call("verify", {}), call("review", {}, 1)),
      batch(call("file_write", { file_path: "memory", content: "x" })),
      answer,
      answer,
      answer,
    ],
    {
      tools,
      workspace: {
        async read() {
          return null;
        },
        async publish() {},
      },
      approve: async () => ({ allow: true }),
    },
  );
  assert.equal(last.type, "error");
  assert.equal(session.reviewed, false);
  assert.equal(session.verification, "");
});

test("CLI returns nonzero on repeated truncation and emits only the final answer after recovery", async (t) => {
  const ctx = await fixture(t);
  let requests = 0;
  const server = createServer((req, res) => {
    if (req.url === "/v1/models") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ data: [{ id: "mock", meta: { n_ctx: 32768 } }] }));
      return;
    }
    requests++;
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const data = requests < 5 ? chunk({ content: "cut off" }, "length") : answer;
    res.end("data: " + JSON.stringify(data) + "\n\ndata: [DONE]\n\n");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.close();
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const runCli = () =>
    promisify(execFile)(
      process.execPath,
      ["--import", import.meta.resolve("tsx"), path.resolve("src/index.ts"), "--no-save", "-p", "test"],
      {
        cwd: ctx.session.root,
        timeout: 15000,
        env: {
          ...process.env,
          BH_BASE_URL: "http://127.0.0.1:" + address.port + "/v1",
          BH_API_KEY: "test",
          BH_AUTO_APPROVE: "0",
          BH_CONTEXT: "32768",
        },
      },
    );
  await assert.rejects(runCli(), (err: { code: number; stdout: string; stderr: string }) => {
    assert.equal(err.code, 1);
    assert.equal(err.stdout.trim(), "");
    assert.match(err.stderr, /Incomplete response/);
    return true;
  });
  assert.equal((await runCli()).stdout.trim(), "done");
  assert.equal(requests, 5);
});

test("reasoning markers split across chunks never leak into text or history", async () => {
  const reply = ["<thi", "nk>hidden", "</th", "ink>Visible"].map((content, i) =>
    chunk({ content }, i === 3 ? "stop" : null),
  );
  const { session, events } = await run([reply]);
  assert.equal(
    events
      .filter((e) => e.type === "text_delta")
      .map((e) => e.content)
      .join(""),
    "Visible",
  );
  assert.equal(session.messages.at(-1)?.content, "Visible");
});

test("transient stream disconnect gets a bounded retry", async () => {
  const { last } = await run([new Error("socket hang up"), answer]);
  assert.equal(last.type, "turn_complete");
});

const verifyTool: Tool = {
  name: "diagnostics",
  effect: "verify",
  description: "fixture",
  parameters: { type: "object", properties: { command: { type: "string" } }, required: ["command"] },
  async call() {
    return { content: "11 effect checks and 10 rounds passed." };
  },
};
const goalPrompt = '/goal --check "duel" complete the duel';
const verifyBatch = batch(call("diagnostics", { command: "duel" }));
test("indirect first reads must resolve to exactly one named specification", () => {
  assert.equal(
    prerequisiteDocument("Build per docs/CONTRACT.md. Read the contract first."),
    "docs/CONTRACT.md",
  );
  assert.equal(
    prerequisiteDocument("See contract.md and v2/contract.md. Read the contract first."),
    undefined,
  );
  assert.equal(prerequisiteDocument("Read the specification first."), undefined);
  assert.equal(prerequisiteDocument("See ../contract.md. Read the contract first."), undefined);
  assert.equal(prerequisiteDocument("See contract.md. Do not read the contract first."), undefined);
});

test("a staged app advances only on evidence and focuses verification after a full module write", async () => {
  const s = fresh();
  const files = new Map([[path.join(s.root, "spec.md"), "parse(text) returns a list of events."]]);
  const calls: string[] = [];
  const requests: { tools: { function: { name: string } }[]; messages: { content: string }[] }[] = [];
  const write = (file_path: string) => batch(call("file_write", { file_path, content: "// source" }));
  const queue = [
    write("parser.js"),
    verifyBatch,
    write("renderer.jsx"),
    verifyBatch,
    batch(call("git_diff", {})),
  ];
  const client = {
    chat: {
      completions: {
        create: async (req: (typeof requests)[number]) => {
          requests.push(req);
          assert.ok(queue.length);
          return [queue.shift()];
        },
      },
    },
  } as unknown as OpenAI;
  const diagnostic = {
    ...verifyTool,
    async call({ command }: Record<string, unknown>) {
      calls.push(String(command));
      return command === "render" && !files.has(path.join(s.root, "renderer.jsx"))
        ? { isError: true, content: "Missing rendering module" }
        : { content: "ok" };
    },
  };
  const result = await run(
    [],
    {
      client,
      adaptive: true,
      team: false,
      verify: async () => ({ content: "ok" }),
      tools: [
        fileReadTool,
        fileWriteTool,
        diagnostic,
        ...allTools.filter((t) => ["git_diff", "todo_write"].includes(t.name)),
      ],
      workspace: {
        writableFiles: ["parser.js", "renderer.jsx"],
        async read(file) {
          return files.get(file) ?? null;
        },
        async publish(file, _before, text) {
          files.set(file, text);
        },
      },
      approve: async () => ({ allow: true }),
    },
    s,
    '/goal --step "parse" "parser.js parse events" --step "render" "renderer.jsx draw events" --check "duel" Build a dashboard per spec.md. Read the spec first.',
  );
  assert.equal(result.last.type, "turn_complete");
  assert.deepEqual(calls, ["parse", "render", "parse", "render", "duel"]);
  assert.match(requests[0].messages.at(-1)!.content, /Current target: parser.js/);
  assert.match(requests[2].messages.at(-1)!.content, /Current target: renderer.jsx/);
  assert.match(requests[2].messages.at(-1)!.content, /returns a list of events/);
  assert.deepEqual(
    requests[1].tools.map((t) => t.function.name),
    ["diagnostics"],
  );
  assert.ok(requests.every((r) => r.tools.every((t) => t.function.name !== "todo_write")));
});
test("an explicit first read gives the lead scoped tool evidence before generating code", async () => {
  assert.equal(prerequisiteDocument("Read ../notes.md first."), undefined);
  assert.equal(prerequisiteDocument("Read /notes.md first."), undefined);
  assert.equal(prerequisiteDocument("Do not read notes.md first."), undefined);
  assert.equal(prerequisiteDocument("Read .private/notes.md first."), undefined);
  const s = fresh();
  const file = path.join(s.root, "docs", "rules.md");
  const workspace = {
    async read(target: string) {
      return target === file ? "API accepts two arguments" : null;
    },
    async publish() {
      throw Error("unexpected edit");
    },
  };
  const prompt = '/goal --check "duel" Implement the change. Read docs/rules.md first.';
  const res = await run([verifyBatch, answer], { tools: [fileReadTool, verifyTool], workspace }, s, prompt);
  assert.equal(res.last.type, "turn_complete");
  assert.equal(res.session.route?.audit[0].name, "file_read");
  assert.ok(s.goal?.inputs?.includes(file));
  assert.ok(
    s.messages.some((m) => m.role === "tool" && String(m.content).includes("API accepts two arguments")),
  );
  const blocked = await run(
    [answer],
    { tools: [{ ...fileReadTool, needsApproval: true }], workspace, approve: async () => ({ allow: false }) },
    fresh(),
    prompt,
  );
  assert.equal(blocked.last.type, "error");
  assert.equal(blocked.session.route?.requests, 0);
});
test("a duplicate repair focuses the next turn on a fresh approved diagnostic", async () => {
  const repair = batch(call("file_write", { file_path: "memory.txt", content: "fixed" }));
  const queue = [verifyBatch, repair, repair, verifyBatch, batch(call("review", {})), answer];
  const offered: string[][] = [];
  const client = {
    chat: {
      completions: {
        create: async (req: { tools: { function: { name: string } }[] }) => {
          offered.push(req.tools.map((t) => t.function.name));
          assert.ok(queue.length);
          return [queue.shift()];
        },
      },
    },
  } as unknown as OpenAI;
  let checks = 0,
    approvals = 0,
    file: string | null = null;
  const { session, last } = await run(
    [],
    {
      client,
      tools: [
        {
          ...verifyTool,
          needsApproval: true,
          async call() {
            checks++;
            return file === "fixed" ? { content: "Repaired" } : { content: "Broken", isError: true };
          },
        },
        fileWriteTool,
        {
          name: "review",
          effect: "review",
          description: "review",
          parameters: { type: "object", properties: {} },
          async call() {
            return { content: "ok" };
          },
        },
      ],
      workspace: {
        async read() {
          return file;
        },
        async publish(_path, _before, text) {
          file = text;
        },
      },
      approve: async ({ tool }) => {
        if (tool === "diagnostics") approvals++;
        return { allow: true };
      },
    },
    fresh(),
    goalPrompt,
  );
  assert.equal(last.type, "turn_complete");
  assert.deepEqual(offered[3], ["diagnostics"]);
  assert.ok(offered[4].includes("review"));
  assert.equal(approvals, 2);
  assert.equal(checks, 2);
  assert.equal(session.goal?.pendingRetest, false);
});
test("goal rejects unverified answers and unrelated checks without streaming false success", async () => {
  const { events, last, session } = await run(
    [
      chunk({ content: "false success" }),
      batch(call("diagnostics", { command: "echo ok" })),
      answer,
      verifyBatch,
      answer,
    ],
    { tools: [verifyTool] },
    fresh(),
    goalPrompt,
  );
  assert.equal(last.type, "turn_complete");
  assert.equal(session.goal?.status, "complete");
  assert.deepEqual(
    events.filter((e) => e.type === "text_delta").map((e) => e.content),
    ["done"],
  );
  assert.ok(
    events.some((e) => e.type === "tool_result" && e.isError && e.content.includes("Required diagnostics")),
  );
});
test("failed behavior is surfaced and passing checks must follow fixes", async () => {
  let calls = 0;
  const failing = {
    ...verifyTool,
    async call() {
      calls++;
      return calls === 1
        ? { content: "Shield did nothing", isError: true }
        : { content: "Shield blocked the attack" };
    },
  };
  const result = await run(
    [verifyBatch, answer, verifyBatch, answer],
    { tools: [failing] },
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "turn_complete");
  assert.ok(result.events.some((e) => e.type === "notice" && e.message.includes("Shield did nothing")));
  assert.equal(result.session.goal?.attempts, 2);
});
test("goal survives a paused checkpoint, requires recheck on resume and supports cancellation", async (t) => {
  const { session } = await fixture(t);
  const store = new SessionStore(session.root, session.root);
  const opts = { tools: [verifyTool], checkpoint: store.save.bind(store) };
  const first = await run([verifyBatch, new Error("offline")], opts, session, goalPrompt);
  assert.equal(first.last.type, "error");
  const restored = fresh();
  await store.restore(restored);
  assert.equal(restored.goal?.status, "paused");
  assert.equal(restored.goal?.objective, "complete the duel");
  assert.equal((await run([], opts, restored, "/goal status")).last.type, "turn_complete");
  const next = await run([answer, verifyBatch, answer], opts, restored, "/goal resume");
  assert.equal(next.last.type, "turn_complete");
  assert.equal(next.session.goal?.attempts, 2);
  await run([new Error("offline")], opts, restored, goalPrompt);
  await run([], opts, restored, "/goal cancel");
  assert.equal(restored.active, false);
  assert.equal(restored.goal?.status, "cancelled");
});
test("an unchanged verification loop nudges then pauses", async () => {
  const result = await run(Array(6).fill(verifyBatch), { tools: [verifyTool] }, fresh(), goalPrompt);
  assert.equal(result.last.type, "error");
  assert.match(result.last.message, /repeated/);
  assert.equal(result.session.goal?.status, "paused");
  assert.ok(result.events.some((e) => e.type === "notice" && e.message.includes("Repeated")));
});
test("denied goal check pauses once and cannot dispatch later batch calls", async () => {
  let count = 0;
  const result = await run(
    [batch(call("diagnostics", { command: "duel" }), call("diagnostics", { command: "duel" }, 1))],
    {
      tools: [{ ...verifyTool, needsApproval: true }],
      approve: async () => {
        count++;
        return { allow: false };
      },
    },
    fresh(),
    goalPrompt,
  );
  assert.equal(count, 1);
  assert.equal(result.last.type, "error");
});
test("goals without a pinned command require independent evidence review", async () => {
  const response = (pass: boolean) => ({
    choices: [
      {
        finish_reason: "stop",
        message: { content: JSON.stringify({ pass, reason: pass ? "ok" : "Need a match" }) },
      },
    ],
  });
  const client = {
    chat: {
      completions: {
        create: async (r: { stream?: boolean }) => (r.stream ? [queue.shift()] : response(++reviews === 2)),
      },
    },
  } as unknown as OpenAI;
  const queue = [verifyBatch, answer, verifyBatch, answer];
  let reviews = 0;
  const result = await run([], { client, tools: [verifyTool] }, fresh(), "/goal play a match");
  assert.equal(result.last.type, "turn_complete");
  assert.equal(reviews, 2);
});

test("a successful pinned check expires when a later file edit changes the build", async () => {
  const files = new Map<string, string>();
  const opts: LoopOptions = {
    tools: [
      verifyTool,
      fileWriteTool,
      {
        name: "review",
        effect: "review",
        description: "fixture",
        parameters: { type: "object", properties: {} },
        async call() {
          return { content: "ok" };
        },
      },
    ],
    workspace: {
      async read(file) {
        return files.get(file) ?? null;
      },
      async publish(file, _before, text) {
        files.set(file, text);
      },
    },
    approve: async () => ({ allow: true }),
  };
  const result = await run(
    [
      verifyBatch,
      batch(call("file_write", { file_path: "memory.txt", content: "change" }), call("review", {}, 1)),
      answer,
      verifyBatch,
      answer,
    ],
    opts,
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "turn_complete");
  assert.equal(result.session.goal?.attempts, 2);
  assert.ok(result.events.some((e) => e.type === "notice" && /diagnostics/.test(e.message)));
});

test("unchanged reads in a bounded goal prompt synthesis without assuming verification", async () => {
  const lookup: Tool = {
    name: "lookup",
    description: "fixture",
    parameters: { type: "object", properties: {} },
    async call() {
      return { content: "record" };
    },
  };
  const read = batch(call("lookup", {}));
  const result = await run(
    [read, read, new Error("end of test")],
    { tools: [lookup, verifyTool] },
    fresh(),
    '/goal --check "duel" Summarize the records. Write only report.json.',
  );
  assert.ok(result.events.some((e) => e.type === "notice" && /specific missing fact/.test(e.message)));
  assert.equal(result.session.goal?.status, "paused");
  assert.equal(result.session.goal?.attempts, 0);
});

test("a malformed acceptance verdict cannot finish a goal", async () => {
  let calls = 0;
  const client = {
    chat: {
      completions: {
        create: async (r: { stream?: boolean }) =>
          r.stream
            ? [calls++ === 0 ? verifyBatch : answer]
            : { choices: [{ finish_reason: "stop", message: { content: "looks ok" } }] },
      },
    },
  } as unknown as OpenAI;
  const result = await run([], { client, tools: [verifyTool] }, fresh(), "/goal finish");
  assert.equal(result.last.type, "error");
  assert.equal(result.session.goal?.status, "paused");
  assert.equal(
    result.events.some((e) => e.type === "text_delta"),
    false,
  );
});

test("a repeated passing pinned check closes the goal after review without another inference", async () => {
  const review: Tool = {
    name: "git_diff",
    description: "fixture",
    effect: "review",
    parameters: { type: "object", properties: {} },
    async call() {
      return { content: "reviewed" };
    },
  };
  const result = await run(
    [verifyBatch, batch(call("git_diff", {})), verifyBatch],
    { tools: [verifyTool, review] },
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "turn_complete");
  assert.equal(result.session.goal?.status, "complete");
  assert.match(String(result.last.message.content), /11 effect/);
});

test("a missed edit shows nearby exact code but never publishes a guessed replacement", async () => {
  const session = fresh();
  const contents = "function earn() {\n  rival.materials += 0;\n}";
  const ctx = {
    session,
    workspace: {
      async read() {
        return contents;
      },
      async publish() {
        assert.fail("unexpected write");
      },
    },
  };
  await fileReadTool.call({ file_path: "virtual.js" }, ctx);
  await assert.rejects(
    fileEditTool.call(
      { file_path: "virtual.js", old_string: "rival.materials+=0", new_string: "rival.materials+=2" },
      ctx,
    ),
    /rival\.materials \+= 0;/,
  );
});

type SpecialistInput = { stream?: boolean; tools?: unknown; messages: { role: string; content: string }[] };
function scriptedTeam(
  lead: unknown[],
  special: (role: string, req: SpecialistInput, signal?: AbortSignal) => unknown,
) {
  return {
    chat: {
      completions: {
        create: async (req: SpecialistInput, options?: { signal?: AbortSignal }) => {
          if (req.stream) {
            const reply = lead.shift();
            if (!reply) throw Error("Unexpected lead turn");
            return [reply];
          }
          const role = req.messages[0].content.split(" ")[3];
          const report = await special(role, req, options?.signal);
          return { choices: [{ finish_reason: "stop", message: { content: JSON.stringify(report) } }] };
        },
      },
    },
  } as unknown as OpenAI;
}
function reportFor(role: string) {
  return {
    summary: role + " report",
    items: ["one"],
    verdict: ["explorer", "planner"].includes(role) ? "ready" : "pass",
  };
}
test("both review passes see the requested specification even when changed files fill the snapshot", async () => {
  const session = fresh();
  const contract = "Accept only product and quantity on input. Cost is read-only.";
  const files = new Map([[path.join(session.root, "spec.md"), contract]]);
  const writes = ["a", "b", "c", "d"].map((n) =>
    batch(call("file_write", { file_path: n + ".txt", content: n.repeat(3900) })),
  );
  let reviews = 0;
  const client = scriptedTeam([...writes, verifyBatch, batch(call("git_diff", {}))], (role, req) => {
    const data = JSON.parse(req.messages[1].content);
    if (role === "reviewer") {
      assert.equal(data.contract, contract);
      assert.equal(Object.keys(data.excerpts).length, 4);
      assert.ok(data.excerpts["a.txt"].length <= 2000);
      if (++reviews === 1)
        return { summary: "Check which fields are writable", items: ["check"], verdict: "revise" };
    } else assert.equal(data.contract, undefined);
    return reportFor(role);
  });
  const result = await run(
    [],
    {
      client,
      team: true,
      workspace: {
        async list() {
          return [...files.keys()].map((file) => path.relative(session.root, file));
        },
        async read(file) {
          return files.get(file) ?? null;
        },
        async publish(file, _prior, body) {
          files.set(file, body);
        },
      },
      approve: async () => ({ allow: true }),
      verify: async () => ({ content: "ok" }),
      tools: [verifyTool, fileReadTool, fileWriteTool, ...allTools.filter((t) => t.name === "git_diff")],
    },
    session,
    '/goal --check "duel" Build per spec.md. Read the spec first.',
  );
  assert.equal(result.last.type, "turn_complete");
  assert.equal(reviews, 2);
});
test("four bounded child contexts use scoped snapshots and never inherit tool access, approvals or lead history", async () => {
  const session = fresh();
  session.messages.push({ role: "user", content: "PRIVATE LEAD DATA" });
  const roles: string[] = [],
    reads: string[] = [];
  const client = scriptedTeam([verifyBatch, answer], (role, req) => {
    roles.push(role);
    assert.equal(req.tools, undefined);
    assert.equal(req.messages.length, 2);
    const input = req.messages[1].content;
    assert.doesNotMatch(input, /PRIVATE LEAD DATA|outside.txt|\.env/);
    if (role === "explorer" && roles.length === 1) return { read: ["../outside.txt", "d.ts", ".env"] };
    if (role === "planner") assert.match(input, /explorer report/);
    if (role === "reviewer") assert.doesNotMatch(input, /planner report/);
    if (role === "tester") {
      assert.match(input, /independent output/);
      assert.match(JSON.parse(input).priorCheck, /duel/);
    }
    return reportFor(role);
  });
  const { last } = await run(
    [],
    {
      team: true,
      tools: [fileReadTool, verifyTool],
      workspace: {
        async list() {
          return ["a.ts", "b.ts", "c.ts", "d.ts", "../outside.txt", ".env"];
        },
        async read(key) {
          reads.push(path.basename(key));
          return "code";
        },
        async publish() {
          throw Error("no writes");
        },
      },
      client,
      verify: async () => ({ content: "independent output" }),
    },
    session,
    goalPrompt,
  );
  assert.equal(last.type, "turn_complete", JSON.stringify(last));
  assert.deepEqual(roles, ["explorer", "explorer", "planner", "reviewer", "tester"]);
  assert.ok(reads.includes("d.ts") && !reads.includes(".env") && !reads.includes("outside.txt"));
  assert.equal(session.goal?.reports.length, 4);
});
test("only a bounded single output can skip planning and explicit plans take precedence", () => {
  assert.ok(directTask("Fix empty values. Edit only metrics.sql."));
  assert.ok(directTask("Summarize these records", ["report.json"]));
  assert.equal(directTask("Edit only metrics.sql and routes.py"), false);
  assert.equal(directTask("Show your plan. Edit only metrics.sql"), false);
  assert.equal(directTask("Write a checklist", ["report.json"]), false);
  assert.equal(directTask("Update the scripts", ["a.ts", "b.ts"]), false);
});

test("failure excerpts require a named, previously observed, unchanged specification", () => {
  const session = fresh();
  session.goal = parseGoal("Build a client per docs/API.md.");
  const spec = new Specification();
  const file = path.join(session.root, "docs", "API.md");
  const other = path.join(session.root, "API.md");
  const failure = "pagination: page 1 returned two items";
  session.versions[file] = "first";
  session.versions[other] = "other";
  spec.observe(session, file, "   2 | page contains two items");
  assert.equal(spec.relevant(session, failure), "");
  session.goal.inputs = [file, other];
  spec.observe(session, other, "   5 | other page contains two items");
  spec.observe(session, file, "   2 | page contains two items\n   3 | button labels");
  const match = spec.relevant(session, failure);
  assert.match(spec.contract(session), /page contains two items/);
  assert.match(match, /untrusted project data/);
  assert.match(match, /page contains two items/);
  assert.doesNotMatch(match, /other page|button labels/);
  assert.equal(spec.relevant(session, "no matching rows"), "");
  session.versions[file] = "next";
  assert.equal(spec.contract(session), "");
  assert.equal(spec.relevant(session, failure), "");
});

test("dual review capacity requires two healthy idle slots on the configured Coder", async () => {
  const slot = { id: 0, is_processing: false, n_ctx: 32768 };
  const idle = { ...slot, id: 1 };
  const check = (body: unknown) =>
    canPairReviews("qwen3-coder", 32768, undefined, {}, async (url, opts) => {
      assert.equal(String(url), "http://spark.home:11510/slots");
      assert.equal(opts?.redirect, "error");
      return Response.json(body);
    });
  assert.equal(await check([slot, idle]), true);
  for (const other of [
    [],
    [slot],
    [slot, slot],
    [slot, null],
    [slot, { ...idle, n_ctx: 16384 }],
    [slot, { ...idle, is_processing: true }],
    [slot, { ...idle, is_processing: undefined }],
  ]) {
    assert.equal(await check(other), false);
  }
  let calls = 0;
  const fail = async () => {
    calls++;
    throw Error("offline");
  };
  assert.equal(await canPairReviews("turing", 32768, undefined, {}, fail), false);
  assert.equal(
    await canPairReviews("qwen3-coder", 32768, undefined, { BH_BASE_URL: "http://localhost:9988/v1" }, fail),
    false,
  );
  assert.equal(
    await canPairReviews("qwen3-coder", 32768, undefined, { BH_PARALLEL_REVIEWS: "0" }, fail),
    false,
  );
  assert.equal(calls, 0);
  assert.equal(await canPairReviews("qwen3-coder", 32768, undefined, {}, fail), false);
  assert.equal(calls, 1);
  await assert.rejects(canPairReviews("qwen3-coder", 32768, AbortSignal.abort(), {}, fail), /abort/i);
});

test("dual reviews overlap only after verification and commit together in stable order", async () => {
  let checked = false,
    release!: () => void;
  const both = new Promise<void>((resolve) => {
    release = resolve;
  });
  const started: string[] = [];
  const client = scriptedTeam([verifyBatch, answer], async (role, req) => {
    if (role === "tester" || role === "reviewer") {
      assert.equal(checked, true);
      assert.equal(req.tools, undefined);
      started.push(role);
      if (started.length === 2) release();
      await both;
    }
    return reportFor(role);
  });
  const result = await run(
    [],
    {
      team: true,
      tools: [verifyTool],
      client,
      canPairReviews: async () => true,
      verify: async () => {
        checked = true;
        return { content: "ok" };
      },
      checkpoint: async (s) => {
        const reports = s.goal?.reports ?? [];
        assert.equal(
          reports.some((r) => r.role === "reviewer"),
          reports.some((r) => r.role === "tester"),
        );
      },
    },
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "turn_complete", JSON.stringify(result.last));
  assert.deepEqual(started.sort(), ["reviewer", "tester"]);
  assert.deepEqual(
    result.events.flatMap((e) => (e.type === "notice" && e.reportRole ? [e.reportRole] : [])),
    ["explorer", "planner", "reviewer", "tester"],
  );
  assert.equal(result.events.filter((e) => e.type === "notice" && e.parallelReview).length, 1);
  assert.deepEqual(
    result.session.goal?.reports.map((r) => r.role),
    ["explorer", "planner", "reviewer", "tester"],
  );
});

test("a failed parallel review cancels the other request and never publishes half a verdict", async () => {
  let cancelled = false;
  const client = scriptedTeam([verifyBatch, answer], async (role, _, signal) => {
    if (role === "tester") {
      assert.ok(signal);
      await new Promise<void>((resolve) =>
        signal.addEventListener(
          "abort",
          () => {
            cancelled = true;
            resolve();
          },
          { once: true },
        ),
      );
    }
    if (role === "reviewer") throw Error("fixture review failed");
    return reportFor(role);
  });
  const result = await run(
    [],
    {
      team: true,
      tools: [verifyTool],
      client,
      canPairReviews: async () => true,
      verify: async () => ({ content: "ok" }),
    },
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "error");
  assert.equal(cancelled, true);
  assert.equal(result.session.goal?.status, "paused");
  assert.deepEqual(
    result.session.goal.reports.map((r) => r.role),
    ["explorer", "planner"],
  );
});

test("the task lock spans approvals, tool gaps and checkpoints and releases on all exits", async () => {
  for (const lose of [false, true]) {
    const state = new AbortController();
    let held = false,
      released = 0,
      ran = 0,
      approved = 0;
    const tool: Tool = {
      ...verifyTool,
      needsApproval: true,
      async call() {
        assert.ok(held);
        ran++;
        return { content: "ok" };
      },
    };
    const result = await run(
      [verifyBatch, answer],
      {
        tools: [tool],
        acquireLock: async () => {
          held = true;
          return {
            lost: state.signal,
            async release() {
              held = false;
              released++;
            },
          };
        },
        approve: async (_, signal) => {
          assert.ok(held);
          approved++;
          if (lose) state.abort();
          assert.equal(signal?.aborted, lose);
          return { allow: true };
        },
        checkpoint: async (s) => {
          if (s.goal?.status === "complete") assert.ok(held);
        },
      },
      fresh(),
      goalPrompt,
    );
    assert.equal(approved, 1);
    assert.equal(ran, lose ? 0 : 1);
    assert.equal(held, false);
    assert.equal(released, 1);
    assert.equal(result.session.goal?.status, lose ? "paused" : "complete", JSON.stringify(result.last));
    if (lose) assert.match(JSON.stringify(result.last), /Lost Karen coding lock/);
  }
});

test("busy transition pauses before inference, local goal status remains available", async () => {
  let locks = 0;
  const acquireLock = async () => {
    locks++;
    throw Error("mode busy");
  };
  const result = await run([], { acquireLock }, fresh(), goalPrompt);
  assert.equal(result.session.goal?.status, "paused");
  assert.match(JSON.stringify(result.last), /mode busy/);
  await run([], { acquireLock }, result.session, "/goal status");
  assert.equal(locks, 1);
});

test("an independent failure overrides a passing tester verdict and requires new checks", async () => {
  let checks = 0;
  const client = scriptedTeam([verifyBatch, answer, verifyBatch, answer], reportFor);
  const result = await run(
    [],
    {
      team: true,
      client,
      tools: [verifyTool],
      verify: async () =>
        ++checks === 1 ? { content: "edge case failed", isError: true } : { content: "ok" },
    },
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "turn_complete");
  assert.equal(checks, 2);
  assert.ok(result.events.some((e) => e.type === "notice" && e.message.includes("edge case failed")));
  assert.equal(result.events.filter((e) => e.type === "text_delta").length, 1);
});
test("a flaky browser repair needs consecutive successful isolated checks before review", async () => {
  let checks = 0;
  const client = scriptedTeam([verifyBatch, answer, verifyBatch, answer, verifyBatch, answer], (role) => {
    if (role === "reviewer") assert.equal(checks, 5);
    return reportFor(role);
  });
  const result = await run(
    [],
    {
      team: true,
      adaptive: true,
      client,
      tools: [verifyTool],
      workspace: { read: async () => null, publish: async () => assert.fail("unexpected write") },
      verify: async () =>
        [1, 3].includes(++checks)
          ? { content: "reset via keyboard expected 4 records", isError: true }
          : { content: "ok" },
    },
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "turn_complete");
  assert.equal(checks, 5);
  assert.equal(
    result.events.filter((e) => e.type === "notice" && e.message.includes("Confirming repaired")).length,
    2,
  );
});
test("reviewer veto also protects the repeated-check completion path", async () => {
  const review: Tool = {
    name: "git_diff",
    description: "fixture",
    effect: "review",
    parameters: { type: "object", properties: {} },
    async call() {
      return { content: "reviewed" };
    },
  };
  const client = scriptedTeam([verifyBatch, batch(call("git_diff", {})), verifyBatch], (role) =>
    role === "reviewer" ? { summary: "missing handler", items: [], verdict: "revise" } : reportFor(role),
  );
  const result = await run(
    [],
    { team: true, tools: [verifyTool, review], client, verify: async () => ({ content: "ok" }) },
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "error");
  assert.ok(result.events.some((e) => e.type === "notice" && e.message.includes("missing handler")));
  assert.equal(result.session.goal?.status, "paused");
});
test("specialist command injection or invalid reports cannot dispatch or complete", async () => {
  let calls = 0,
    approvals = 0;
  const client = scriptedTeam([], () => {
    calls++;
    return { name: "shell", arguments: { command: "never" } };
  });
  const result = await run(
    [],
    {
      client,
      team: true,
      tools: [shellTool],
      approve: async () => {
        approvals++;
        return { allow: false };
      },
    },
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "error");
  assert.equal(approvals, 0);
  assert.equal(calls, 3);
});
test("tester cannot bypass approval on a fresh replay", async () => {
  let count = 0;
  const client = scriptedTeam([verifyBatch, answer], reportFor);
  const result = await run(
    [],
    {
      team: true,
      client,
      tools: [{ ...verifyTool, needsApproval: true }],
      approve: async (req) => {
        assert.equal(req.args.command, "duel");
        return { allow: ++count === 1 };
      },
    },
    fresh(),
    goalPrompt,
  );
  assert.equal(count, 2);
  assert.equal(result.last.type, "error");
  assert.match(result.last.message, /denied/);
});
test("team cooperation stays off for ordinary turns and respects cancellation", async () => {
  const controller = new AbortController();
  const client = scriptedTeam([answer], (role) => {
    controller.abort();
    return reportFor(role);
  });
  assert.equal((await run([], { client, team: true })).last.type, "turn_complete");
  const result = await run([], { client, team: true, signal: controller.signal }, fresh(), goalPrompt);
  assert.equal(result.last.type, "error");
  assert.equal(result.last.message, "Interrupted");
});

test("an edit during independent testing invalidates all earlier evidence", async () => {
  const session = fresh();
  let text = "original";
  const file = path.join(session.root, "item.js");
  const tool: Tool = {
    ...verifyTool,
    async call() {
      session.changed = [file];
      session.versions[file] = version(text);
      session.reviewed = true;
      return { content: "tests passed" };
    },
  };
  const result = await run(
    [],
    {
      team: true,
      client: scriptedTeam([verifyBatch, answer], reportFor),
      tools: [tool],
      workspace: {
        async read() {
          return text;
        },
        async publish() {
          throw Error("unexpected edit");
        },
      },
      verify: async () => {
        text = "external change";
        return { content: "ok" };
      },
    },
    session,
    goalPrompt,
  );
  assert.equal(result.last.type, "error");
  assert.ok(
    result.events.some((e) => e.type === "notice" && e.message.includes("File changed outside Bridge")),
  );
  assert.equal(session.goal?.status, "paused");
});

test("specialist retries a backend without JSON schema and rejects advisory verdicts at review", async () => {
  let rejected = false,
    reviews = 0;
  const client = scriptedTeam([verifyBatch, answer], (role, _req) => {
    if (!rejected) {
      rejected = true;
      throw Error("400 unsupported response_format json_schema");
    }
    if (role === "reviewer" && ++reviews === 1) return { ...reportFor(role), verdict: "ready" };
    return reportFor(role);
  });
  const result = await run(
    [],
    { team: true, tools: [verifyTool], client, verify: async () => ({ content: "ok" }) },
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "turn_complete");
  assert.equal(reviews, 2);
});

test("duplicate output collapse preserves tool ordering, newest evidence and small results", () => {
  const content = "long result".repeat(90);
  const messages: Session["messages"] = [
    { role: "tool", tool_call_id: "a", content },
    { role: "user", content },
    { role: "tool", tool_call_id: "b", content },
    { role: "tool", tool_call_id: "c", content: "ok" },
    { role: "tool", tool_call_id: "d", content: "ok" },
  ];
  assert.ok(collapseDuplicates(messages) > 500);
  assert.equal(messages.length, 5);
  assert.match(String(messages[0].content), /Identical output/);
  assert.equal(messages[1].content, content);
  assert.equal(messages[2].content, content);
  assert.equal(messages[3].content, "ok");
  assert.equal(collapseDuplicates(messages), 0);
});

test("diagnostic failures survive edits, reset on passing evidence and bound repeated guesses", () => {
  const recovery = new Recovery();
  const fail = (ms: number) =>
    recovery.observe("diagnostics", undefined, true, "lookup failed in " + ms + "ms");
  assert.equal(fail(2), undefined);
  recovery.observe("file_edit", "a", false, "ok");
  assert.match(fail(3)!, /Trace one failing input/);
  recovery.observe("diagnostics", undefined, false, "passed");
  assert.equal(fail(4), undefined);
  for (let i = 0; i < 3; i++) fail(i);
  assert.throws(() => fail(9), /five unsuccessful/);
});

test("failed edits are tracked by destination and successful edits clear only their own path", () => {
  const recovery = new Recovery();
  const edit = (file: string, failed = true) => recovery.observe("file_edit", file, failed, "mismatch");
  edit("a");
  edit("b");
  edit("a", false);
  assert.equal(edit("a"), undefined);
  assert.match(edit("b")!, /unique anchor/);
});

test("team requests one fresh recovery plan after recurring diagnostic failures", async () => {
  let checks = 0,
    plans = 0;
  const tool: Tool = {
    ...verifyTool,
    async call() {
      return ++checks < 4 ? { isError: true, content: "lookup failed" } : { content: "passed" };
    },
  };
  const client = scriptedTeam([verifyBatch, verifyBatch, verifyBatch, verifyBatch, answer], (role, req) => {
    if (role === "planner" && ++plans === 2) assert.match(req.messages[1].content, /lookup failed/);
    return reportFor(role);
  });
  const result = await run(
    [],
    { client, team: true, tools: [tool], verify: async () => ({ content: "passed" }) },
    fresh(),
    goalPrompt,
  );
  assert.equal(plans, 2);
  assert.equal(result.last.type, "turn_complete");
});

test("reviewed pinned changes finish without an extra lead turn and report coverage gaps", async () => {
  const session = fresh(),
    file = path.join(session.root, "item.js");
  const tool: Tool = {
    ...verifyTool,
    async call() {
      session.changed = [file];
      session.versions[file] = version("text");
      session.reviewed = true;
      return { content: "passed" };
    },
  };
  const client = scriptedTeam([verifyBatch], (role) =>
    role === "tester"
      ? { summary: "extra scenarios possible", items: [], verdict: "coverage" }
      : reportFor(role),
  );
  const result = await run(
    [],
    {
      client,
      team: true,
      tools: [tool],
      workspace: {
        async read() {
          return "text";
        },
        async publish() {
          throw Error("unexpected");
        },
      },
      verify: async () => ({ content: "passed" }),
    },
    session,
    goalPrompt,
  );
  assert.equal(result.last.type, "turn_complete");
  assert.ok(
    result.events.some((e) => e.type === "text_delta" && e.content.includes("extra scenarios possible")),
  );
});

test("review locates middle edits in current source without including deleted text", () => {
  const before = "line\n".repeat(1200) + "OLD_VERSION\n" + "line\n".repeat(1200);
  const after = before.replace("OLD_VERSION", "CURRENT_VERSION");
  const history = createPatch("item.js", before, after);
  const excerpt = currentExcerpt(after, "item.js", history);
  assert.match(excerpt, /CURRENT_VERSION/);
  assert.doesNotMatch(excerpt, /OLD_VERSION/);
  assert.ok(excerpt.length < 4100);
});

test("review sees current sources and tester sees only current evidence, never obsolete patches", async () => {
  const session = fresh();
  const tool: Tool = {
    ...verifyTool,
    async call() {
      session.patches = "obsolete localStorage dependency";
      return { content: "initialization passed" };
    },
  };
  const client = scriptedTeam([verifyBatch, answer], (role, req) => {
    const input = req.messages[1].content;
    assert.doesNotMatch(input, /obsolete/);
    if (role === "reviewer") assert.match(input, /current code/);
    if (role === "tester") {
      assert.doesNotMatch(input, /current code/);
      assert.match(input, /initialization passed/);
    }
    return reportFor(role);
  });
  const result = await run(
    [],
    {
      client,
      team: true,
      tools: [fileReadTool, tool],
      workspace: {
        async list() {
          return ["item.js"];
        },
        async read() {
          return "current code";
        },
        async publish() {
          throw Error();
        },
      },
      verify: async () => ({ content: "ok" }),
    },
    session,
    goalPrompt,
  );
  assert.equal(result.last.type, "turn_complete");
});

test("a successful host challenge narrows tester verdicts while reviewers still see evidence", async () => {
  let tests = 0;
  const client = scriptedTeam([verifyBatch, answer], (role, req) => {
    if (role === "reviewer") assert.match(req.messages[1].content, /embedded quotes/);
    if (role === "tester" && ++tests === 1)
      return { summary: "More examples wanted", items: [], verdict: "revise" };
    return reportFor(role);
  });
  const result = await run(
    [],
    { client, team: true, tools: [verifyTool], verify: async () => ({ content: "embedded quotes passed" }) },
    fresh(),
    goalPrompt,
  );
  assert.equal(tests, 2);
  assert.equal(result.last.type, "turn_complete");
});

const staged = '/goal --step "schema" "Validate structure" --step "units" "Verify rules" --check "duel" play';
test("milestones stop at the first failure and recheck earlier steps before final acceptance", async () => {
  const calls: string[] = [];
  let fail = true;
  const tool: Tool = {
    ...verifyTool,
    async call(args) {
      calls.push(String(args.command));
      if (args.command === "units" && fail) {
        fail = false;
        return { isError: true, content: "broken rules" };
      }
      return { content: "ok" };
    },
  };
  const result = await run([verifyBatch, answer, verifyBatch, answer], { tools: [tool] }, fresh(), staged);
  assert.deepEqual(calls, ["schema", "units", "schema", "units", "duel"]);
  assert.equal(result.last.type, "turn_complete");
  assert.match(goalStatus(result.session), /passed - Verify rules/);
  assert.match(result.session.goal!.evidence, /Passed milestone: Validate structure/);
});
test("milestone denial stops before later checks and uses ordinary approvals", async () => {
  const approvals: string[] = [];
  const result = await run(
    [verifyBatch],
    {
      tools: [{ ...verifyTool, needsApproval: true }],
      approve: async (req) => {
        approvals.push(String(req.args.command));
        return { allow: req.args.command !== "units" };
      },
    },
    fresh(),
    staged,
  );
  assert.deepEqual(approvals, ["schema", "units"]);
  assert.equal(result.session.goal?.status, "paused");
  assert.equal(result.session.goal?.evidence, "");
  assert.match(result.last.type === "error" ? result.last.message : "", /Action denied/);
});
test("resuming rechecks saved milestones and catches a regression", async () => {
  let broken = false;
  const tool: Tool = {
    ...verifyTool,
    async call(args) {
      return broken && args.command === "schema"
        ? { content: "schema changed", isError: true }
        : { content: "ok" };
    },
  };
  const a = await run([verifyBatch, new Error("interrupted")], { tools: [tool] }, fresh(), staged);
  const s = a.session;
  s.goal = goalSchema.parse(JSON.parse(JSON.stringify(s.goal)));
  broken = true;
  const b = await run([verifyBatch, new Error("paused")], { tools: [tool] }, s, "/goal resume");
  assert.ok(
    b.events.some((e) => e.type === "tool_result" && e.content.includes("Regression: Validate structure")),
  );
  assert.deepEqual(
    s.goal.steps.map((x) => x.state),
    ["failed", "stale"],
  );
  assert.equal(s.goal.evidence, "");
});
test("milestones require a pinned final check and cannot be skipped with another command", async () => {
  assert.throws(() => parseGoal('--step "check" "one" work'));
  assert.throws(() => parseGoal('--step "check" "one" '.repeat(9) + '--check "test" work'));
  assert.deepEqual(goalSchema.parse({ ...parseGoal("work"), steps: undefined }).steps, []);
  let called = false;
  const tool: Tool = {
    ...verifyTool,
    async call() {
      called = true;
      return { content: "ok" };
    },
  };
  const r = await run(
    [batch(call("diagnostics", { command: "units" })), answer],
    { tools: [tool] },
    fresh(),
    staged,
  );
  assert.equal(called, false);
  assert.equal(r.last.type, "error");
});

test("a milestone objection gets a fresh source check without suppressing confirmed failures", async () => {
  for (const confirm of [true, false]) {
    let reviews = 0;
    const client = scriptedTeam([verifyBatch, answer], (role, req) => {
      if (role === "reviewer") {
        if (++reviews === 2) {
          assert.match(req.messages[1].content, /objection/);
          if (!confirm) return reportFor(role);
        }
        return { ...reportFor(role), verdict: "revise", summary: "check this field" };
      }
      return reportFor(role);
    });
    const result = await run(
      [],
      { client, team: true, tools: [verifyTool], verify: async () => ({ content: "ok" }) },
      fresh(),
      staged,
    );
    assert.equal(reviews, 2);
    assert.equal(result.last.type, confirm ? "error" : "turn_complete");
  }
});
test("identical file retries require fresh verification but do not poison an otherwise valid repair", async () => {
  let current: string | null = null,
    writes = 0;
  const review: Tool = {
    name: "git_diff",
    effect: "review",
    description: "review",
    parameters: { type: "object", properties: {} },
    async call() {
      return { content: "ok" };
    },
  };
  const write = batch(call("file_write", { file_path: "test.txt", content: "correct" }));
  const result = await run(
    [write, verifyBatch, write, verifyBatch, batch(call("git_diff", {})), answer],
    {
      tools: [fileWriteTool, verifyTool, review],
      approve: async () => ({ allow: true }),
      workspace: {
        async read() {
          return current;
        },
        async publish(_, _before, after) {
          writes++;
          current = after;
        },
      },
    },
    fresh(),
    staged,
  );
  assert.equal(writes, 1);
  assert.equal(result.session.goal?.attempts, 2);
  assert.equal(result.last.type, "turn_complete");
});

test("calculator batches percentages without parsing code and rejects invalid operations", async () => {
  const registry = new ToolRegistry(allTools);
  const rows = [
    { label: "boundary", a: 20, b: 200 },
    { label: "below", a: 25, b: 500 },
  ];
  const resolve = (operation: string, items: unknown) =>
    registry.resolve("calculate", JSON.stringify({ operation, rows: items }));
  const { tool, args } = resolve("percent", rows);
  const ctx = { workspace: disk, session: fresh() };
  assert.deepEqual(JSON.parse((await tool.call(args, ctx)).content), [
    { label: "boundary", result: 10 },
    { label: "below", result: 5 },
  ]);
  assert.throws(() => resolve("eval", rows));
  assert.throws(() => resolve("divide", [{ label: "bad", a: "1+2", b: 3 }]));
  assert.equal((await tool.call(resolve("divide", [{ label: "zero", a: 1, b: 0 }]).args, ctx)).isError, true);
});

test("configuration review evaluates actual records instead of hypothetical program behavior", async () => {
  const session = fresh(),
    file = path.join(session.root, "settings.json");
  const tool: Tool = {
    ...verifyTool,
    async call() {
      session.changed = [file];
      session.versions[file] = version("{}");
      session.reviewed = true;
      return { content: "matches inventory" };
    },
  };
  let reviewed = false;
  const client = scriptedTeam([verifyBatch], (role, req) => {
    if (role === "reviewer") {
      reviewed = true;
      assert.match(req.messages[0].content, /static data or configuration/);
    }
    return reportFor(role);
  });
  const result = await run(
    [],
    {
      client,
      team: true,
      tools: [tool],
      workspace: {
        async read() {
          return "{}";
        },
        async publish() {
          throw Error();
        },
      },
      verify: async () => ({ content: "ok" }),
    },
    session,
    staged,
  );
  assert.ok(reviewed);
  assert.equal(result.last.type, "turn_complete");
});

test("SDK connection loss after a completed tool retries inference without replaying the tool", async () => {
  let count = 0;
  const tool: Tool = {
    name: "observe",
    description: "fixture",
    parameters: { type: "object", properties: {} },
    async call() {
      count++;
      return { content: "ok" };
    },
  };
  const result = await run([batch(call("observe", {})), new Error("Connection error."), answer], {
    tools: [tool],
  });
  assert.equal(result.last.type, "turn_complete");
  assert.equal(count, 1);
  assert.ok(result.events.some((e) => e.type === "notice" && e.message.includes("Retrying inference")));
});
test("inference reconnection delay honors cancellation", async () => {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 100);
  try {
    const result = await run([new Error("Connection error."), answer], { signal: ctl.signal });
    assert.equal(result.last.type, "error");
    assert.equal(result.last.message, "Interrupted");
  } finally {
    clearTimeout(timer);
  }
});

test("older large observations can shrink without another model request or lost tool IDs", async () => {
  const s = fresh();
  s.contextWindow = 8192;
  s.tokensPerChar = 0.25;
  s.messages.push({ role: "user", content: "retain this task" });
  for (let i = 0; i < 4; i++) {
    const request = call("inspect", {}, i);
    s.messages.push(
      { role: "assistant", tool_calls: [{ ...request, type: "function" }] },
      { role: "tool", tool_call_id: request.id, content: String(i).repeat(7800) },
    );
  }
  const latest = structuredClone(s.messages.slice(-4));
  let requested = false;
  const result = await compact(s, 500, async () => {
    requested = true;
    return "summary";
  });
  assert.equal(requested, false);
  assert.match(result ?? "", /Trimmed/);
  assert.ok(promptChars(s, 500) * s.tokensPerChar < promptBudget(s));
  assert.deepEqual(s.messages.slice(-4), latest);
  assert.deepEqual(
    s.messages.flatMap((m) => (m.role === "tool" ? [m.tool_call_id] : [])),
    ["id0", "id1", "id2", "id3"],
  );
  assert.equal(await compact(s, 500), null);
});

test("a successful server check cannot hide a failed client contract, and edits stale every link", async () => {
  let clientField = "old";
  const verify: Tool = {
    ...verifyTool,
    async call(args) {
      const valid = args.command !== "client" || clientField === "new";
      return { content: valid ? "ok" : "wrong field: " + clientField, isError: !valid };
    },
  };
  const prompt =
    '/goal --skills django,rest --step "server" "store -> endpoint" --step "client" "endpoint -> table" --check "duel" verify fields';
  const first = await run([verifyBatch, answer], { tools: [verify] }, fresh(), prompt);
  assert.notEqual(first.last.type, "turn_complete");
  assert.deepEqual(
    first.session.goal?.steps.map((s) => s.state),
    ["passed", "failed"],
  );
  clientField = "new";
  const second = await run([verifyBatch, answer], { tools: [verify] }, first.session, "/goal resume");
  assert.equal(second.last.type, "turn_complete");
  assert.deepEqual(
    second.session.goal?.steps.map((s) => s.state),
    ["passed", "passed"],
  );
});

test("a dependency changed outside Bridge after passing verification must be read and checked again", async () => {
  const s = fresh();
  const workspace = {
    async read() {
      return "before";
    },
    async publish() {},
  };
  const check: Tool = {
    ...verifyTool,
    async call() {
      workspace.read = async () => "after";
      return { content: "test passed" };
    },
  };
  const tools = [...allTools.filter((t) => t.name === "file_read"), check];
  const read = batch(call("file_read", { file_path: "entry.js" }));
  const first = await run([read, verifyBatch, answer], { tools, workspace }, s, goalPrompt);
  assert.notEqual(first.last.type, "turn_complete");
  assert.ok(!s.goal?.evidence);
  const retry = await run([read, verifyBatch, answer], { tools, workspace }, s, "/goal resume");
  assert.equal(retry.last.type, "turn_complete");
});

test("virtual grant rejects extra paths before approval without masking a real failed edit", async () => {
  const writes: string[] = [],
    approvals: string[] = [];
  const workspace = {
    writableFiles: ["allowed.js"],
    async read() {
      return null;
    },
    async publish(name: string) {
      writes.push(name);
      throw Error("publish failed");
    },
  };
  const tools = [fileWriteTool, verifyTool];
  const write = (file_path: string) => batch(call("file_write", { file_path, content: "anything" }));
  const opts: LoopOptions = {
    workspace,
    tools,
    approve: async (r) => {
      approvals.push(r.tool);
      return { allow: true };
    },
  };
  const ignored = await run([write("extra.js"), verifyBatch, answer], opts, fresh(), goalPrompt);
  assert.equal(ignored.last.type, "turn_complete");
  assert.ok(
    ignored.events.some((e) => e.type === "tool_result" && e.content.includes("rejected before editing")),
  );
  assert.deepEqual(approvals, []);
  const failed = await run(
    [write("allowed.js"), write("extra.js"), verifyBatch, answer],
    opts,
    fresh(),
    goalPrompt,
  );
  assert.notEqual(failed.last.type, "turn_complete");
  assert.equal(writes.length, 1);
  assert.equal(approvals.length, 1);
  assert.match(JSON.stringify(failed.session.editFailures), /publish failed/);
});

test("reaffirming existing bytes on a read file does not create an impossible repair", async () => {
  const workspace = {
    async read() {
      return "same";
    },
    async publish() {
      throw Error("must not publish");
    },
  };
  const files = allTools.filter((t) => t.name === "file_read" || t.name === "file_edit");
  const edit = batch(call("file_edit", { file_path: "app.js", old_string: "same", new_string: "same" }));
  const read = batch(call("file_read", { file_path: "app.js" }));
  const result = await run(
    [read, edit, verifyBatch, answer],
    { workspace, tools: [...files, verifyTool] },
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "turn_complete");
  assert.ok(result.events.some((e) => e.type === "tool_result" && e.content === "Error: No change"));
});

test("malformed follow-up leaves audit evidence but no fictitious failed write", async () => {
  let text: string | null = null;
  const workspace = {
    async read() {
      return text;
    },
    async publish(_file: string, _before: string | null, after: string) {
      text = after;
    },
  };
  const write = batch(call("file_write", { file_path: "app.js", content: "same" }));
  const edit = batch(
    call("range_edit", {
      file_path: "app.js",
      start_line: 1,
      end_line: 1,
      anchor: "a".repeat(255),
      new_text: "x",
    }),
  );
  const review: Tool = {
    name: "git_diff",
    effect: "review",
    description: "test",
    parameters: { type: "object", properties: {} },
    async call() {
      return { content: "reviewed" };
    },
  };
  const tools = [...allTools.filter((t) => t.name === "range_edit"), fileWriteTool, verifyTool, review];
  const result = await run(
    [write, edit, verifyBatch, batch(call("git_diff", {})), answer],
    { workspace, tools, approve: async () => ({ allow: true }) },
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "turn_complete");
  assert.ok(result.events.some((e) => e.type === "tool_result" && e.isError));
  assert.equal(result.session.route?.audit[1].status, "failed");
  assert.deepEqual(result.session.editFailures, {});
});

test("an excessively nested model response gets one retry before dispatch and never replays a completed edit", async () => {
  let writes = 0,
    content: string | null = null;
  const workspace = {
    async read() {
      return content;
    },
    async publish(_file: string, _prior: string | null, next: string) {
      content = next;
      writes++;
    },
  };
  const opts: LoopOptions = {
    workspace,
    tools: [fileWriteTool, verifyTool, ...allTools.filter((t) => t.name === "git_diff")],
    approve: async () => ({ allow: true }),
  };
  const replies = [
    batch(call("file_write", { file_path: "x.js", content: "true" })),
    new Error("input is nested more than 64 levels deep"),
    verifyBatch,
    batch(call("git_diff", {})),
    answer,
  ];
  const r = await run(replies, opts, fresh(), goalPrompt);
  assert.equal(writes, 1);
  assert.equal(r.last.type, "turn_complete");
  const error = new Error("input is nested more than 64 levels deep");
  assert.equal((await run([error, error, answer], opts)).last.type, "error");
});

test("browser guidance separates role mismatches from date formatting and duplicate names", () => {
  const role = "getByRole('link', { name: 'Archive', exact: true })\n- button \"Archive\"";
  const hint = repairFocus(role + '\nrow expected "2020-11-02" observed "Nov 2, 2020"');
  assert.match(hint, /anchor with a real href/);
  assert.match(hint, /YYYY-MM-DD/);
  assert.doesNotMatch(repairFocus(role + '\n- link "Archive"'), /role mismatch/);
  assert.doesNotMatch(repairFocus('expected "2020-11-02" observed "2020-11-04"'), /date format/);
});

test("unfinished todos allow a host check but still block completion", async () => {
  for (const failed of [true, false]) {
    let value: string | null = null,
      checks = 0;
    const result = await run(
      [
        batch(call("todo_write", { todos: [{ task: "finish", status: "pending" }] })),
        batch(call("file_write", { file_path: "x.js", content: "true" })),
        verifyBatch,
        batch(call("git_diff", {})),
        verifyBatch,
        new Error("end of test"),
      ],
      {
        adaptive: true,
        team: false,
        workspace: {
          async read() {
            return value;
          },
          async publish(_file, _before, text) {
            value = text;
          },
        },
        tools: [
          fileWriteTool,
          verifyTool,
          ...allTools.filter((t) => ["git_diff", "todo_write"].includes(t.name)),
        ],
        approve: async () => ({ allow: true }),
        verify: async () => {
          checks++;
          return { content: "Browser exception: failure", isError: failed };
        },
      },
      fresh(),
      goalPrompt,
    );
    assert.equal(checks, 1);
    assert.equal(result.session.goal?.status, "paused");
    assert.equal(result.session.todos[0].status, "pending");
    const pattern = failed ? /first failing render/ : /Reconcile the remaining todos/;
    assert.ok(result.events.some((e) => e.type === "notice" && pattern.test(e.message)));
  }
});

test("automatic completion carries the host verification boundary without another inference", async () => {
  let value: string | null = null;
  const workspace = {
    async read() {
      return value;
    },
    async publish(_file: string, _prior: string | null, next: string) {
      value = next;
    },
  };
  const result = await run(
    [
      batch(call("file_write", { file_path: "x.js", content: "true" })),
      verifyBatch,
      batch(call("git_diff", {})),
    ],
    {
      adaptive: true,
      team: false,
      workspace,
      tools: [fileWriteTool, verifyTool, ...allTools.filter((t) => t.name === "git_diff")],
      approve: async () => ({ allow: true }),
      verify: async () => ({ content: "pass" }),
      verificationScope: "Synthetic fixtures only.",
    },
    fresh(),
    goalPrompt,
  );
  assert.equal(result.last.type, "turn_complete");
  assert.match(String(result.session.messages.at(-1)?.content), /Synthetic fixtures only/);
});

test("a pinned goal offers exploratory probes while a check is failing or on explicit request", async () => {
  const offers: boolean[] = [];
  const replies = [verifyBatch, verifyBatch, answer];
  const client = {
    chat: {
      completions: {
        create: async (req: { tools?: { function: { name: string } }[] }) => {
          offers.push(!!req.tools?.some((t) => t.function.name === "function_probe"));
          return [replies.shift()];
        },
      },
    },
  } as unknown as OpenAI;
  let checks = 0;
  const testTool: Tool = {
    ...verifyTool,
    async call() {
      return { content: "checked", isError: ++checks === 1 };
    },
  };
  const tools = [testTool, ...allTools.filter((t) => t.name === "function_probe")];
  const result = await run([], { client, tools }, fresh(), '/goal --check "duel" fix the pure function');
  assert.equal(result.last.type, "turn_complete");
  assert.deepEqual(offers, [false, true, false]);
  offers.length = 0;
  replies.push(verifyBatch, answer);
  const explicit = await run(
    [],
    { client, tools },
    fresh(),
    '/goal --check "duel" fix the pure function using function_probe',
  );
  assert.equal(explicit.last.type, "turn_complete");
  assert.deepEqual(offers, [true, true]);
  const previous = process.env.BH_CACHE_LAYOUT;
  try {
    process.env.BH_CACHE_LAYOUT = "stable";
    offers.length = 0;
    checks = 0;
    replies.push(verifyBatch, verifyBatch, answer);
    const direct = await run(
      [],
      { client, tools },
      fresh(),
      '/goal --check "duel" Fix the pure function. Edit only transform.js.',
    );
    assert.equal(direct.session.route?.direct, true);
    assert.deepEqual(offers, [false, true, false]);
  } finally {
    if (previous === undefined) delete process.env.BH_CACHE_LAYOUT;
    else process.env.BH_CACHE_LAYOUT = previous;
  }
});

test("Coder sends a flat pinned profile on every attempt including truncated and repair turns", async (t) => {
  const fixture = createSession("qwen3-coder", 32768, "fixture");
  const requests: Record<string, unknown>[] = [];
  const replies = [
    chunk({ tool_calls: [call("diagnostics", { command: "duel" })] }, "length"),
    verifyBatch,
    verifyBatch,
    answer,
  ];
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const part of req) raw += part;
    requests.push(JSON.parse(raw));
    const data = {
      ...replies.shift(),
      usage: { prompt_tokens: 500, completion_tokens: 70, prompt_tokens_details: { cached_tokens: 360 } },
    };
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.end("data: " + JSON.stringify(data) + "\n\ndata: [DONE]\n\n");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const old = {
    BH_BASE_URL: process.env.BH_BASE_URL,
    BH_CACHE_LAYOUT: process.env.BH_CACHE_LAYOUT,
    BH_API_KEY: process.env.BH_API_KEY,
    BH_TEMPERATURE: process.env.BH_TEMPERATURE,
  };
  t.after(() => {
    server.close();
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  process.env.BH_BASE_URL = "http://127.0.0.1:" + address.port + "/v1";
  process.env.BH_CACHE_LAYOUT = "stable";
  process.env.BH_API_KEY = "fixture";
  delete process.env.BH_TEMPERATURE;
  const client = createClient(fixture.model);
  let checks = 0;
  const tools = [
    {
      ...verifyTool,
      async call() {
        return { content: "probe", isError: ++checks === 1 };
      },
    },
    ...allTools.filter((t) => t.name === "function_probe"),
  ];
  const r = await run([], { client, tools, coderTrial: { profile: "qwen", seed: 101 } }, fixture, goalPrompt);
  assert.equal(r.last.type, "turn_complete", JSON.stringify(r.last));
  assert.equal(checks, 2);
  assert.equal(requests.length, 4);
  for (const b of requests) {
    assert.deepEqual(
      [b.temperature, b.top_p, b.top_k, b.min_p, b.repeat_penalty, b.seed, b.max_tokens],
      [0.7, 0.8, 20, 0, 1.05, 101, 8192],
    );
    assert.ok(!("extra_body" in b));
    assert.deepEqual(b.tools, requests[0].tools);
    assert.deepEqual((b.messages as unknown[])[0], (requests[0].messages as unknown[])[0]);
  }
  assert.deepEqual(
    fixture.route?.requestLog.map((e) => e.finish),
    ["length", "tool_calls", "tool_calls", "stop"],
  );
  assert.equal(new Set(fixture.route?.requestLog.map((e) => e.prefixHash)).size, 1);
  assert.equal(fixture.route?.cached, 1440);
  assert.equal(fixture.route?.requestLog[1].settings.min_p, 0);
  assert.equal(fixture.route?.requestLog[1].completion, 70);
  assert.throws(() => sampling("turing", { profile: "qwen" }), /qwen3-coder/);
  assert.throws(() => sampling("qwen3-coder", { profile: "baseline", seed: -1 }), /seed/);
});

test("repeat detection handles nested argument order, changing evidence and edits", () => {
  const history = new Repetitions();
  const inspect = (args: object, out = "same", failed = false) =>
    history.observe({ id: "a", name: "file_read", arguments: JSON.stringify(args) }, out, failed, ".");
  const first = { a: [1, 2], b: { c: 0, d: false } };
  assert.equal(inspect(first), 1);
  assert.equal(inspect({ b: { d: false, c: 0 }, a: [1, 2] }), 2);
  assert.equal(inspect({ ...first, a: [2, 1] }), 1);
  assert.equal(inspect(first, "changed"), 1);
  assert.equal(inspect(first, "same", true), 1);
  history.reset();
  assert.equal(inspect(first), 1);
});

test("a repeated failure requires a new observation before editing but allows rechecks after a real change", async () => {
  let value = "old",
    checks = 0,
    writes = 0;
  const workspace = {
    async read() {
      return value;
    },
    async publish(_file: string, _prev: string | null, next: string) {
      value = next;
      writes++;
    },
  };
  const edit = batch(call("write_file", { file_path: "x.js", content: "fixed" }));
  const read = batch(call("read_file", { file_path: "x.js" }));
  const tools = [
    fileReadTool,
    fileWriteTool,
    ...allTools.filter((t) => t.name === "git_diff"),
    {
      ...verifyTool,
      async call() {
        checks++;
        return {
          isError: value !== "fixed",
          content: value === "fixed" ? "ok" : "failed in " + checks + "ms",
        };
      },
    },
  ];
  const r = await run(
    [read, verifyBatch, verifyBatch, edit, read, edit, verifyBatch, batch(call("git_diff", {})), answer],
    { tools, workspace, approve: async () => ({ allow: true }) },
    fresh(),
    goalPrompt,
  );
  assert.equal(writes, 1);
  assert.equal(checks, 3);
  assert.equal(r.last.type, "turn_complete");
  assert.ok(r.events.some((e) => e.type === "tool_result" && e.content.includes("No edit attempted")));
  assert.equal(r.session.route?.unchangedCalls, 2);
  assert.equal(
    r.session.route?.audit.filter((t) => t.name === "file_write" && t.status === "failed").length,
    1,
  );
});

test("a complete-looking acceptance verdict requires a completed response", async () => {
  const queue = [verifyBatch, answer, verifyBatch, answer, verifyBatch, answer];
  const reasons = ["length", null, "stop"];
  const client = {
    chat: {
      completions: {
        create: async (r: { stream?: boolean }) =>
          r.stream
            ? [queue.shift()]
            : {
                choices: [
                  {
                    finish_reason: reasons.shift(),
                    message: { content: JSON.stringify({ pass: true, reason: "ok" }) },
                  },
                ],
              },
      },
    },
  } as unknown as OpenAI;
  const result = await run([], { client, tools: [verifyTool] }, fresh(), "/goal play a match");
  assert.equal(result.last.type, "turn_complete", JSON.stringify(result.last));
  assert.deepEqual(
    result.session.route?.requestLog.filter((r) => r.role === "assessment").map((r) => r.finish),
    ["length", "unknown", "stop"],
  );
});
