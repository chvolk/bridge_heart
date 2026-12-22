import test from "node:test";
import assert from "node:assert/strict";
import { classify } from "../src/agent/routing.js";
import { agentLoop, createSession } from "../src/agent/loop.js";
test("routing respects explicit choices and keeps small requests cheap", () => {
  for (const [text, kind, team] of [
    ["refactor callers", "refactor", true],
    ["build an app", "application", true],
    ["change printer", "operations", false],
    ["debug crash", "diagnosis", false],
    ["research libraries", "research", false],
    ["fix typo", "fix", false],
  ] as const) {
    const r = classify(text, true);
    assert.equal(r.kind, kind);
    assert.equal(r.team, team);
    assert.equal(classify(text, true, !team).team, !team);
  }
  assert.equal(classify("what is this?", false).kind, "answer");
});
test("cancel before initialization checkpoints safely", async () => {
  const s = createSession("stub", 8192, "test");
  let saved = false;
  for await (const _event of agentLoop("/goal fix typo", s, {
    adaptive: true,
    tools: [],
    signal: AbortSignal.abort(),
  })) {
  }
  for await (const _event of agentLoop("/goal cancel", s, {
    checkpoint: async () => {
      saved = true;
    },
  })) {
  }
  assert.equal(saved, true);
  assert.equal(s.goal?.status, "cancelled");
});
import { mkdtemp, writeFile, readFile, symlink, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { disk, fileWriteTool } from "../src/tools/files.js";
import { git, gitRecord, gitInspect } from "../src/tools/git.js";
import { repositoryMap, globTool, grepTool } from "../src/tools/repository.js";
import { fileReadTool } from "../src/tools/fileRead.js";
async function sandbox(t: import("node:test").TestContext) {
  const base = await mkdtemp(path.join(tmpdir(), "bridge-fixture-"));
  t.after(() => rm(base, { recursive: true, force: true }));
  const session = createSession("test", 8192, "tester");
  session.root = session.cwd = base;
  return { session, workspace: disk };
}
test("scoped map locates callers, ignores secrets and detects stale files", async (t) => {
  const ctx = await sandbox(t),
    root = ctx.session.root;
  const put = (n: string, v: string) => writeFile(path.join(root, n), v);
  await put("widget.ts", "export function widget() {}");
  await put("app.ts", "import {widget} from './widget'; widget()");
  await put("unit.test.ts", "widget()");
  await put(".env", "widget secret");
  await put(".gitignore", "skip.ts");
  await put("skip.ts", "widget()");
  const data = async () => JSON.parse((await repositoryMap.call({ symbol: "widget" }, ctx)).content);
  assert.equal((await data()).matchingFiles, 3);
  await put("widget.ts", "export function renamed() {}");
  assert.equal((await data()).matchingFiles, 2);
  assert.match((await grepTool.call({ pattern: "widget", include: "*.ts" }, ctx)).content, /2 returned/);
  const list = (await globTool.call({ pattern: "**/*" }, ctx)).content;
  assert.doesNotMatch(list, /skip.ts|\.env/);
  assert.ok((await fileReadTool.call({ file_path: "../outside" }, ctx)).isError);
  const other = await sandbox(t);
  const plan = await fileWriteTool.prepare!({ file_path: "linked/new", content: "x" }, ctx);
  await symlink(other.session.root, path.join(root, "linked"), "junction");
  await assert.rejects(plan.execute(), /linked/);
  await assert.rejects(readFile(path.join(other.session.root, "new")));
});
test("Git path-only commit preserves unrelated staged rename and unstaged work", async (t) => {
  const ctx = await sandbox(t);
  const run = (...args: string[]) => git(ctx, ...args);
  const put = (n: string, v: string) => writeFile(path.join(ctx.session.root, n), v);
  await run("init", "-q");
  await run("config", "user.name", "Fixture");
  await run("config", "user.email", "fixture@example.invalid");
  await run("config", "commit.gpgsign", "false");
  await put("old", "a");
  await put("other", "b");
  await run("add", ".");
  await run("commit", "-m", "init");
  await run("mv", "old", "new");
  await put("other", "c");
  await put("test doc.md", "d");
  const staged = await run("diff", "--cached");
  const dirty = await run("diff");
  const step = async (action: string) =>
    gitRecord.prepare!({ action, paths: ["test doc.md"], message: "doc" }, ctx);
  const stale = await step("stage");
  await put("test doc.md", "changed");
  await assert.rejects(stale.execute(), /changed/);
  await (await step("stage")).execute();
  await (await step("commit")).execute();
  assert.equal(await run("diff", "--cached"), staged);
  assert.equal(await run("diff"), dirty);
});

import { createServer } from "node:http";
import { healthTool, permitted, endpoint } from "../src/tools/network.js";
test("network policy blocks private, mapped, metadata and cross-origin redirects", async (t) => {
  const server = createServer((req, res) => {
    if (req.url === "/jump") res.writeHead(302, { Location: "http://127.0.0.1:1/unreachable" });
    else if (req.url === "/fail") res.statusCode = 503;
    res.end("ok");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  const origin = "http://127.0.0.1:" + addr.port;
  for (const ip of ["127.0.0.1", "::1", "::ffff:127.0.0.1", "10.0.0.4", "169.254.169.254"])
    assert.equal(permitted(new URL("https://example.org"), ip, ""), false);
  const ctx = await sandbox(t);
  const old = process.env.BH_NETWORK_ORIGINS;
  try {
    process.env.BH_NETWORK_ORIGINS = "";
    assert.equal((await healthTool.call({ url: origin }, ctx)).isError, true);
    process.env.BH_NETWORK_ORIGINS = origin;
    const result = await healthTool.call({ url: origin }, ctx);
    assert.equal(result.isError, false, result.content);
    assert.match((await healthTool.call({ url: origin + "/fail" }, ctx)).content, /503/);
    assert.equal((await healthTool.call({ url: origin + "/jump" }, ctx)).isError, true);
    const e = await endpoint(new URL(origin), AbortSignal.timeout(2000));
    try {
      assert.throws(() => e.request("https://example.org"), /changed/);
    } finally {
      await e.close();
    }
  } finally {
    if (old === undefined) delete process.env.BH_NETWORK_ORIGINS;
    else process.env.BH_NETWORK_ORIGINS = old;
  }
});

import { browserProbe } from "../src/tools/browserProbe.js";
import { providerTools } from "../src/tools/providers.js";
import { createRequire } from "node:module";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
test("Playwright MCP inspects and replays a virtual static app at mobile size", async () => {
  const data = new Map([
    [
      "index.html",
      '<button id="add">Create</button><span id="width"></span><span id="count">2</span><script src="app.js"></script>',
    ],
    [
      "app.js",
      'document.querySelector("#width").textContent=innerWidth;document.querySelector("button").onclick=e=>{e.target.textContent="Created"; document.querySelector("#count").textContent=Number(document.querySelector("#count").textContent)+2}',
    ],
  ]);
  const result = await browserProbe.call(
    {
      files: [...data.keys()],
      clicks: ["Create", "#add"],
      width: 390,
      watch: ["#add", "#width", "#count", "#missing"],
    },
    {
      session: createSession("test", 8192, "fixture"),
      workspace: {
        async read(f) {
          return data.get(path.basename(f)) ?? null;
        },
        async publish() {
          throw Error();
        },
      },
    },
  );
  assert.match(result.content, /Created/);
  assert.equal(JSON.parse(result.content).completed, 2);
  assert.deepEqual(JSON.parse(result.content).changes, [
    { click: "Create", deltas: [null, 0, 2, null] },
    { click: "#add", deltas: [null, 0, 2, null] },
  ]);
  assert.deepEqual(JSON.parse(result.content).timeline, [
    ["Create", "390", "2", null],
    ["Created", "390", "4", null],
    ["Created", "390", "6", null],
  ]);
});
test("configured stdio MCP limits discovery and validates arguments before invocation", async (t) => {
  const ctx = await sandbox(t);
  const dir = path.dirname(
    createRequire(import.meta.url).resolve("@modelcontextprotocol/server-everything/package.json"),
  );
  const group = providerTools({
    example: {
      transport: "stdio",
      cwd: dir,
      command: process.execPath,
      args: [path.join(dir, "dist/index.js"), "stdio"],
      env: [],
      allow: ["get-sum"],
    },
  });
  t.after(() => group.close());
  const [search, call] = group.tools;
  assert.equal(call.needsApproval, true);
  const catalog = await search.call({}, ctx);
  assert.match(catalog.content, /get-sum/);
  assert.doesNotMatch(catalog.content, /get-env/);
  await assert.rejects(call.prepare!({ name: "get-env", arguments: {} }, ctx), /unavailable/);
  await assert.rejects(call.prepare!({ name: "get-sum", arguments: { a: 1 } }, ctx), /required/);
  const ready = await call.prepare!({ name: "get-sum", arguments: { a: 4, b: 7 } }, ctx);
  assert.match((await ready.execute()).content, /11/);
});
test("Streamable HTTP MCP calls an authenticated loopback fixture", async (t) => {
  const ctx = await sandbox(t);
  let description = "original";
  const server = createServer(async (req, res) => {
    if (req.headers.authorization !== "Bearer test") {
      res.writeHead(401);
      res.end();
      return;
    }
    if (req.method !== "POST") {
      res.writeHead(405);
      res.end();
      return;
    }
    const mcp = new McpServer({ name: "fixture", version: "1" });
    mcp.registerTool("ping", { description, inputSchema: {} }, async () => ({
      content: [{ type: "text", text: "pong" }],
    }));
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on("close", () => void mcp.close());
    await mcp.connect(transport);
    await transport.handleRequest(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  process.env.BRIDGE_FIXTURE_TOKEN = "test";
  const group = providerTools({
    fixture: {
      transport: "http",
      url: "http://127.0.0.1:" + addr.port + "/mcp",
      allow: ["ping"],
      tokenEnv: "BRIDGE_FIXTURE_TOKEN",
    },
  });
  try {
    const ready = await group.tools[1].prepare!({ name: "ping", arguments: {} }, ctx);
    assert.doesNotMatch(ready.preview!, /Bearer test/);
    assert.equal((await ready.execute()).content, "pong");
    const stale = await group.tools[1].prepare!({ name: "ping", arguments: {} }, ctx);
    description = "different";
    await assert.rejects(stale.execute(), /changed since approval/);
  } finally {
    await group.close();
    delete process.env.BRIDGE_FIXTURE_TOKEN;
  }
});

import { projectMemory } from "../src/agent/memory.js";
test("user notes revalidate on fresh starts, dependency and branch changes", async (t) => {
  const a = await sandbox(t),
    b = await sandbox(t),
    storage = (await sandbox(t)).session.root;
  await git(a, "init", "-b", "main");
  const notes = (ctx = a, now = 0) => projectMemory(ctx.session.root, storage, now);
  await (await notes()).remember("check", "npm test");
  assert.match(await (await notes()).prompt(), /npm test/);
  assert.equal(await (await notes(b)).prompt(), "");
  assert.equal(await (await notes(a, 31 * 86400000)).prompt(), "");
  await git(a, "symbolic-ref", "HEAD", "refs/heads/fix");
  assert.equal(await (await notes()).prompt(), "");
  await (await notes()).remember("check", "npm run check");
  assert.match(await (await notes()).prompt(), /npm run check/);
  await writeFile(path.join(a.session.root, "package.json"), "{}");
  assert.equal(await (await notes()).prompt(), "");
  await assert.rejects((await notes()).remember("auth", "password=abc"));
  await assert.rejects((await notes()).remember("../etc", "no"));
  await (await notes()).forget("check");
  assert.deepEqual(await (await notes()).list(), []);
});

import { batchEditTool, fileEditTool } from "../src/tools/files.js";
test("batch edit preflights all targets and reports precisely what survived a partial update", async (t) => {
  const ctx = await sandbox(t);
  const paths = ["a.ts", "b.ts"].map((x) => path.join(ctx.session.root, x));
  const before = "old\r\nunchanged\n";
  for (const file_path of paths) {
    await writeFile(file_path, before);
    await fileReadTool.call({ file_path }, ctx);
  }
  const args = { paths, old_string: "old", new_string: "next" };
  const plan = await batchEditTool.prepare!(args, ctx);
  await writeFile(paths[1], "external");
  await assert.rejects(plan.execute(), /changed/);
  assert.equal(await readFile(paths[0], "utf8"), before);
  await writeFile(paths[1], before);
  const plan2 = await batchEditTool.prepare!(args, {
    ...ctx,
    workspace: {
      ...disk,
      async publish(f, b, a) {
        if (f === paths[1]) throw Error("read only");
        await disk.publish(f, b, a);
      },
    },
  });
  const result = await plan2.execute();
  assert.equal(result.pause, true);
  assert.deepEqual(result.edited, [paths[0]]);
  assert.equal(await readFile(paths[0], "utf8"), "next\r\nunchanged\n");
  assert.equal(await readFile(paths[1], "utf8"), before);
  await writeFile(paths[0], "aaa");
  await fileReadTool.call({ file_path: paths[0] }, ctx);
  await assert.rejects(
    fileEditTool.prepare!({ file_path: paths[0], old_string: "aa", new_string: "b" }, ctx),
    /Ambiguous/,
  );
});

import { sqliteInspect } from "../src/tools/sqlite.js";
test("SQLite samples a copy without credentials, mutations or untrusted queries", async (t) => {
  const { DatabaseSync } = await import("node:sqlite");
  const ctx = await sandbox(t),
    file_path = path.join(ctx.session.root, "example.db");
  const db = new DatabaseSync(file_path);
  db.exec(
    "CREATE TABLE notes (id INTEGER, label TEXT, token TEXT); INSERT INTO notes VALUES (1,'hello','restricted'),(2,'world','restricted')",
  );
  db.close();
  const before = await readFile(file_path);
  const query = (table: string) => sqliteInspect.prepare!({ file_path, table, limit: 1 }, ctx);
  const result = await (await query("notes")).execute();
  assert.match(result.content, /hello/);
  assert.doesNotMatch(result.content, /world|restricted/);
  await assert.rejects((await query("notes; DROP TABLE notes")).execute(), /Unknown/);
  assert.deepEqual(await readFile(file_path), before);
  const plan = await query("notes");
  await writeFile(file_path + "-wal", "active");
  await assert.rejects(plan.execute(), /checkpoint/);
});

import { narrow } from "../src/tools/providers.js";
import { networkInfo } from "../src/tools/network.js";
test("project MCP policy can only narrow trusted user servers", () => {
  const config = {
    test: { transport: "http" as const, url: "https://example.invalid/", allow: ["one", "two"] },
  };
  assert.deepEqual(narrow(config, { test: ["two"] }).test.allow, ["two"]);
  assert.equal(Object.keys(narrow(config, {})).length, 0);
  assert.throws(() => narrow(config, { other: ["one"] }));
  assert.throws(() => narrow(config, { test: ["three"] }));
  assert.throws(() => narrow(config, { test: { command: "anything" } }));
});
test("DNS, timeout, listener and TLS failure are distinguished on a local fixture", async (t) => {
  const ctx = await sandbox(t);
  const http = createServer((req, res) => {
    if (req.url !== "/slow") res.end("ok");
  });
  await new Promise<void>((resolve) => http.listen(0, "127.0.0.1", resolve));
  const addr = http.address();
  assert.ok(addr && typeof addr === "object");
  const url = "http://127.0.0.1:" + addr.port;
  const https = url.replace("http:", "https:");
  const previous = process.env.BH_NETWORK_ORIGINS;
  t.after(() => {
    http.close();
    if (previous === undefined) delete process.env.BH_NETWORK_ORIGINS;
    else process.env.BH_NETWORK_ORIGINS = previous;
  });
  process.env.BH_NETWORK_ORIGINS = url + "," + https;
  assert.match((await networkInfo.call({ action: "dns", url }, ctx)).content, /127\.0\.0\.1/);
  await assert.rejects(
    networkInfo.call({ action: "certificate", url: https }, ctx),
    /SSL|wrong version|TLS|packet/i,
  );
  assert.match((await healthTool.call({ url: https }, ctx)).content, /TLS failed/);
  assert.match(
    (await healthTool.call({ url: url + "/slow" }, { ...ctx, signal: AbortSignal.timeout(100) })).content,
    /timeout/,
  );
  await assert.rejects(endpoint(new URL(url + "/?api_key=sensitive"), AbortSignal.timeout(500)), /Sensitive/);
  await new Promise<void>((resolve) => http.close(() => resolve()));
  assert.match((await healthTool.call({ url }, ctx)).content, /connection failed/);
});

import { redactedArgs, redact } from "../src/tools/redact.js";
import { gitBranch, scopedDiff } from "../src/tools/git.js";
test("redaction preserves tool JSON and strips external credentials and query values", () => {
  const raw = JSON.stringify({
    url: "https://user:password@example.invalid/a?code=private",
    arguments: { api_key: "value", headers: { authorization: "Bearer abc" } },
  });
  const saved = redactedArgs(raw);
  assert.doesNotThrow(() => JSON.parse(saved));
  assert.doesNotMatch(saved, /user:|private|value|abc/);
  assert.doesNotMatch(
    redact("Authorization: Bearer abc\nSet-Cookie: xyz\nmessage custom", ["custom"]),
    /abc|xyz|custom/,
  );
});
test("branch creation, refused hooks and rejected local push preserve unrelated work", async (t) => {
  const ctx = await sandbox(t),
    bare = await sandbox(t);
  const run = (...args: string[]) => git(ctx, ...args);
  const put = (f: string, v: string) => writeFile(path.join(ctx.session.root, f), v, { mode: 0o755 });
  await run("init", "-b", "main");
  await git(bare, "init", "--bare");
  await run("config", "user.name", "Fixture");
  await run("config", "user.email", "test@example.invalid");
  await run("config", "commit.gpgsign", "false");
  await put("doc.md", "first");
  await put(".env", "restricted");
  await run("add", "--", "doc.md", ".env");
  await run("commit", "-m", "init");
  await put(".env", "changed-sensitive");
  await put("doc.md", "second");
  assert.doesNotMatch(await scopedDiff(ctx, false), /changed-sensitive/);
  const head = await run("rev-parse", "HEAD");
  const branch = await gitBranch.prepare!({ name: "fix/sample" }, ctx);
  await branch.execute();
  assert.equal(await run("rev-parse", "fix/sample"), head);
  assert.equal(await run("rev-parse", "--abbrev-ref", "HEAD"), "main\n");
  await put(".git/hooks/pre-commit", "#!/bin/sh\necho refused >&2\nexit 1\n");
  await run("config", "core.hooksPath", ".git/hooks");
  const commit = await gitRecord.prepare!({ action: "commit", paths: ["doc.md"], message: "fixture" }, ctx);
  await assert.rejects(commit.execute(), /outcome unknown/);
  assert.equal(await run("rev-parse", "HEAD"), head);
  await git(bare, "config", "receive.denyCurrentBranch", "refuse");
  await git(bare, "config", "receive.hideRefs", "refs/heads/main");
  await assert.rejects(run("push", bare.session.root, "main"), /rejected|deny updating/);
  assert.equal(await readFile(path.join(ctx.session.root, "doc.md"), "utf8"), "second");
});

import { shellTool } from "../src/tools/shell.js";
import { project } from "./bench/trial.js";
import { cases } from "./bench/cases.js";
import { ToolRegistry } from "../src/tools/registry.js";
import { dispatch } from "../src/agent/dispatch.js";
test("virtual workspaces fail closed and tool audit excludes arguments", async () => {
  const { workspace, root } = project(cases[0]);
  const session = createSession("offline", 8192, "test");
  session.route = classify("test", false);
  session.cwd = session.root = root;
  const ctx = { session, workspace };
  await assert.rejects(shellTool.call({ command: "echo never" }, ctx), /disabled/);
  await assert.rejects(healthTool.call({ url: "https://example.invalid" }, ctx), /disabled/);
  const group = providerTools({ x: { transport: "http", url: "https://example.invalid", allow: ["ping"] } });
  await assert.rejects(group.tools[0].call({}, ctx), /disabled/);
  const approvals: unknown[] = [];
  for (const command of ["echo hidden", "ls"]) {
    const calls = dispatch(
      { name: "shell", id: "item", arguments: JSON.stringify({ command }) },
      new ToolRegistry([shellTool]),
      session,
      {
        workspace,
        approve: async (req) => {
          approvals.push(req.args.command);
          return { allow: false };
        },
      },
    );
    for await (const _event of calls) {
    }
  }
  assert.deepEqual(approvals, ["ls"]);
  assert.deepEqual(session.route.audit.map((a) => a.status), ["failed", "denied"]);
  assert.doesNotMatch(JSON.stringify(session.route.audit), /hidden/);
});
test("Playwright catches a runtime fault then verifies a fix at desktop and mobile widths", async () => {
  const { workspace, root, files } = project(cases.find((c) => c.id === "counter")!);
  const session = createSession("offline", 8192, "test");
  session.root = session.cwd = root;
  const check = (width: number) =>
    browserProbe.call({ files: [...files.keys()], clicks: ["#plus"], width }, { workspace, session });
  files.set("counter.js", "document.getElementById('plus').onclick=()=>{throw Error('bad-count')}");
  assert.match((await check(1280)).content, /bad-count/);
  files.set(
    "counter.js",
    "document.getElementById('plus').onclick=()=>document.getElementById('qty').textContent='counted'",
  );
  for (const width of [390, 1280]) {
    const result = JSON.parse((await check(width)).content);
    assert.match(result.tree, /counted/);
    assert.deepEqual(result.errors, []);
  }
});

test("DNS pinning keeps the named HTTP Host header and refuses out-of-scope requests", async (t) => {
  const { lookup } = await import("node:dns/promises");
  const { address } = await lookup("localhost", { verbatim: true });
  if (address !== "::1" && address !== "127.0.0.1") return t.skip("localhost is not loopback");
  let hits = 0;
  const server = createServer((req, res) => {
    hits++;
    res.end(req.headers.host);
  });
  await new Promise<void>((resolve) => server.listen(0, address, resolve));
  t.after(() => server.close());
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  const url = new URL("http://localhost:" + addr.port);
  await assert.rejects(endpoint(url, AbortSignal.timeout(3000), ""), /outside/);
  assert.equal(hits, 0);
  const service = await endpoint(url, AbortSignal.timeout(3000), url.origin);
  try {
    assert.equal(await (await service.request(url, { signal: AbortSignal.timeout(3000) })).text(), url.host);
    assert.equal(hits, 1);
  } finally {
    await service.close();
  }
});

import type OpenAI from "openai";
import { parseGoal, goalInstructions } from "../src/agent/goal.js";
test("the lead sees only the pinned command and the dispatcher runs prerequisites in order", async () => {
  const session = createSession("test", 16384, "fixture");
  const used: string[] = [];
  let calls = 0;
  const client = {
    chat: {
      completions: {
        create: async (req: {
          tools: { function: { parameters: { properties: { command: { enum: string[] } } } } }[];
        }) => {
          assert.deepEqual(req.tools[0].function.parameters.properties.command.enum, ["final"]);
          const delta = calls++
            ? { content: "done" }
            : {
                tool_calls: [
                  { id: "c", index: 0, function: { name: "diagnostics", arguments: '{"command":"final"}' } },
                ],
              };
          return [{ choices: [{ delta, finish_reason: calls === 1 ? "tool_calls" : "stop" }] }];
        },
      },
    },
  } as unknown as OpenAI;
  for await (const e of agentLoop('/goal --step "internal" "first" --check "final" verify', session, {
    client,
    tools: [
      {
        name: "diagnostics",
        description: "fixture",
        effect: "verify",
        parameters: {
          type: "object",
          properties: { command: { type: "string", enum: ["internal", "final"] } },
          required: ["command"],
        },
        async call(a) {
          used.push(String(a.command));
          return { content: "passed" };
        },
      },
    ],
  })) {
    if (e.type === "error") assert.fail(e.message);
  }
  assert.deepEqual(used, ["internal", "final"]);
  assert.equal(session.goal?.status, "complete");
});
test("HTML goals extract requested container IDs, excluding color declarations", () => {
  const session = createSession("test", 16384, "fixture");
  session.goal = parseGoal("Create HTML #palette buttons and #apply button with background: #abcdef");
  const prompt = goalInstructions(session);
  assert.match(prompt, /<div id="palette"><button>/);
  assert.doesNotMatch(prompt, /id="abcdef"|<div id="apply">/);
});
test("batch replacements cannot bypass the registry's input limits", () => {
  const registry = new ToolRegistry([batchEditTool]);
  const args = { paths: ["one", "two"], old_string: "old", new_string: "new" };
  assert.deepEqual(
    registry.batchTargets("batch_edit", JSON.stringify(args), process.cwd()),
    args.paths.map((x) => path.resolve(x)),
  );
  assert.throws(() => registry.resolve("batch_edit", JSON.stringify({ ...args, paths: ["one", "one"] })));
});

test("read-only Git conflict inspection preserves index stages and hides restricted paths", async (t) => {
  const ctx = await sandbox(t);
  const run = (...args: string[]) => git(ctx, ...args);
  await run("init", "-q", "-b", "main");
  await run("config", "user.name", "Fixture");
  await run("config", "user.email", "fixture@example.invalid");
  await run("config", "commit.gpgsign", "false");
  const name = "mod \u03bb.ini";
  async function revision(value: string) {
    for (const file of [name, ".env"]) await writeFile(path.join(ctx.session.root, file), value + "\n");
    await run("add", "-f", "--", name, ".env");
    await run("commit", "-m", value);
  }
  await revision("base");
  await run("checkout", "-b", "other");
  await revision("theirs");
  await run("checkout", "main");
  await revision("ours");
  await assert.rejects(run("merge", "other"));
  const before = await run("ls-files", "-u", "-z");
  const result = JSON.parse((await gitInspect.call({ action: "conflicts" }, ctx)).content);
  assert.equal(result.count, 1);
  assert.equal(result.restrictedPathsOmitted, true);
  assert.equal(result.conflicts[0].path, name);
  for (const [label, rev] of [
    ["base", "HEAD^"],
    ["ours", "HEAD"],
    ["theirs", "other"],
  ]) {
    const id = (await run("rev-parse", rev + ":" + name)).trim();
    assert.equal(result.conflicts[0].stages[label], "100644 " + id);
  }
  await writeFile(path.join(ctx.session.root, "note.txt"), "extra");
  await assert.rejects(gitRecord.prepare!({ action: "stage", paths: ["note.txt"] }, ctx), /Unresolved/);
  assert.equal(await run("ls-files", "-u", "-z"), before);
});
