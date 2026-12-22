import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { Documentation, matchDocs } from "../src/agent/compatibility.js";
import { parseGoal } from "../src/agent/goal.js";
import { projectSkills, selectSkills, skillGuidance, skills } from "../src/agent/skills.js";
import { createSession } from "../src/agent/loop.js";
import { project } from "./bench/trial.js";
import { journeys } from "./lab/capstone.js";
import { repositoryMap, editedImportHints } from "../src/tools/repository.js";
import { publicSurface } from "../src/tools/moduleLinks.js";
import { version } from "../src/tools/files.js";
import { projectFile, resolveProjects } from "../src/tools/project.js";
import { browserProbe } from "../src/tools/browserProbe.js";
import { extract } from "../src/tools/extract.js";
import { frameworkProbe, snapshot } from "../src/tools/framework.js";
import { ToolRegistry } from "../src/tools/registry.js";
import { inBrowser } from "../src/tools/browser.js";
import { functionProbe } from "../src/tools/functionProbe.js";
import { diagnosticDifference, difference } from "../src/tools/difference.js";
import { milestoneDetail, repairFocus } from "../src/agent/recovery.js";
import {
  constructionFocus,
  controlChecklist,
  stageMessages,
  ViewSnapshot,
} from "../src/agent/construction.js";
import { reviewClauses, reviewExpressions, Specification } from "../src/agent/specification.js";
import { classify } from "../src/agent/routing.js";

test("nested diagnostic failures retain the inner exception within the milestone budget", () => {
  const inner = "ReferenceError: window is not defined";
  const trace =
    "RuntimeError: worker failed\n" + "outer\n".repeat(80) + inner + "\n" + "    at request\n".repeat(60);
  const detail = milestoneDetail(trace, true);
  assert.ok(detail.startsWith(inner));
  assert.ok(detail.length <= 600);
  assert.ok(!milestoneDetail(trace, false).includes(inner));
  assert.ok(milestoneDetail("Action denied. " + trace, true).startsWith("Action denied"));
  assert.equal(milestoneDetail(inner, true), inner);
});

test("review separates import permissions, stored fields and aggregation measures", () => {
  const input = "Input objects with sku, created (UTC), price, ignore extra keys.";
  const chart = "Plot the count of items per region.";
  const facts = reviewClauses(
    ["Storage includes sku, created, region, price, revision.", input, chart].join("\n"),
  );
  assert.deepEqual(
    facts.map((f) => f.clause),
    [input, chart],
  );
  assert.match(facts[0].interpretation, /sku, created, price/);
  assert.doesNotMatch(facts[0].interpretation, /region|revision/);
  assert.match(facts[1].interpretation, /row count/);
  const boundaries = reviewClauses(
    "Serializes exactly sku,created,price,revision. " + input + " Read pages until fewer than five.",
  );
  assert.match(boundaries[0].interpretation, /excluded from this input: revision/);
  assert.match(boundaries[1].interpretation, /length < 5/);
  assert.doesNotMatch(
    reviewClauses("Unrelated exactly sku,revision. " + input)[0].interpretation,
    /revision/,
  );
  assert.deepEqual(
    reviewClauses("Count of records with unique ids. Sum prices. Input with name, size, and other fields."),
    [],
  );
});

test("review can compare real write keys and accumulator expressions to the brief", () => {
  const evidence = reviewExpressions({
    "jobs.py": 'manager.update_or_create(\n id=task.id,\n defaults={"owner": assignee}\n)',
    "Activity.jsx": "const next = (group[week] || 0) + 1;\n",
    "notes.md": "total += 100",
  });
  assert.match(evidence[0].expression, /"owner": assignee/);
  assert.ok(evidence.some((item) => item.file === "Activity.jsx" && item.expression.includes("+ 1")));
  assert.ok(evidence.every((item) => item.file !== "notes.md"));
});

test("UI bindings come from exact-label requirements without adding default controls", () => {
  assert.equal(controlChecklist("Show Messages during refresh."), "");
  const bindings = controlChecklist(
    "Use exact visible labels. Field labelled Month, buttons Search (start) and Next page (advance). Link Report uses selection. Show Busy during request, No entries for empty, Reload button on failure.",
  );
  for (const label of ["Month", "Search", "Next page", "Report", "Busy", "No entries", "Reload"])
    assert.ok(bindings.includes(JSON.stringify(label)));
  assert.match(bindings, /anchor with real href/);
  assert.doesNotMatch(bindings, /Save|Search \(start\)/);
});

