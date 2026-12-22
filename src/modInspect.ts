import path from "node:path";
import { createSession } from "./agent/loop.js";
import { disk } from "./tools/files.js";
import { modCheck } from "./tools/mods.js";
import { modArchive } from "./tools/modArchives.js";
import { ToolRegistry } from "./tools/registry.js";

// Use the same scoped readers and validators as the agent. Do not initialize
// the model, project instructions, provider processes or session persistence.
export async function inspectMods(files: string[], versions: string[], root = process.cwd()) {
  const archives: string[] = [],
    manifests: string[] = [],
    lua: string[] = [];
  const installed: Record<string, string> = Object.create(null);
  for (const pair of versions) {
    const match = /^([a-zA-Z0-9_][a-zA-Z0-9_.-]{0,99})=([^\s=]{1,120})$/.exec(pair);
    if (!match || Object.hasOwn(installed, match[1]))
      throw Error("Use --installed-mod id=version once per dependency");
    installed[match[1]] = match[2];
  }
  for (const name of files) {
    const base = path.basename(name).toLowerCase();
    if (["mod.rules", "mod.conf", "mod.ini", "fabric.mod.json"].includes(base)) manifests.push(name);
    else if (base.endsWith(".lua")) lua.push(name);
    else if (/\.(pak|wad|pk3|zip|jar|scenario)$/.test(base)) archives.push(name);
    else throw Error("Expected a supported mod manifest, Lua source or archive");
  }
  if (!manifests.length && (versions.length || lua.length || !archives.length))
    throw Error("Include a manifest with --inspect-mod to check dependencies or Lua");
  const session = createSession("offline", 8192, "Static mod inspection");
  session.root = session.cwd = path.resolve(root);
  const registry = new ToolRegistry([modCheck, modArchive]);
  const result: Record<string, unknown> = {};
  let failed = false;
  const run = async (name: string, params: object) => {
    const { tool, args } = registry.resolve(name, JSON.stringify(params));
    const report = await tool.call(args, { session, workspace: disk });
    failed ||= !!report.isError;
    result[name] = JSON.parse(report.content);
  };
  if (manifests.length) await run("mod_check", { manifests, installed, lua });
  if (archives.length) await run("mod_archive", { archives });
  return { result, failed };
}
