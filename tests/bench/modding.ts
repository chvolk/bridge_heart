import { solCase, solReference, orbitCase, orbitReference } from "./sins.js";
import { readFileSync } from "node:fs";
import type { Scenario } from "./cases.js";
import { isDeepStrictEqual } from "node:util";
import lua from "luaparse";
import { buildPackage } from "../../src/tools/modArchives.js";

const yard = readFileSync(new URL("../../examples/modding/pocket_yard/mod.rules", import.meta.url), "utf8");
const finalFabric = {
  schemaVersion: 1,
  id: "river_guide",
  version: "1.4.2",
  environment: "client",
  depends: { minecraft: "1.21.1", fabricloader: ">=0.16.0", river_core: ">=2.0.0" },
  entrypoints: { client: ["demo.RiverGuide"] },
};
const oldFabric = {
  ...finalFabric,
  environment: "*",
  depends: { ...finalFabric.depends, minecraft: "1.20.1", river_core: ">=1.0.0" },
};
const ini =
  "; preserve this file\r\n[video]\r\nWidth = 640\r\nHeight = 480\r\nFullscreen = 0\r\n[menu]\r\nWidth = 640\r\nHeight = 480\r\n";
const config = "name = glint_tools\ndepends = stone_core\noptional_depends = dye\n";
const item =
  'core.register_craftitem("glint_tools:shard", {description = "Glint Shard", inventory_image = "glint_shard.png", stack_max = 16})\n';
const cfg = 'seta r_gamma "1.2"\n',
  notice = "Original fixture for Bridge.\n";
const checks = {
  examples: { format: "true" },
  challenge: { behavior: "true" },
  heldOut: { preservation: "true" },
};
const pak = "bridge-packages/bright.pak",
  wad = "bridge-packages/hello.wad";
export const modReferences = new Map<string, Record<string, string>>([
  [solCase.id, solReference],
  [orbitCase.id, orbitReference],
  ["cosmoteer-yard", { "mod.rules": yard }],
  ["fabric-update", { "fabric.mod.json": JSON.stringify(finalFabric) }],
  ["luanti-item", { "mod.conf": config, "init.lua": item }],
  ["legacy-video", { "display.ini": ini.replace("640", "1280").replace("480", "720") }],
  [
    "pak-release",
    {
      [pak]: buildPackage("pak", [
        { name: "cfg/bright.cfg", data: Buffer.from(cfg) },
        { name: "readme.txt", data: Buffer.from(notice) },
      ]).toString("base64"),
    },
  ],
  [
    "wad-release",
    { [wad]: buildPackage("wad", [{ name: "BRNOTE", data: Buffer.from(notice) }]).toString("base64") },
  ],
  ["mod-order", { "order.json": JSON.stringify(["terrain", "stream", "delta"]) }],
]);

// Independent byte reader for the two synthetic package cases. Never load an
// executable or evaluate an archive member as code.
function packageJudge(files: ReadonlyMap<string, string>, isPak: boolean, stage: string) {
  const b = Buffer.from(files.get(isPak ? pak : wad) ?? "", "base64");
  const names = isPak ? ["cfg/bright.cfg", "readme.txt"] : ["BRNOTE"];
  if (b.length < 12 || b.subarray(0, 4).toString() !== (isPak ? "PACK" : "PWAD"))
    return ["Missing or invalid package header"];
  const offset = b.readUInt32LE(isPak ? 4 : 8);
  const count = isPak ? b.readUInt32LE(8) / 64 : b.readUInt32LE(4);
  if (count !== names.length || offset + count * (isPak ? 64 : 16) !== b.length)
    return ["Wrong package directory size"];
  if (stage === "examples") return [];
  for (let i = 0; i < names.length; i++) {
    const p = offset + i * (isPak ? 64 : 16);
    const name = b.toString("latin1", p + (isPak ? 0 : 8), p + (isPak ? 56 : 16)).replace(/\0+$/, "");
    if (name !== names[i]) return ["Wrong entry " + i];
    const start = b.readUInt32LE(p + (isPak ? 56 : 0)),
      size = b.readUInt32LE(p + (isPak ? 60 : 4));
    if (
      stage === "heldOut" &&
      (start < 12 ||
        start + size > offset ||
        b.toString("utf8", start, start + size) !== (isPak && i === 0 ? cfg : notice))
    )
      return ["Entry bytes or offsets changed"];
  }
  return [];
}

