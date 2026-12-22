import type OpenAI from "openai";
import { sinsMap, sinsExamples, bakeSystem } from "../src/tools/sinsMap.js";
import { inspectScenario } from "../src/tools/sins.js";
import { singleStarMap } from "../src/agent/routing.js";
import { dispatch } from "../src/agent/dispatch.js";
import { parseGoal } from "../src/agent/goal.js";
import { shellTool } from "../src/tools/shell.js";

import { diagnosticsTool } from "../src/tools/workflow.js";
import { inspectMods } from "../src/modInspect.js";
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { unzipSync, zipSync } from "fflate";
import { analyzeMods, editIni, modCheck, modIni, parseModManifest } from "../src/tools/mods.js";
import { inspectZip, archiveIndex, buildPackage, modArchive, modPackage } from "../src/tools/modArchives.js";
import { fileReadTool } from "../src/tools/fileRead.js";
import { disk, fileWriteTool } from "../src/tools/files.js";
import { ToolRegistry } from "../src/tools/registry.js";
import { allTools } from "../src/tools/index.js";
import { classify } from "../src/agent/routing.js";
import { agentLoop, createSession } from "../src/agent/loop.js";
import { project } from "./bench/trial.js";
import { modCases, modReferences } from "./bench/modding.js";
import { grade } from "./bench/cases.js";
const registry = new ToolRegistry(allTools);
function fixture(id: string) {
  const c = modCases.find((c) => c.id === id)!;
  const p = project(c);
  const session = createSession("stub", 16384, "fixture");
  session.root = session.cwd = p.root;
  return { ...p, c, session };
}
test("mod routing, missing dependencies, conflicts, cycles and unsupported version syntax", () => {
  assert.equal(classify("Build a legacy game mod", true).kind, "modding");
  const fabric = (id: string, extra = {}) =>
    parseModManifest("fabric.mod.json", JSON.stringify({ schemaVersion: 1, id, version: "2.1.0", ...extra }));
  const core = fabric("stone");
  const add = fabric("stone_plus", {
    depends: { stone: ">=2.0.0", minecraft: "1.21.1" },
    breaks: { other: "*" },
  });
  assert.deepEqual(analyzeMods([add, core], { minecraft: "1.21.1" }).dependencyOrder, [
    "stone",
    "stone_plus",
  ]);
  assert.match(analyzeMods([add, core], { other: "1.0.0" }).issues.join(" "), /missing minecraft.*breaks/);
  assert.ok(analyzeMods([add, core], { minecraft: "1.20.0" }).issues.length);
  assert.match(analyzeMods([core, core]).issues.join(" "), /Duplicate/);
  assert.equal(analyzeMods([fabric("app", { depends: { stone: "custom" } }), core]).warnings.length, 1);
  assert.throws(
    () => parseModManifest("mod.conf", "name = demo\noptional_dependencies = x"),
    /optional_depends/,
  );
  assert.throws(() => parseModManifest("mod.conf", "name = demo\ndepends = x\noptional_depends = x"), /both/);
  const a = parseModManifest("mod.conf", "name = left\ndepends = right");
  const b = parseModManifest("mod.conf", "name = right\noptional_depends = left");
  assert.match(analyzeMods([a, b]).issues[0], /cycle/);
  assert.throws(() => parseModManifest("fabric.mod.json", '{"id":"BAD"}'));
});
test("Luanti syntax checks never execute the submitted script", async () => {
  const ctx = fixture("luanti-item");
  ctx.files.set("mod.conf", "name = demo");
  ctx.files.set("init.lua", 'error("never run")');
  const input = { manifests: ["mod.conf"], lua: ["init.lua"] };
  assert.equal((await modCheck.call(input, ctx)).isError, false);
  ctx.files.set("init.lua", "function broken(");
  await assert.rejects(modCheck.call(input, ctx), /init.lua/);
});
test("INI settings preserve mixed endings, quotes, BOM and ambiguous values fail closed", async () => {
  const data = '\uFEFF[Audio]\r\nLevel  = "42" ; old\n[video]\r\nLevel = 42\r\n';
  assert.equal(editIni(data, "audio", { Level: "10" }), data.replace('"42"', '"10"'));
  assert.throws(() => editIni(data, "audio", { Missing: "1" }), /Missing/);
  assert.throws(() => editIni(data + "Level=12", "video", { Level: "10" }), /Ambiguous/);
  assert.throws(() => editIni(data + "[video]", "video", { Level: "10" }), /Duplicate/);
  const ctx = fixture("legacy-video");
  const a = { file_path: "display.ini", section: "Video", values: { width: "1280", Height: "720" } };
  registry.resolve("mod_ini", JSON.stringify(a));
  await assert.rejects(modIni.prepare!(a, ctx), /unread/);
  await fileReadTool.call({ file_path: a.file_path }, ctx);
  const stale = await modIni.prepare!(a, ctx);
  ctx.files.set(a.file_path, ctx.files.get(a.file_path)! + ";new");
  await assert.rejects(stale.execute(), /Stale/);
  ctx.files.set(a.file_path, ctx.c.initial[a.file_path]);
  await (await modIni.prepare!(a, ctx)).execute();
  assert.deepEqual(await grade(ctx.c, ctx.files, "heldOut"), []);
});
test("PAK, ZIP and WAD builds are deterministic and bounded, unsafe entries and offsets fail", async () => {
  for (const format of ["pak", "zip", "wad"] as const) {
    const files = [{ name: "DEMO", data: Buffer.from([0, 1, 2, 255]) }];
    const bytes = buildPackage(format, files);
    assert.deepEqual(bytes, buildPackage(format, files));
    const index = await archiveIndex(bytes);
    assert.deepEqual(
      index.entries.map((x) => [x.name, x.bytes]),
      [["DEMO", 4]],
    );
    if (format === "zip") assert.deepEqual(Buffer.from(unzipSync(bytes).DEMO), files[0].data);
    else {
      const broken = Buffer.from(bytes);
      broken.writeUInt32LE(0xffffffff, 16 + (format === "pak" ? 56 : 0));
      await assert.rejects(archiveIndex(broken), /outside/);
    }
  }
  for (const name of [
    "../escape",
    "/absolute",
    "C:/temp",
    "data/.env",
    "aux.txt",
    "dir\\file",
    "__proto__",
  ]) {
    assert.throws(() => buildPackage("zip", [{ name, data: Buffer.alloc(1) }]));
  }
  assert.throws(
    () =>
      buildPackage(
        "pak",
        ["A", "a"].map((name) => ({ name, data: Buffer.from("x") })),
      ),
    /Duplicate/,
  );
  await assert.rejects(archiveIndex(Buffer.from("PACKabcdefghijkl")), /directory/);
  await assert.rejects(archiveIndex(Buffer.alloc(10), AbortSignal.abort()), /abort/i);
});
test("virtual packaging rechecks sources and writes only the allowlisted binary destination", async () => {
  for (const id of ["pak-release", "wad-release"]) {
    const ctx = fixture(id);
    const output = path.basename(ctx.c.writable[0]);
    const files =
      id === "pak-release"
        ? [
            { source: "bright.cfg", name: "cfg/bright.cfg" },
            { source: "notes.txt", name: "readme.txt" },
          ]
        : [{ source: "notes.txt", name: "BRNOTE" }];
    const a = { output, files };
    registry.resolve("mod_package", JSON.stringify(a));
    const stale = await modPackage.prepare!(a, ctx);
    ctx.files.set("notes.txt", "different");
    await assert.rejects(stale.execute(), /changed/);
    ctx.files.set("notes.txt", ctx.c.initial["notes.txt"]);
    await assert.rejects(
      (await modPackage.prepare!({ ...a, output: "other.zip" }, ctx)).execute(),
      /allowed/,
    );
    await (await modPackage.prepare!(a, ctx)).execute();
    assert.deepEqual(await grade(ctx.c, ctx.files, "heldOut"), []);
    assert.match((await modArchive.call({ archives: ctx.c.writable }, ctx)).content, /BRNOTE|bright.cfg/);
    await assert.rejects((await modPackage.prepare!(a, ctx)).execute(), /allowed/);
    const key = ctx.c.writable[0];
    const wrong = Buffer.from(modReferences.get(id)![key], "base64");
    wrong[12] ^= 1;
    ctx.files.set(key, wrong.toString("base64"));
    assert.ok((await grade(ctx.c, ctx.files, "heldOut")).length);
  }
});
test("fixed offline archives report overlay collisions without extracting or overwriting", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "bridge-mod-fixture-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const session = createSession("stub", 16384, "fixture");
  session.root = session.cwd = root;
  const ctx = { session, workspace: disk };
  const source = path.join(root, "source.dat");
  await writeFile(source, Buffer.from([0, 1, 255]));
  const pack = (output: string, name: string) =>
    modPackage.prepare!({ output, files: [{ source: "source.dat", name }] }, ctx);
  const first = await pack("first.pk3", "sprites/s.dat");
  await first.execute();
  await (await pack("other.pak", "Sprites/S.dat")).execute();
  await assert.rejects(pack("first.pk3", "same"), /already exists/);
  const report = JSON.parse(
    (await modArchive.call({ archives: ["bridge-packages/first.pk3", "bridge-packages/other.pak"] }, ctx))
      .content,
  );
  assert.equal(report.possibleOverrides, 1);
  const tracked = () =>
    Object.keys(session.packagedSources ?? {})
      .map((f) => path.basename(f))
      .sort();
  assert.deepEqual(tracked(), ["first.pk3", "other.pak"]);
  await writeFile(source, Buffer.from([0, 1, 254]));
  await (await pack("next.pk3", "sprites/s.dat")).execute();
  await (await pack("map.pk3", "maps/s.dat")).execute();
  assert.deepEqual(tracked(), ["map.pk3", "next.pk3", "other.pak"]);

  await assert.rejects(readFile(path.join(root, "sprites/s.dat")));
  assert.deepEqual(await readFile(source), Buffer.from([0, 1, 254]));
});