test("a component handoff keeps human constraints and leaves the original transcript intact", () => {
  const { session } = setup({});
  session.messages = [
    { role: "user", content: "Preserve imports" },
    {
      role: "assistant",
      content: null,
      tool_calls: [{ id: "old", type: "function", function: { name: "git_diff", arguments: "{}" } }],
    },
    { role: "tool", tool_call_id: "old", content: "old patch" },
    { role: "user", content: "Use existing styles" },
  ];
  assert.deepEqual(
    stageMessages(session.messages).map((m) => m.content),
    ["Preserve imports", "Use existing styles"],
  );
  assert.equal(session.messages.length, 4);
});

test("a browser failure refocuses the view and leaves ambiguous boundaries for inspection", () => {
  const { session } = setup({});
  session.route = classify("Build a web app", true);
  const g = (session.goal = parseGoal('--step "api" "lib/feed.js fetch" --check "test" Build a web app'));
  session.changed = ["lib/feed.js", "views/Feed.jsx"].map((file) => path.join(session.root, file));
  const spec = new Specification();
  assert.equal(constructionFocus(session, spec)?.target, "lib/feed.js");
  g.steps[0].state = "passed";
  g.feedback = "Browser step submit failed: locator.click timed out, disabled";
  assert.equal(constructionFocus(session, spec)?.view, "views/Feed.jsx");
  const snapshot = new ViewSnapshot();
  const client = session.changed[0];
  session.versions[client] = version("first");
  snapshot.observe(client, "first", ["await fetchFeed() → array"]);
  const imports = () => snapshot.imports(session, "views/Feed.jsx");
  assert.match(imports(), /\.\.\/lib\/feed.js/);
  assert.match(imports(), /fetchFeed/);
  session.versions[client] = version("second");
  assert.equal(imports(), "");
  const file = session.changed[1];
  const source = '<a href="#">Reports</a>';
  session.versions[file] = version(source);
  snapshot.observe(file, source);
  const stage = () => constructionFocus(session, spec, undefined, snapshot);
  assert.equal(stage()?.hasSnapshot, true);
  assert.match(stage()!.text, /placeholder href/);
  assert.ok(stage()?.text.includes(source));
  session.versions[file] = version("another edit");
  assert.equal(stage()?.hasSnapshot, false);
  assert.ok(!stage()?.text.includes(source));
  session.versions[file] = version(source);
  g.pendingRetest = true;
  assert.equal(stage()?.hasSnapshot, false);
  g.pendingRetest = false;
  assert.match(repairFocus(g.feedback), /draft must not start/);
  g.feedback = "reset via keyboard expected earlier rows";
  assert.equal(stage()?.view, "views/Feed.jsx");
  assert.match(repairFocus(g.feedback), /clear results/);
  assert.match(repairFocus("Browser step save settings and reload list"), /awaits the imported mutation/);
  assert.match(
    repairFocus("Browser step download filtered file\nTimeout: page.waitForResponse"),
    /visible anchor/,
  );
  assert.match(
    repairFocus("strict mode violation: getByText('No transactions') resolved to 2 elements"),
    /duplicate matching elements/,
  );
  session.changed.push(path.join(session.root, "views/Menu.jsx"));
  assert.equal(stage()?.hasSnapshot, false);
  assert.equal(constructionFocus(session, spec)?.view, undefined);
  g.steps[0].state = "failed";
  assert.equal(constructionFocus(session, spec)?.target, "lib/feed.js");
  assert.match(repairFocus("ReferenceError: window is not defined"), /relative path/);
});

test("unexpected denials are traced before downstream query symptoms", () => {
  const clue = repairFocus("GET expected 200 observed 403; Too many queries");
  assert.match(clue, /Trace the authorization decision/);
  assert.match(clue, /Preserve permission checks/);
  assert.doesNotMatch(repairFocus("GET expected 403 observed 200"), /expected success was denied/);
});