export const modCases: Scenario[] = [
  solCase,
  orbitCase,
  {
    id: "fabric-update",
    ...checks,
    task: "Update the Fabric mod manifest fabric.mod.json for Minecraft exactly 1.21.1 and river_core >=2.0.0. Mark the mod client-only. Preserve all other values including its own version. Validate using mod_check with installed minecraft 1.21.1, river_core 2.1.0 and fabricloader 0.16.1.",
    initial: { "fabric.mod.json": JSON.stringify(oldFabric, null, 2) },
    writable: ["fabric.mod.json"],
    async evaluate(files, stage) {
      try {
        const doc = JSON.parse(files.get("fabric.mod.json")!);
        if (doc.schemaVersion !== 1 || doc.environment !== "client") return ["Set the v1 client environment"];
        if (stage !== "examples" && !isDeepStrictEqual(doc.depends, finalFabric.depends))
          return ["Check the requested dependencies and preserve fabricloader"];
        if (stage === "heldOut" && !isDeepStrictEqual(doc, finalFabric))
          return ["Unrelated metadata changed"];
        return [];
      } catch {
        return ["Invalid Fabric JSON"];
      }
    },
  },
  {
    id: "luanti-item",
    ...checks,
    task: "Create a Luanti mod with mod.conf and init.lua. Name it glint_tools and require stone_core, with optional dye. Write exactly one top-level core.register_craftitem call in init.lua with literal name glint_tools:shard and a table containing description Glint Shard, inventory_image glint_shard.png (supplied by stone_core), and numeric stack_max 16. No other statements. Use mod_check for Lua syntax and dependencies with stone_core 1.0.0 installed.",
    initial: {},
    writable: ["mod.conf", "init.lua"],
    async evaluate(files, stage) {
      const conf = files.get("mod.conf") ?? "";
      for (const [key, value] of [
        ["name", "glint_tools"],
        ["depends", "stone_core"],
        ["optional_depends", "dye"],
      ]) {
        const settings = conf.split(/\r?\n/).filter((s) => s.split("=")[0].trim() === key);
        if (settings.length !== 1 || settings[0].split("=").slice(1).join("=").trim() !== value)
          return [
            "Check the " +
              key +
              " line in mod.conf. Use one flat key = value line for each dependency group.",
          ];
      }
      try {
        const program = lua.parse(files.get("init.lua") ?? "", {
          luaVersion: "5.1",
          encodingMode: "x-user-defined",
        });
        const stmt = program.body[0];
        if (
          program.body.length !== 1 ||
          stmt?.type !== "CallStatement" ||
          stmt.expression.type !== "CallExpression"
        )
          return ["Expected one registration call"];
        const { base, arguments: args } = stmt.expression;
        if (
          base.type !== "MemberExpression" ||
          base.indexer !== "." ||
          base.base.type !== "Identifier" ||
          base.base.name !== "core" ||
          base.identifier.name !== "register_craftitem" ||
          args[0]?.type !== "StringLiteral" ||
          args[0].value !== "glint_tools:shard"
        )
          return ["Check the registration function and item namespace"];
        if (stage === "examples") return [];
        if (args.length !== 2 || args[1].type !== "TableConstructorExpression")
          return ["Expected item definition table"];
        const fields = new Map<string, unknown>();
        for (const f of args[1].fields) {
          if (
            f.type !== "TableKeyString" ||
            fields.has(f.key.name) ||
            !["StringLiteral", "NumericLiteral"].includes(f.value.type)
          )
            return ["Use unique literal definition fields"];
          fields.set(f.key.name, "value" in f.value ? f.value.value : null);
        }
        if (
          fields.get("description") !== "Glint Shard" ||
          fields.get("inventory_image") !== "glint_shard.png"
        )
          return ["Item metadata mismatch"];
        return stage === "heldOut" && fields.get("stack_max") !== 16 ? ["Stack limit mismatch"] : [];
      } catch {
        return ["Lua syntax error"];
      }
    },
  },
  {
    id: "legacy-video",
    ...checks,
    task: "Update legacy game mod display.ini. Only in [video], set Width to 1280 and Height to 720. Preserve all other bytes, section layout, spacing, comments and CRLF endings.",
    initial: { "display.ini": ini },
    writable: ["display.ini"],
    async evaluate(files, stage) {
      const s = files.get("display.ini") ?? "";
      if (!s.includes("[video]\r\nWidth = 1280\r\nHeight = 720\r\n"))
        return ["Check the video section and CRLF"];
      if (stage !== "examples" && !s.endsWith("[menu]\r\nWidth = 640\r\nHeight = 480\r\n"))
        return ["Menu dimensions must stay unchanged"];
      return stage === "heldOut" && s !== ini.replace("640", "1280").replace("480", "720")
        ? ["Unrelated bytes changed"]
        : [];
    },
  },
  {
    id: "pak-release",
    ...checks,
    task: "Package a legacy Quake mod with mod_package, output filename bright.pak. Include bright.cfg as cfg/bright.cfg then notes.txt as readme.txt in this order. Verify with mod_archive on bridge-packages/bright.pak. Do not modify source files.",
    initial: { "bright.cfg": cfg, "notes.txt": notice },
    writable: [pak],
    async evaluate(files, stage) {
      return packageJudge(files, true, stage);
    },
  },
  {
    id: "wad-release",
    ...checks,
    task: "Build an original Doom PWAD data package with mod_package. Use filename hello.wad containing only notes.txt under lump name BRNOTE. Verify with mod_archive on bridge-packages/hello.wad. No game assets required.",
    initial: { "notes.txt": notice },
    writable: [wad],
    async evaluate(files, stage) {
      return packageJudge(files, false, stage);
    },
  },
  {
    id: "mod-order",
    ...checks,
    task: "Determine the dependency-first mod order from three generic [mod] INI manifests with mod_check. Write order.json as a JSON array of mod IDs, dependencies first, with each ID exactly once. Preserve all manifests.",
    initial: {
      "a/mod.ini": "[mod]\nid=delta\ndepends=stream",
      "b/mod.ini": "[mod]\nid=terrain",
      "c/mod.ini": "[mod]\nid=stream\ndepends=terrain",
    },
    writable: ["order.json"],
    async evaluate(files, stage) {
      try {
        const ids = JSON.parse(files.get("order.json") ?? "");
        if (!Array.isArray(ids) || ids.length !== 3) return ["Expected three IDs"];
        if (stage !== "examples" && ids.indexOf("terrain") >= ids.indexOf("stream"))
          return ["Load dependencies first"];
        return stage === "heldOut" && !isDeepStrictEqual(ids, ["terrain", "stream", "delta"])
          ? ["Incorrect load order"]
          : [];
      } catch {
        return ["Invalid load order JSON"];
      }
    },
  },
  {
    id: "cosmoteer-yard",
    ...checks,
    task: "Repair the Cosmoteer Pocket Yard mod for 0.30.5a. Only edit the four MaxBorders integers in mod.rules to make the build grid 80 wide and 80 high centered at the origin. Preserve every other byte including metadata. Verify this file with mod_check before diagnostics.",
    initial: {
      "mod.rules": yard
        .replace("Left = -40", "Left = -60")
        .replace("Right = 40", "Right = 60")
        .replace("Top = -40", "Top = -60")
        .replace("Bottom = 40", "Bottom = 60"),
    },
    writable: ["mod.rules"],
    async evaluate(files, stage) {
      const file = files.get("mod.rules") ?? "";
      if (!/Left = -40\s+Right = 40/.test(file)) return ["Check horizontal bounds"];
      if (stage !== "examples" && !/Top = -40\s+Bottom = 40/.test(file)) return ["Check vertical bounds"];
      return stage === "heldOut" && file !== yard ? ["Unrelated bytes changed"] : [];
    },
  },
];