import { rangeEditTool } from "../src/tools/files.js";
test("whole-block edits in a mod script require current line numbers and a matching anchor", async () => {
  const ctx = fixture("luanti-item");
  const file_path = "init.lua";
  ctx.files.set(file_path, "\uFEFF-- keep\nlocal function score()\r\n return 0\r\nend\r\n-- keep\n");
  const input = {
    file_path,
    start_line: 2,
    end_line: 4,
    anchor: "function score",
    new_text: "local function score()\n return 1\nend\n",
  };
  await assert.rejects(rangeEditTool.prepare!(input, ctx), /unread/);
  await fileReadTool.call({ file_path }, ctx);
  await assert.rejects(rangeEditTool.prepare!({ ...input, start_line: 1 }, ctx), /Anchor.*matches on lines 2\./);
  await assert.rejects(rangeEditTool.prepare!({ ...input, anchor: "score()\r" }, ctx), /first line only/);
  await assert.rejects(rangeEditTool.prepare!({ ...input, end_line: 80 }, ctx), /beyond/);
  const plan = await rangeEditTool.prepare!(input, ctx);
  await plan.execute();
  assert.equal(
    ctx.files.get(file_path),
    "\uFEFF-- keep\nlocal function score()\r\n return 1\r\nend\r\n-- keep\n",
  );
  await assert.rejects(plan.execute(), /Stale/);
});