test("interface hints separate public results from transport objects and omit private values", async () => {
  const hints = await publicSurface(
    "adapter.ts",
    `
    export async function read(cursor = 'private') {
      const rows = [];
      const unpack = () => { return { items: [] }; };
      rows.push(...unpack().items);
      return rows;
    }
    export function page(rows) {return {total: rows.length, rows};}
    export function mixed(flag) { if (flag) return []; return {rows: []}; }
    function secret() { return "private"; }
  `,
  );
  assert.deepEqual(hints, ["await read(cursor) → array", "page(rows) → object {total, rows}", "mixed(flag)"]);
  assert.deepEqual(await publicSurface("x.js", "x".repeat(96001)), []);
});

function setup(initial: Record<string, string>) {
  const { root, workspace, files } = project({ ...journeys[0], initial });
  const session = createSession("mock", 32768, "");
  session.root = session.cwd = root;
  session.goal = parseGoal("inspect invoice_total");
  return { session, workspace, files };
}

test("skills load on task boundaries with explicit control and bounded guidance", () => {
  assert.equal(new Set(skills.map((s) => s.id)).size, 9);
  assert.deepEqual(projectSkills("CSS-only fix on the Stripe checkout", ["stripe"]), ["frontend"]);
  assert.deepEqual(
    selectSkills("billing", parseGoal('--skills none --check "test" revise billing').skills),
    [],
  );
  assert.deepEqual(
    parseGoal('--skills next,rest --step "a" "click -> API -> result" --check "b" build form').skills,
    ["next", "rest"],
  );
  assert.throws(() => parseGoal("--skills magic fix"));
  assert.deepEqual(projectSkills("protected dashboard", ["@clerk/nextjs", "next", "stripe"]), [
    "charts",
    "clerk",
    "next",
  ]);
  assert.deepEqual(projectSkills("fix API request permission", ["django", "stripe"]), ["django"]);
  assert.ok(skillGuidance(skills.map((s) => s.id)).length < 2500);
});

test("documentation joins only exact public compatible pairs and refuses contradictory pins", () => {
  const method = { method: "encode", citation: "api/v1" };
  assert.equal(matchDocs("1.0.0-beta.3", [{ major: 1, ...method }]).length, 0);
  assert.equal(matchDocs("1.0.0-beta.3", [{ version: "1.0.0-beta.3", ...method }]).length, 1);
  assert.equal(matchDocs("1.2.0", [{ range: "^1.3", ...method }]).length, 0);
  const docs = new Documentation();
  const read = (value: unknown) => docs.observe(JSON.stringify(value));
  assert.equal(
    read([
      { major: 2, method: "old", citation: "2" },
      { major: 1, ...method },
    ]),
    "",
  );
  const matched = read({ package: "kit", version: "1.3.0" });
  assert.match(matched, /encode.*api\/v1/);
  assert.doesNotMatch(matched, /old/);
  assert.match(read({ package: "kit", version: "2.0.0" }), /unresolved/);
  const ambiguous = new Documentation();
  ambiguous.observe(
    JSON.stringify([
      { major: 1, ...method },
      { major: 1, ...method, citation: "other" },
    ]),
  );
  assert.match(ambiguous.observe('{"package":"kit","version":"1.0.0"}'), /unresolved/);
});

test("workspace pins respect nested installs, conflicts, Python constraints and lockfile provenance", () => {
  const manifest = projectFile("package.json", '{"workspaces":["apps/*"]}');
  const app = projectFile("apps/www/package.json", '{"dependencies":{"next":"^15.0.0","react":"^19.0.0"}}');
  const lock = projectFile(
    "package-lock.json",
    '{"packages":{"node_modules/next":{"version":"14.0.0"},"apps/www/node_modules/next":{"version":"15.5.31"},"node_modules/react":{"version":"18.2.0"}}}',
  );
  resolveProjects([manifest, app, lock]);
  assert.equal(app.deps[0].resolved, "15.5.31");
  assert.equal(app.deps[1].conflict, true);
  assert.equal(app.deps[1].resolved, undefined);
  assert.equal(projectFile("requirements.txt", "Django==5.2.11").deps[0].resolved, "5.2.11");
  assert.equal(
    projectFile("uv.lock", '[[package]]\nname = "django"\nversion = "5.2.11"').deps[0].resolved,
    "5.2.11",
  );
  assert.equal(projectFile("pnpm-lock.yaml", "  next@15.5.31:").deps[0].resolved, "15.5.31");
  assert.equal(projectFile("yarn.lock", 'react@^19:\n  version "19.2.4"').deps[0].resolved, "19.2.4");
});

