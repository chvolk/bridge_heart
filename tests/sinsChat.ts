import { readFile, opendir, lstat } from "node:fs/promises";
import path from "node:path";
import { runInteractive } from "../src/interactive.js";
import { createSession } from "../src/agent/loop.js";
import { detectServer } from "../src/api/client.js";
import { getSystemPrompt } from "../src/prompt/system.js";
import { allTools } from "../src/tools/index.js";
import { inside, sensitive } from "../src/tools/scope.js";
import type { Workspace } from "../src/tools/files.js";
import { inspectZip } from "../src/tools/modArchives.js";

// Snapshot only top-level regular map and JSON inputs, before starting the model.
// All model-selected paths below this point are Map keys, never OS paths.
const directory = process.argv[2];
if (!directory) throw Error("Supply a directory of example maps");
const root = path.resolve("/bridge-sandbox/Old Sins");
const data = new Map<string, Buffer>();
for await (const item of await opendir(directory)) {
  if (!item.isFile() || sensitive(item.name) || !/\.(scenario|json)$/i.test(item.name)) continue;
  const info = await lstat(path.join(directory, item.name));
  if (!info.isFile() || info.size > 2000000 || info.nlink !== 1) continue;
  const b = await readFile(path.join(directory, item.name));
  if (b.length <= 2000000) data.set(path.join(root, item.name), b);
}
// Keep occupied output names without exposing their contents.
const outputs = path.join(directory, "bridge-packages");
const out = await lstat(outputs).catch((e: NodeJS.ErrnoException) => {
  if (e.code !== "ENOENT") throw e;
});
if (out?.isDirectory() && !out.isSymbolicLink()) {
  for await (const item of await opendir(outputs))
    if (/\.scenario$/i.test(item.name) && !sensitive(item.name))
      data.set(path.join(root, "bridge-packages", item.name), Buffer.alloc(0));
}
const original = new Set(data.keys());
function key(p: string) {
  if (!inside(root, p) || sensitive(path.relative(root, p))) throw Error("Outside virtual project");
  return p;
}
const workspace: Workspace = {
  async list() {
    return [...data.keys()].map((p) => path.relative(root, p).replaceAll("\\", "/"));
  },
  async read(p) {
    const b = data.get(key(p));
    return !b || b.includes(0) ? null : b.toString();
  },
  async readBinary(p) {
    return data.get(key(p)) ?? null;
  },
  async createBinary(p, b) {
    if (
      path.dirname(p) !== path.join(root, "bridge-packages") ||
      !p.endsWith(".scenario") ||
      data.has(key(p)) ||
      b.length > 1000000
    )
      throw Error("Use a new .scenario package name");
    data.set(p, Buffer.from(b));
  },
  async publish(p, before, after) {
    if (original.has(key(p)) || !p.endsWith(".json") || Buffer.byteLength(after) > 500000)
      throw Error("Use a fresh JSON file in a new subfolder. Original inputs are read-only.");
    if ((data.get(p)?.toString() ?? null) !== before) throw Error("Stale virtual file");
    data.set(p, Buffer.from(after));
  },
};
const server = await detectServer(process.env.BH_MODEL);
const reset = () =>
  Object.assign(createSession(server.model, server.contextWindow, getSystemPrompt(root)), {
    root,
    cwd: root,
  });
const session = reset();
const allowed = new Set([
  "glob",
  "file_read",
  "file_write",
  "file_edit",
  "multi_edit",
  "apply_patch",
  "range_edit",
  "mod_archive",
  "sins_map",
  "sins_rebuild",
  "sins_examples",
  "mod_package",
  "todo_write",
  "calculate",
  "git_diff",
  "diagnostics",
  "shell",
]);
// Keep the design paired with the approved export so a later revision
// can reproduce the full chart without asking the model to recreate it.
const designs = new Map<string, Buffer>();
const tools = allTools
  .filter((t) => allowed.has(t.name))
  .map((tool) => {
    if (tool.name !== "sins_map" || !tool.prepare) return tool;
    const prepare = tool.prepare;
    return {
      ...tool,
      prepare: async (...args: Parameters<typeof prepare>) => {
        const plan = await prepare(...args);
        return {
          ...plan,
          async execute() {
            const result = await plan.execute();
            const file = result.edited?.[0];
            if (file && !result.isError) designs.set(file, Buffer.from(JSON.stringify(args[0])));
            return result;
          },
        };
      },
    };
  });
console.log(
  "Sandbox: " + data.size + " read-only examples. In-memory edits only. Host shell and web access disabled.",
);
if (process.argv.includes("--print-package"))
  process.once("exit", () => {
    if (session.goal?.status !== "complete") return;
    for (const file of Object.keys(session.packages ?? {})) {
      const b = data.get(file);
      if (!b || b.length > 32000) continue;
      console.log("STARTZIP");
      for (const chunk of b.toString("base64").match(/.{1,56}/g) ?? []) console.log("B64 " + chunk);
      console.log("ENDZIP");
      const design = designs.get(file);
      if (design && process.argv.includes("--print-design"))
        for (const chunk of design.toString("base64").match(/.{1,56}/g) ?? []) console.log("SRC " + chunk);
    }
  });
runInteractive(session, {
  tools,
  workspace,
  reset,
  maxTurns: 48,
  async checkpoint(s) {
    if (!s.active && s.goal?.status === "complete") {
      for (const file of Object.keys(s.packages ?? {})) {
        const b = data.get(file)!;
        const result = await inspectZip(b, true);
        process.stderr.write("\nVerified sandbox output " + JSON.stringify(result.scenario) + "\n");
      }
    }
  },
});