import { legacyEncode, modText } from "../src/tools/modArchives.js";
test("legacy localization round trips byte-for-byte and rejects lossy exports", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "bridge-text-fixture-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const session = createSession("stub", 8192, "fixture");
  session.root = session.cwd = root;
  const ctx = { session, workspace: disk };
  for (const [encoding, label] of [
    ["cp437", "Café"],
    ["windows-1252", "€uro"],
    ["shift_jis", "項目"],
    ["utf16le", "雪"],
  ]) {
    const bytes = legacyEncode(label, encoding);
    await writeFile(path.join(root, "original.txt"), bytes);
    const result = await modText.call({ file_path: "original.txt", encoding }, ctx);
    assert.deepEqual(JSON.parse(result.content).lines, [label]);
    await writeFile(path.join(root, "translation.txt"), label);
    const output = encoding + ".zip";
    const plan = await modPackage.prepare!(
      { output, files: [{ source: "translation.txt", name: "label.txt", encoding }] },
      ctx,
    );
    await plan.execute();
    const zip = unzipSync(await readFile(path.join(root, "bridge-packages", output)));
    assert.deepEqual(Buffer.from(zip["label.txt"]), bytes);
  }
  assert.equal(Object.keys(session.packagedSources ?? {}).length, 4);
  assert.throws(() => legacyEncode("雪", "windows-1252"), /round-trip/);
});