test("feature scan follows a scoped field through clients, server, storage and tests without edit rights", async () => {
  const ctx = setup({
    "archive/views.py": "invoice_total",
    "billing/.env": "invoice_total=private",
    "billing/.next/app.js": "invoice_total",
    "billing/package.json": '{"dependencies":{"next":"15.5.31"}}',
    "billing/app/page.tsx": "const fields = ['invoice_total']",
    "billing/app/client.ts": "fetch('/api',{body:invoice_total})",
    "billing/views.py": "\ninvoice_total = data",
    "billing/models.py": "invoice_total = IntegerField()",
    "billing/serializers.py": "fields=['invoice_total']",
    "billing/migrations/0001.py": "invoice_total",
    "billing/tests/test_views.py": "assert invoice_total",
  });
  const scan = async () =>
    JSON.parse((await repositoryMap.call({ path: "billing", symbol: "invoice_total" }, ctx)).content);
  const result = await scan();
  assert.deepEqual(result.references.map((r: { role: string }) => r.role).sort(), [
    "client",
    "component",
    "handler",
    "model",
    "schema",
    "serializer",
    "test",
  ]);
  assert.equal(result.references.find((r: { role: string }) => r.role === "handler").line, 2);
  assert.doesNotMatch(JSON.stringify(result), /archive|private|\.next\//);
  assert.deepEqual(ctx.session.versions, {});
  const manifest = path.resolve(ctx.session.root, "billing/package.json");
  assert.ok(ctx.session.goal?.dependencies?.[manifest]);
  ctx.files.set("billing/views.py", "new_total=data");
  ctx.files.set("billing/package.json", '{"dependencies":{"next":"14.0.0"}}');
  const updated = await scan();
  assert.equal(updated.references.length, 6);
  assert.equal(updated.projects[0].deps[0].requested, "14.0.0");
});

test("offline extraction deduplicates, enforces origin and stops on restricted snapshots", async () => {
  const opts = { selector: "article", base: "https://fixture.invalid/docs/", next: ".more" };
  const result = JSON.parse(
    await extract(
      '<article><a href="a#b">A</a><script>alert()</script></article><article><a href="a">duplicate</a></article><article><a href="//outside.invalid">away</a></article><a href="two" class="more"></a>',
      opts,
    ),
  );
  assert.deepEqual(result.rows, [{ text: "A", href: "https://fixture.invalid/docs/a" }]);
  assert.equal(result.following, "https://fixture.invalid/docs/two");
  for (const markup of ["<input type=password>", '<meta name="robots" content="none">'])
    await assert.rejects(extract(markup, opts), /Stop collection/);
  await assert.rejects(extract("", { ...opts, base: "file:///hidden" }));
});

test("browser probes expose geometry, focus, contrast and overflow on a narrow screen", async () => {
  const ctx = setup({
    "index.html":
      '<main style="width:900px;background:white"><p style="color:#eee">Low</p><button id="save">Save</button></main>',
  });
  const result = await browserProbe.call({ files: ["index.html"], width: 390 }, ctx);
  assert.ok(!result.isError, result.content);
  const { layout, tree } = JSON.parse(result.content);
  assert.match(tree, /Save/);
  assert.equal(layout.width, 390);
  assert.ok(layout.overflow > 0);
  assert.ok(layout.lowContrast.some(([name]: string[]) => name === "p"));
  assert.ok(layout.focusCandidates.includes("button#save"));
});

test("browser probes distinguish a chart value from a visible bar", async () => {
  const ctx = setup({
    "index.html": `<div class="bar" data-value="2" style="height:0"></div>
    <div class="bar" data-value="1" style="height:25px;background:teal"></div>
    <div class="bar" style="height:30px;opacity:0"></div>`,
  });
  const result = await browserProbe.call(
    { files: ["index.html"], width: 390, watch: [".bar", ".absent"] },
    ctx,
  );
  assert.ok(!result.isError, result.content);
  const {
    watchedLayout: [marks, missing],
  } = JSON.parse(result.content);
  assert.equal(marks.count, 3);
  assert.equal(marks.samples[0].visibleBox, false);
  assert.equal(marks.samples[1].visibleBox, true);
  assert.equal(marks.samples[1].fill, "rgb(0, 128, 128)");
  assert.equal(marks.samples[1].height, 25);
  assert.equal(marks.samples[2].visibleBox, false);
  assert.equal(missing.count, 0);
});

test("local import checks handle aliases, TS extensions, changed exports and ambiguous modules", async () => {
  const ctx = setup({
    "app/client.ts": "export async function list(){};export const save=()=>0;",
    "app/Panel.tsx":
      "import type {Shape} from './client';\nimport { listAll as read, save, type Row } from './client.js'; export default <div/>;",
    "app/view.ts": "export * from './client';",
    "app/use.ts": "import {anything} from './view'; import {remote} from 'external';",
  });
  const scan = async () => JSON.parse((await repositoryMap.call({}, ctx)).content).possibleImportMismatches;
  const issues = await scan();
  assert.equal(issues.length, 1);
  assert.match(issues[0], /Panel.tsx:2 imports "listAll".*client.ts.*"list","save"/);
  for (const [name, body] of ctx.files) {
    const file = path.resolve(ctx.session.root, name);
    ctx.session.changed.push(file);
    ctx.session.versions[file] = version(body);
  }
  assert.match(await editedImportHints(ctx, ctx.session.changed), /listAll/);
  ctx.files.set("app/client.ts", "export { list as listAll, save } from './impl';");
  assert.deepEqual(await scan(), []);
  assert.equal(await editedImportHints(ctx, ctx.session.changed), "");
});

test("browser exposes media query boundaries, wrapped children and native submit controls", async () => {
  const ctx = setup({
    "index.html":
      '<style>main{display:flex}@media(max-width:768px){main{flex-direction:column}}</style><main><article>A</article><article>B</article></main><input type="submit" value="Find">',
  });
  for (const width of [768, 769]) {
    const r = JSON.parse((await browserProbe.call({ files: ["index.html"], width }, ctx)).content);
    assert.deepEqual(r.layout.groups[0].childrenPerTop, width === 768 ? [1, 1] : [2]);
    assert.equal(r.layout.media[0][1], width === 768);
    assert.equal(r.buttons[0].label, "Find");
  }
});

test("timed out browser reports termination and fresh context works", async () => {
  await assert.rejects(
    inBrowser(
      new Map([["index.html", "<main>Safe</main>"]]),
      (p) => p.evaluate(() => new Promise(() => {})),
      undefined,
      42,
      undefined,
      390,
      700,
    ),
    /exceeded/,
  );
  assert.equal(
    await inBrowser(new Map([["index.html", "<main>OK</main>"]]), (p) => p.locator("main").innerText()),
    "OK",
  );
});

test("lab accepts only allowlisted snapshots, no command, credential path, root escape or mount", async () => {
  const ctx = setup({ "schema.sql": "create table demo(n int)", "query.sql": "select n from demo" });
  const registry = new ToolRegistry([frameworkProbe]);
  const args = { recipe: "postgres-plan", files: ["schema.sql", "query.sql"] };
  assert.throws(() =>
    registry.resolve("sandbox_check", JSON.stringify({ ...args, url: "postgres://example.invalid" })),
  );
  for (const name of [
    "../test.js",
    "/tmp/app.py",
    "secret.py",
    ".env",
    "a/.git/a.py",
    "C:/app.js",
    "node_modules/demo.js",
  ])
    await assert.rejects(snapshot([name], ctx), /relative source/);
  assert.equal(frameworkProbe.needsApproval, true);
  for (const body of [
    '{"PASSWORD":"fake password"}',
    'clientSecret="synthetic"',
    'const s="Bearer pretend-secret";',
    "const uri='postgresql://unit.invalid/demo'",
  ]) {
    ctx.files.set("example.js", body);
    await assert.rejects(snapshot(["example.js"], ctx), /credentials/);
  }
  const approval = await frameworkProbe.prepare!(args, ctx);
  assert.match(approval.preview, /sha256/);
  assert.doesNotMatch(approval.preview, /create table/);
  await assert.rejects(frameworkProbe.call(args, ctx), /approval/);
});

test("function probe compares nested JSON and detects mutation without executing the source in Node", async () => {
  const ctx = setup({ "probe.js": "function first(xs){return xs[0]??null}" });
  const args = {
    file: "probe.js",
    fn: "first",
    cases: [
      { args: [[]], expected: null },
      { args: [[{ a: 1 }]], expected: { a: 1 } },
    ],
  };
  assert.match((await functionProbe.call(args, ctx)).content, /Passed 2/);
  ctx.files.set("probe.js", "function first(xs){return xs.shift()??null}");
  const result = await functionProbe.call(args, ctx);
  assert.ok(result.isError);
  assert.equal(JSON.parse(result.content).mutated, true);
  assert.match(JSON.parse(result.content).scope, /Exploratory/);
});

test("structured diagnostics identify the first wrong field without exposing credentials", () => {
  const detail = difference({ body: [1, 2, 3] }, { body: { items: [1, 2], accessToken: "sensitive" } })!;
  assert.match(detail, /body expected array of length 3 observed object.*items \(array of length 2\)/);
  assert.doesNotMatch(detail, /sensitive/);
  assert.match(repairFocus("paginated response " + detail), /combined array/);
  const mismatch = difference(
    [["group", 2]],
    [
      ["group", 0],
      ["group", 0],
    ],
  )!;
  assert.match(mismatch, /unique keys.*distinct keys/);
  assert.match(repairFocus("chart record count " + mismatch), /once per row/);
  assert.equal(repairFocus("chart sum expected 1 observed 2"), "");
  assert.doesNotMatch(
    difference(
      [
        ["x", 1],
        ["x", 2],
      ],
      [
        ["x", 1],
        ["x", 4],
      ],
    )!,
    /unique keys/,
  );
  assert.equal(difference(null, NaN), "$ expected null observed NaN");
  assert.equal(difference({ n: 0 }, { n: -0 }), "$.n expected 0 observed -0");
  assert.equal(
    difference({ items: [{ units: null }] }, { items: [{ units: 2 }] }),
    "$.items[0].units expected null observed 2",
  );
  assert.equal(difference({ org: null }, {}), "$.org expected null observed <missing>");
  assert.equal(diagnosticDifference('foo\n{"expected":["3"],"actual":[3]}'), '$[0] expected "3" observed 3');
  assert.equal(diagnosticDifference("no structured error"), undefined);
  assert.doesNotMatch(difference({ password: "fake" }, { password: "value" })!, /fake/);
  assert.doesNotMatch(
    difference(null, { nested: { accessToken: "synthetic value", cookie: "synthetic" } })!,
    /synthetic|value/,
  );
  assert.ok(selectSkills("Build a Next.js dashboard using Django").includes("django"));
});

test("repeat failures point to distinct producer, schema and presentation checks", () => {
  assert.match(repairFocus("$.items[0].value expected null observed 12"), /first assignment/);
  assert.match(repairFocus("waiting for getByLabel('Save')"), /accessible names/);
  assert.match(repairFocus("getByLabel('Topic')\nVisible state: - text: No results"), /form mounted/);
  assert.match(repairFocus("getByText('Saving', { exact: true })"), /stale completions/);
  assert.match(repairFocus("viewport overflow"), /unbroken/);
  assert.match(
    repairFocus("waiting for getByRole('button', { name: 'Save' })\nVisible state: - text: Loading..."),
    /controls mounted/,
  );
  assert.match(
    repairFocus("waiting for getByText('Pending', { exact: true })\nVisible state: - text: Pending..."),
    /punctuation/,
  );
  assert.equal(repairFocus("Unexpected token"), "");
  assert.match(repairFocus("paginated list [2] expected 7 observed <missing>"), /page number/);
  assert.equal(repairFocus("missing rows"), "");
  assert.match(repairFocus("TypeError: client.list is not a function"), /default versus named exports/);
});

test("path mismatches explain actual slash positions in a scoped function sample", async () => {
  const ctx = setup({ "handler.js": "function lookup(method,path){return 404}" });
  const result = await functionProbe.call(
    { file: "handler.js", fn: "lookup", cases: [{ args: ["GET", "/groups/7"], expected: 200 }] },
    ctx,
  );
  assert.deepEqual(JSON.parse(result.content).splitOnSlash, ["", "groups", "7"]);
});

test("a nearby accessible name is distinguished from a loading failure", () => {
  const message = repairFocus(
    "Visible state: - textbox \"Destination:\"\nwaiting for getByLabel('Destination', { exact: true })",
  );
  assert.match(message, /Expected "Destination" but rendered "Destination:"/);
});