test("offline inspection shares the manifest, archive and path checks without loading Lua", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "bridge-inspect-"));
  try {
    const inputs = ["mod.conf", "init.lua", "overlay.pak"];
    await writeFile(path.join(root, inputs[0]), "name = river_lights\ndepends = terrain\n");
    await writeFile(path.join(root, inputs[1]), 'error("must never run")\n');
    await writeFile(
      path.join(root, inputs[2]),
      buildPackage("pak", [{ name: "cfg/bright.cfg", data: Buffer.from("1") }]),
    );
    const missing = await inspectMods(inputs, [], root);
    assert.equal(missing.failed, true);
    assert.match(JSON.stringify(missing.result.mod_check), /missing terrain/);
    const checked = await inspectMods(inputs, ["terrain=1.2.0"], root);
    assert.equal(checked.failed, false);
    assert.match(JSON.stringify(checked.result.mod_archive), /bright\.cfg/);
    await assert.rejects(inspectMods(["../mod.conf"], [], root), /Outside/);
    await assert.rejects(inspectMods(["init.lua"], [], root), /manifest/);
    await assert.rejects(inspectMods(["save.exe"], [], root), /supported/);
    await assert.rejects(inspectMods(inputs, ["terrain=1", "terrain=2"], root), /once/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("Sins recovery identifies ZIP input, protects metadata and verifies exported map contents", async () => {
  const ctx = fixture("sins-recovery");
  const template = "template.scenario",
    draft = "draft.scenario",
    chart = "galaxy_chart_generator_params.json",
    fillings = "galaxy_chart_fillings.json";
  ctx.session.task = "Can you make a new scenario for a game called Sins of a Solar Empire 2?";
  assert.equal(classify(ctx.session.task, false).kind, "modding");
  const detected = await fileReadTool.call({ file_path: template }, ctx);
  assert.match(detected.content, /ZIP archive.*mod_archive/);
  assert.match(detected.content, /"layout":"generated"/);
  assert.match((await fileReadTool.call({ file_path: draft }, ctx)).content, /Plain JSON/);
  const output = "sol.scenario";
  await assert.rejects(
    fileWriteTool.prepare!({ file_path: output, content: ctx.files.get(draft) }, ctx),
    /mod_package/,
  );
  const read = async (member: string) =>
    JSON.parse((await modArchive.call({ archives: [template], member }, ctx)).content).archives[0].member
      .text;
  const text = await read(fillings);
  assert.match(text, /sol_moons/);
  ctx.files.set(fillings, text);
  const files = [
    { source: draft, name: "scenario_info.json" },
    { source: chart, name: chart },
    { source: fillings, name: fillings },
  ];
  await assert.rejects(
    modPackage.prepare!({ output, files: files.slice(0, 2) }, ctx),
    /Missing galaxy_chart_fillings/,
  );
  const original = ctx.files.get(chart)!;
  ctx.files.set(chart, "{}");
  await assert.rejects(modPackage.prepare!({ output, files }, ctx), /solar_systems/);
  ctx.files.set(chart, original);
  const { args } = registry.resolve("mod_package", JSON.stringify({ output, files }));
  const plan = await modPackage.prepare!(args, ctx);
  assert.match(plan.preview, /"systems": 1/);
  await plan.execute();
  assert.deepEqual(await grade(ctx.c, ctx.files, "heldOut"), []);
  const check = "bridge --inspect-mod bridge-packages/sol.scenario";
  assert.match((await diagnosticsTool.call({ command: check }, ctx)).content, /random_yellow_star/);
  for (const command of [
    "bridge --inspect-mod sol.scenario",
    "bridge --inspect-mod .\\bridge-packages\\sol.scenario",
  ]) {
    assert.match((await diagnosticsTool.call({ command }, ctx)).content, /random_yellow_star/);
  }
  ctx.files.set("sol.scenario", "{}");
  await assert.rejects(
    diagnosticsTool.call({ command: "bridge --inspect-mod sol.scenario" }, ctx),
    /Missing ZIP header/,
  );
  await assert.rejects(diagnosticsTool.call({ command: check + "; another-command" }, ctx), /Shell disabled/);
  assert.match(
    (await modArchive.call({ archives: ["bridge-packages/" + output] }, ctx)).content,
    /random_yellow_star/,
  );
});

test("ZIP member reads are bounded, scoped, checksum checked and paged", async () => {
  const ctx = fixture("sins-recovery");
  const archive = "template.scenario";
  const set = (items: Record<string, Buffer>) => {
    const b = Buffer.from(zipSync(items, { level: 0 }));
    ctx.files.set(archive, b.toString("base64"));
    return b;
  };
  const read = async (member: string, offset = 0) =>
    JSON.parse((await modArchive.call({ archives: [archive], member, offset }, ctx)).content).archives[0]
      .member;
  const b = set({ "note.txt": Buffer.from("x".repeat(4000) + "tail"), other: Buffer.from("ok") });
  assert.equal((await read("note.txt")).nextOffset, 4000);
  assert.equal((await read("note.txt", 4000)).text, "tail");
  await assert.rejects(read("missing"), /Missing ZIP/);
  b[b.indexOf("tail")] ^= 1;
  ctx.files.set(archive, b.toString("base64"));
  await assert.rejects(read("note.txt"), /checksum/);
  set({ a: Buffer.from("1"), A: Buffer.from("2") });
  await assert.rejects(read("a"), /Ambiguous/);
  set({ ".env": Buffer.from("private") });
  await assert.rejects(read(".env"), /Restricted/);
  set({ large: Buffer.alloc(1_000_001) });
  await assert.rejects(read("large"), /oversized/);
  await assert.rejects(read("../bad"), /Unsafe/);
  await assert.rejects(inspectZip(b, false, AbortSignal.abort()), /abort/i);
});

test("fixed scenario checks nested endpoints and refuses malformed or conflicting charts", async () => {
  const node = { id: 1, filling_name: "planet", position: [0, 1] };
  const chart = {
    root_nodes: [{ ...node, id: 0, child_nodes: [node] }],
    phase_lanes: [{ node_a: 0, node_b: 1 }],
  };
  const pack = (extras: Record<string, string> = {}) =>
    buildPackage(
      "zip",
      Object.entries({
        "scenario_info.json": JSON.stringify({
          version: 1,
          name: ":Map",
          desired_player_slots_configuration: { player_count: 1, team_count: 0 },
        }),
        "galaxy_chart.json": JSON.stringify(chart),
        "galaxy_chart_fillings.json": "{}",
        ...extras,
      }).map(([name, data]) => ({ name, data: Buffer.from(data) })),
    );
  const root = await mkdtemp(path.join(tmpdir(), "bridge-scene-"));
  try {
    await writeFile(path.join(root, "map.scenario"), pack());
    const session = createSession("stub", 16384, "fixture");
    session.cwd = session.root = root;
    const result = await fileReadTool.call({ file_path: "map.scenario" }, { workspace: disk, session });
    assert.match(result.content, /"nodes":2/);
    assert.match(JSON.stringify((await inspectMods(["map.scenario"], [], root)).result), /"layout":"fixed"/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
  await assert.rejects(
    inspectZip(pack({ "galaxy_chart_generator_params.json": "{}" }), true),
    /exactly one chart/,
  );
  await assert.rejects(inspectZip(pack({ "scenario_info.json": "invalid" }), true), /Invalid UTF-8 JSON/);
  await assert.rejects(
    inspectZip(
      pack({
        "galaxy_chart_fillings.json": JSON.stringify({ fillings: [{ filling_name: "mercury_planet" }] }),
      }),
      true,
    ),
    /Unsupported galaxy_chart_fillings/,
  );
  await assert.rejects(
    inspectZip(
      pack({
        "scenario_info.json": JSON.stringify({
          name: "Sol Invictus",
          version: "1.0",
          desired_player_slots_configuration: {},
        }),
      }),
      true,
    ),
    /version.*player_count.*team_count/,
  );
  chart.phase_lanes[0].node_b = 2;
  await assert.rejects(inspectZip(pack(), true), /phase lane/);
  node.id = 0;
  await assert.rejects(inspectZip(pack(), true), /Duplicate chart node/);
});

const design = {
  name: "Keystone",
  homes: ["Blue", "Pale"],
  output: "sol.scenario",
  example: "template.scenario",
  star: { name: "Helios", color: "orange" },
  bodies: [
    { name: "Pale", kind: "terran", au: 3 },
    { name: "Dust", kind: "asteroid", au: 2, count: 5 },
    { name: "Blue", kind: "terran", au: 1, moons: ["Red", "Green"] },
  ],
};

test("single-star authoring inspects examples, previews before writing and verifies actual bytes", async () => {
  const ctx = fixture("sins-recovery");
  assert.ok(singleStarMap("Create a map with one orange star for Sins II"));
  assert.ok(!singleStarMap("Create a generated scenario with one orange star for Sins II"));
  const result = JSON.parse((await sinsExamples.call({}, ctx)).content);
  assert.equal(result.examples[0].name, "template.scenario");
  assert.deepEqual(result.skipped, ["draft.scenario"]);
  const output = "bridge-packages/sol.scenario";
  const { args } = registry.resolve("sins_map", JSON.stringify(design));
  const plan = await sinsMap.prepare!(args, ctx);
  assert.match(plan.preview, /Keystone/);
  assert.ok(!ctx.files.has(output));
  await plan.execute();
  const bytes = Buffer.from(ctx.files.get(output)!, "base64");
  const retry = await sinsMap.prepare!(args, ctx);
  assert.match(retry.preview, /sol-2\.scenario/);
  assert.match(retry.preview, /Keeping existing sol.scenario/);
  assert.ok(!ctx.files.has("bridge-packages/sol-2.scenario"));
  const chart = JSON.parse(Buffer.from(unzipSync(bytes)["galaxy_chart.json"]).toString());
  const nodes = chart.root_nodes[0].child_nodes;
  assert.equal(nodes.length, 7);
  assert.equal(nodes[0].child_nodes.length, 2);
  assert.equal(nodes.at(-1).ownership.player_index, 1);
  const all = [...nodes, ...nodes[0].child_nodes];
  const visited = new Set<number>([0]);
  for (const id of visited)
    for (const edge of chart.phase_lanes) {
      if (edge.node_a === id) visited.add(edge.node_b);
      if (edge.node_b === id) visited.add(edge.node_a);
    }
  assert.ok(all.every((n) => visited.has(n.id)));
  const report = (await inspectZip(bytes, true)).scenario!;
  assert.ok("connected" in report);
  assert.equal(report.connected, true);
  assert.equal(report.validStarts, true);
  assert.equal(report.orbitingMoons, 2);
  assert.equal(report.firstSystemOrbits?.[1].count, 5);
  ctx.session.goal = parseGoal("Check map");
  const approvals: string[] = [];
  async function check(command: string, name = "shell") {
    const gen = dispatch(
      { name, id: "1", arguments: JSON.stringify({ command }) },
      registry,
      ctx.session,
      {
        workspace: ctx.workspace,
        approve: async (req) => {
          approvals.push(req.tool);
          return { allow: true };
        },
      },
    );
    let r = await gen.next();
    while (!r.done) r = await gen.next();
    return r.value;
  }
  const cmd = "bridge --inspect-mod " + output;
  assert.match((await check(cmd)).content, /Keystone/);
  assert.match(ctx.session.goal.evidence, /random_orange_star/);
  assert.match(ctx.session.goal.evidence, /Reference parsed.*template.scenario/);
  assert.match(ctx.session.goal.evidence, /Moons attached to planets: 2/);
  assert.equal((await check(cmd + "; pwd")).isError, true);
  const unsupported = await check("Get-Item *", "diagnostics");
  assert.equal(unsupported.isError, true);
  assert.match(unsupported.content, /No shell commands/);
  assert.deepEqual(approvals, ["diagnostics"]);
  assert.match(ctx.session.goal.evidence, /random_orange_star/);
  assert.equal((await check(cmd)).isError, undefined);
  const listing = await shellTool.call(
    { command: process.platform === "win32" ? "ls -Filter *.scenario | Select-Object Name, Length" : "ls" },
    ctx,
  );
  assert.match(listing.content, /template.scenario/);
  assert.doesNotMatch(listing.content, /sol\.scenario/);
});

test("rejects insufficient starts, star as planet and isolated nodes before export", () => {
  const corrections: string[] = [];
  assert.deepEqual(
    bakeSystem(
      { ...design, bodies: [...design.bodies, { name: "Red", kind: "ice", au: 7 }] },
      "",
      corrections,
    ),
    bakeSystem(design),
  );
  assert.deepEqual(corrections, ["Kept Red only as a moon of Blue"]);
  assert.throws(
    () => bakeSystem({ ...design, bodies: [...design.bodies, { name: "Rock", kind: "dwarf", au: 2 }] }),
    /Dust and Rock share 2 AU/,
  );
  assert.throws(
    () =>
      bakeSystem({
        ...design,
        bodies: [...design.bodies, { name: "Red", kind: "ice", au: 7, moons: ["Luna"] }],
      }),
    /Conflicting planet/,
  );
  const barren = { ...design, bodies: design.bodies.map((b) => ({ ...b, moons: [] })) };
  assert.throws(() => bakeSystem(barren, "include representative moons"), /moons are missing/);
  assert.doesNotThrow(() => bakeSystem(barren, "without moons"));
  assert.throws(() => bakeSystem({ ...design, homes: ["Blue"] }), /two different planets/);
  assert.throws(() => bakeSystem({ ...design, star: { name: "Pale", color: "red" } }), /Remove the star/);
  const members = new Map(bakeSystem(design).map((e) => [e.name, e.data]));
  const chart = JSON.parse(members.get("galaxy_chart.json")!.toString());
  chart.phase_lanes.shift();
  members.set("galaxy_chart.json", Buffer.from(JSON.stringify(chart)));
  assert.throws(() => inspectScenario(members, true), /Reachable/);
  const generator = {
    solar_systems: [
      {
        radius: 100,
        star: { filling_name: "random_yellow_star" },
        max_player_count: 0,
        planet_ranges: [
          {
            planet: { filling_name: "player_home_planet", solar_system_radius_range: [1, 1] },
            count: [1, 1],
          },
        ],
      },
    ],
  };
  members.delete("galaxy_chart.json");
  members.set("galaxy_chart_generator_params.json", Buffer.from(JSON.stringify(generator)));
  assert.throws(() => inspectScenario(members, true), /max_player_count/);
});

test("a map goal recovers a missing satellite, verifies the exact export and stops without extra dispatch", async () => {
  const { session, workspace } = fixture("sins-recovery");
  const call = (name: string, args: object) => ({
    tool_calls: [{ index: 0, id: name, function: { name, arguments: JSON.stringify(args) } }],
  });
  const replies = [
    call("sins_examples", {}),
    call("sins_map", { ...design, bodies: design.bodies.map((b) => ({ ...b, moons: [] })) }),
    call("sins_map", design),
    call("shell", { command: "bridge --inspect-mod bridge-packages/sol.scenario" }),
    call("git_diff", {}),
    { content: "Ready for in-game testing.\n<tool_call>\n<function=git_inspect>\n</function>\n</tool_call>" },
  ];
  const approvals: string[] = [];
  let assessed = "";
  const client = {
    chat: {
      completions: {
        create: async (req: { stream?: boolean; tools?: unknown; messages: unknown[] }) => {
          if (!req.stream) {
            assessed = JSON.stringify(req.messages);
            return {
              choices: [
                { finish_reason: "stop", message: { content: JSON.stringify({ pass: true, reason: "Verified fixture" }) } },
              ],
            };
          }
          const delta = replies.shift();
          if (!delta) throw Error("Unexpected extra inference");
          if ("content" in delta) assert.equal(req.tools, undefined);
          else {
            assert.match(JSON.stringify(req.tools), /Only native archive verification/);
            assert.doesNotMatch(JSON.stringify(req.tools), /command or script to execute/);
          }
          return [{ choices: [{ delta, finish_reason: "content" in delta ? "stop" : "tool_calls" }] }];
        },
      },
    },
  } as unknown as OpenAI;
  const events = [];
  for await (const event of agentLoop(
    "/goal Create a Sins II single-star map with representative moons",
    session,
    {
      workspace,
      tools: allTools,
      client,
      adaptive: true,
      approve: async (req) => {
        approvals.push(req.tool);
        return { allow: true };
      },
    },
  ))
    events.push(event);
  assert.equal(events.at(-1)?.type, "turn_complete", JSON.stringify(events.at(-1)));
  assert.equal(session.goal?.status, "complete");
  assert.deepEqual(approvals, ["sins_map", "diagnostics"]);
  assert.match(assessed, /Moons attached to planets: 2/);
  assert.match(assessed, /template.scenario/);
  assert.equal(session.messages.at(-1)?.content, "Ready for in-game testing.");
  assert.equal(session.route?.errors, 1);

  // After the final review, Qwen sometimes emits another XML tool request
  // instead of explaining the result. It must remain inert.
  const second = fixture("sins-recovery");
  replies.push(
    call("sins_map", design),
    call("diagnostics", { command: "bridge --inspect-mod bridge-packages/sol.scenario" }),
    call("git_diff", {}),
    {
      content:
        "Let me also verify the structure:\n<tool_call>\n<function=mod_archive>\n<parameter=archives>['sol.scenario']</parameter>\n</function>\n</tool_call>",
    },
  );
  const actions = [];
  for await (const e of agentLoop(
    "/goal Create a Sins II single-star map with representative moons",
    second.session,
    {
      workspace: second.workspace,
      tools: allTools,
      client,
      adaptive: true,
      approve: async () => ({ allow: true }),
    },
  )) {
    if (e.type === "tool_start") actions.push(e.name);
  }
  assert.deepEqual(actions, ["sins_map", "diagnostics", "git_diff"]);
  const report = String(second.session.messages.at(-1)?.content);
  assert.match(report, /Static inspection of newly created ZIP/);
  assert.doesNotMatch(report, /tool_call/);
});

test("an exact group list survives tool projection and independent archive inspection", async () => {
  const { session, workspace, files } = fixture("sins-recovery");
  const task =
    "Create a Sins II single-star map with exactly 10 nodes. Include exactly 2 named moons: Blue (Red, Green).";
  const args = {
    ...design,
    bodies: design.bodies.map(({ name, kind, au, count }) => ({ name, kind, au, count })),
  };
  const calls = [
    ["sins_map", args],
    ["sins_map", args],
    ["diagnostics", { command: "bridge --inspect-mod bridge-packages/sol.scenario" }],
    ["git_diff", {}],
  ] as const;
  let index = 0;
  const client = {
    chat: {
      completions: {
        create: async (req: { stream?: boolean }) => {
          if (!req.stream) {
            assert.match(JSON.stringify(req), /Blue \(Red, Green\)/);
            return { choices: [{ finish_reason: "stop", message: { content: '{"pass":true,"reason":"verified"}' } }] };
          }
          if (!index) assert.doesNotMatch(JSON.stringify(req), /Red, Green/);
          if (index === calls.length)
            return [{ choices: [{ delta: { content: "Done" }, finish_reason: "stop" }] }];
          const [name, input] = calls[index++];
          const tool_calls = [
            { id: "call-" + index, index: 0, function: { name, arguments: JSON.stringify(input) } },
          ];
          return [{ choices: [{ delta: { tool_calls }, finish_reason: "tool_calls" }] }];
        },
      },
    },
  } as unknown as OpenAI;
  const approvals: string[] = [];
  for await (const event of agentLoop("/goal " + task, session, {
    tools: allTools,
    workspace,
    client,
    adaptive: true,
    approve: async (req) => {
      approvals.push(req.tool);
      if (req.tool === "sins_map") assert.match(JSON.stringify(req.args), /"moons":\["Red","Green"\]/);
      return { allow: true };
    },
  }))
    if (event.type === "error") assert.fail(event.message);
  assert.equal(session.goal?.status, "complete");
  assert.equal(session.goal?.objective, task);
  assert.equal(session.goal?.artifact?.verified, true);
  assert.deepEqual(approvals, ["sins_map", "diagnostics"]);
  assert.ok(!files.has("bridge-packages/sol-2.scenario"));
  assert.match(session.goal!.evidence, /Moons attached to planets: 2/);
});

test("rebuild Sol Invictus from its complete orbital design and reject stale approvals", async () => {
  const dir = new URL("../examples/modding/sol_invictus/", import.meta.url);
  const original = await readFile(new URL("Sol-Invictus-Full.scenario", dir));
  const source = await readFile(new URL("design.json", dir), "utf8");
  const ctx = fixture("sins-recovery");
  ctx.files.set("template.scenario", original.toString("base64"));
  ctx.files.set("design.json", source);
  const { tool, args } = registry.resolve(
    "sins_rebuild",
    JSON.stringify({ design_file: "design.json", example: "template.scenario", output: "sol.scenario" }),
  );
  const pending = await tool.prepare!(args, ctx);
  ctx.files.set("design.json", source + " ");
  await assert.rejects(pending.execute(), /design changed during approval/);
  assert.ok(!ctx.files.has("bridge-packages/sol.scenario"));
  ctx.files.set("design.json", source);
  const approved = await tool.prepare!(args, ctx);
  await approved.execute();
  const bytes = Buffer.from(ctx.files.get("bridge-packages/sol.scenario")!, "base64");
  assert.deepEqual(bytes, original);
  const report = (await inspectZip(bytes, true)).scenario!;
  assert.ok("connected" in report && report.connected && report.validStarts);
  assert.deepEqual(report.starNames, [":Sol"]);
  assert.equal(report.nodes, 68);
  assert.equal(report.lanes, 73);
  assert.equal(report.orbitingMoons, 30);
  const orbits = report.firstSystemOrbits;
  assert.deepEqual(
    orbits.map((w) => w.name?.slice(1)),
    [
      "Mercury",
      "Venus",
      "Earth",
      "Mars",
      "Asteroid Belt",
      "Ceres",
      "Jupiter",
      "Saturn",
      "Uranus",
      "Neptune",
      "Pluto",
      "Haumea",
      "Kuiper Belt",
      "Makemake",
      "Eris",
    ],
  );
  assert.deepEqual(
    orbits.map((w) => w.moons ?? 0),
    [0, 0, 1, 2, 0, 0, 4, 6, 5, 3, 5, 2, 0, 1, 1],
  );
  assert.deepEqual(
    orbits.filter((w) => w.count).map((w) => w.count),
    [12, 12],
  );
  assert.deepEqual(
    orbits.filter((w) => w.player !== undefined).map((w) => w.name),
    [":Earth", ":Mars"],
  );
  const edited = JSON.parse(source);
  edited.homes = ["Earth", "Neptune"];
  ctx.files.set("design.json", JSON.stringify(edited));
  const revised = await tool.prepare!(args, ctx);
  assert.match(revised.preview, /sol-2\.scenario/);
  assert.match(revised.preview, /"name":":Neptune".*"player":1/);
  assert.match(revised.preview, /"orbitingMoons": 30/);
  assert.equal(ctx.files.get("bridge-packages/sol.scenario"), original.toString("base64"));
});
