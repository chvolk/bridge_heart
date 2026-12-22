import { parseCosmoteer } from "./cosmoteer.js";
import path from "node:path";
import lua from "luaparse";
import semver from "semver";
import { z } from "zod";
import { guard, inside } from "./scope.js";
import { disk, version } from "./files.js";
import type { Tool, ToolContext } from "./types.js";

const id = z.string().regex(/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,99}$/);
const constraint = z.union([z.string().max(160), z.array(z.string().max(160)).min(1).max(20)]);
const dependencyMap = z.record(id, constraint);
const fabric = z.object({
  schemaVersion: z.literal(1),
  id: z.string().regex(/^[a-z][a-z0-9_-]{1,63}$/),
  version: z.string().trim().min(1).max(120),
  depends: dependencyMap.default({}),
  breaks: dependencyMap.default({}),
  recommends: dependencyMap.default({}),
  conflicts: dependencyMap.default({}),
  environment: z.enum(["client", "server", "*"]).default("*"),
});
type Deps = Record<string, string | string[]>;
export interface ModManifest {
  format: "fabric" | "luanti" | "ini" | "cosmoteer";
  id: string;
  version?: string;
  requires: Deps;
  optional: Deps;
  breaks: Deps;
  conflicts: Deps;
  environment?: string;
}
export function parseModManifest(name: string, text: string): ModManifest {
  if (text.length > 200000) throw Error("Manifest too large");
  const base = path.basename(name).toLowerCase();
  text = text.replace(/^\uFEFF/, "");
  if (base === "mod.rules") return parseCosmoteer(text);
  if (base === "fabric.mod.json") {
    const meta = fabric.parse(JSON.parse(text));
    return {
      format: "fabric",
      id: meta.id,
      version: meta.version,
      requires: meta.depends,
      optional: meta.recommends,
      breaks: meta.breaks,
      conflicts: meta.conflicts,
      environment: meta.environment,
    };
  }
  const legacy = base === "mod.ini";
  if (!legacy && base !== "mod.conf") throw Error("Use fabric.mod.json, mod.conf, mod.rules, or mod.ini");
  const fields = new Map<string, string>();
  let section = "";
  for (const line of text.split(/\r\n?|\n/)) {
    const s = line.trim();
    if (!s || /^[#;]/.test(s)) continue;
    if (legacy && s.startsWith("[")) {
      section = s.toLowerCase();
      continue;
    }
    if (legacy && section !== "[mod]") continue;
    const i = s.indexOf("=");
    if (i < 1) throw Error("Expected key = value");
    const key = s.slice(0, i).trim().toLowerCase();
    if (
      !legacy &&
      /^(?:requires?|dependencies|depends_on|optional|optional_dependencies|optional-depends|optional_requires)$/.test(
        key,
      )
    )
      throw Error(
        "Unknown Luanti field " + key + ". Use depends and optional_depends with comma-separated names.",
      );
    if (fields.has(key)) throw Error("Duplicate field " + key);
    fields.set(key, s.slice(i + 1).trim());
  }
  const key = legacy ? "id" : "name";
  const check = (v: string) =>
    legacy
      ? id.parse(v)
      : z
          .string()
          .regex(/^[a-z0-9_]+$/)
          .parse(v);
  const modId = check(fields.get(key) ?? "");
  const deps = (key: string) =>
    Object.fromEntries(
      (fields.get(key) ?? "")
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean)
        .map((k) => [check(k), "*"]),
    );
  const required = deps("depends"),
    optional = deps("optional_depends");
  if (Object.keys(required).some((k) => Object.hasOwn(optional, k)))
    throw Error("A dependency cannot be both required and optional");
  return {
    format: legacy ? "ini" : "luanti",
    id: modId,
    version: fields.get("version"),
    requires: required,
    optional,
    breaks: legacy ? deps("breaks") : {},
    conflicts: {},
  };
}
export function analyzeMods(mods: ModManifest[], installed: Record<string, string> = {}) {
  const issues: string[] = [],
    warnings: string[] = [],
    order: string[] = [];
  const byId = new Map<string, ModManifest>();
  if (new Set(mods.map((m) => m.format)).size > 1) throw Error("Analyze each mod loader separately");
  for (const m of mods) {
    if (byId.has(m.id) || Object.hasOwn(installed, m.id)) issues.push("Duplicate mod " + m.id);
    byId.set(m.id, m);
  }
  const edges = new Map<string, Set<string>>();
  for (const m of mods) {
    const needs = new Set<string>();
    edges.set(m.id, needs);
    for (const kind of ["requires", "optional", "breaks", "conflicts"] as const) {
      for (const [dep, raw] of Object.entries(m[kind])) {
        const present = byId.has(dep) || Object.hasOwn(installed, dep);
        if (!present) {
          if (kind === "requires") issues.push(m.id + " missing " + dep);
          continue;
        }
        const current =
          byId.get(dep)?.version ?? (Object.hasOwn(installed, dep) ? installed[dep] : undefined);
        const ranges = typeof raw === "string" ? [raw] : raw;
        const supported =
          current && semver.valid(current) && ranges.every((r) => r.trim() && semver.validRange(r));
        const matches = ranges.includes("*")
          ? true
          : supported
            ? ranges.some((r) => semver.satisfies(current!, r))
            : undefined;
        const label =
          m.id +
          " " +
          kind +
          " " +
          dep +
          " " +
          ranges.join(" or ") +
          " (found " +
          (current ?? "unknown version") +
          ")";
        if (matches === undefined) warnings.push("Check loader-specific constraint: " + label);
        if (kind === "breaks" && matches) issues.push(label);
        if (kind === "conflicts" && matches) warnings.push(label);
        if (kind === "optional" || kind === "requires") {
          if (matches === false) (kind === "requires" ? issues : warnings).push(label);
          if (byId.has(dep) && (kind === "requires" || m.format !== "fabric")) needs.add(dep);
        }
      }
    }
  }
  const active = new Set<string>(),
    done = new Set<string>();
  function visit(k: string, trail: string[]) {
    if (done.has(k)) return;
    if (active.has(k)) {
      issues.push("Dependency cycle: " + [...trail, k].join(" -> "));
      return;
    }
    active.add(k);
    for (const target of [...(edges.get(k) ?? [])].sort()) visit(target, [...trail, k]);
    active.delete(k);
    done.add(k);
    order.push(k);
  }
  for (const k of [...byId.keys()].sort()) visit(k, []);
  return { issues, warnings, dependencyOrder: issues.length ? [] : order };
}

export async function readModText(ctx: ToolContext, name: string) {
  ctx.signal?.throwIfAborted();
  const file = path.resolve(ctx.session.cwd, name);
  if (ctx.workspace === disk) await guard(ctx.session.root, file);
  else if (!inside(ctx.session.root, file)) throw Error("Outside virtual project");
  const text = await ctx.workspace.read(file);
  if (text === null) throw Error("Missing " + name);
  if (text.length > 500000) throw Error("Mod source too large");
  return text;
}
export const modCheck: Tool = {
  name: "mod_check",
  access: "read",
  description:
    "Read Cosmoteer mod.rules (literal Overrides subset, ship grid dimensions), Fabric schema 1 fabric.mod.json, Luanti mod.conf (name, depends and optional_depends as separate key = value lines) or generic [mod] mod.ini, one loader per call. Report missing dependencies, duplicate IDs, cycles, known conflicts and dependency-first order. Pass supplied installed versions by ID. Syntax-check optional Lua 5.1 script paths without running them. No game execution.",
  parameters: {
    type: "object",
    properties: {
      manifests: { type: "array", minItems: 1, maxItems: 64, uniqueItems: true, items: { type: "string" } },
      installed: {
        type: "object",
        maxProperties: 128,
        additionalProperties: { type: "string", maxLength: 120 },
      },
      lua: { type: "array", uniqueItems: true, maxItems: 12, items: { type: "string" } },
    },
    required: ["manifests"],
  },
  async call(args, ctx) {
    const mods = [],
      scripts = [];
    for (const name of args.manifests as string[]) {
      const text = await readModText(ctx, name);
      try {
        mods.push(parseModManifest(name, text));
      } catch (e) {
        throw Error(name + ": " + String(e).slice(0, 600));
      }
    }
    for (const name of (args.lua as string[]) ?? []) {
      const text = await readModText(ctx, name);
      try {
        lua.parse(text, { luaVersion: "5.1" });
        scripts.push({ name, sha256: version(text) });
      } catch (e) {
        throw Error(name + ": " + String(e).slice(0, 300));
      }
    }
    const analysis = analyzeMods(mods, args.installed as Record<string, string> | undefined);
    return { isError: !!analysis.issues.length, content: JSON.stringify({ ...analysis, mods, scripts }) };
  },
};

// Keep existing line delimiters, key spelling, assignment whitespace and comments.
export function editIni(text: string, section: string, values: Record<string, string>) {
  const folded = section.trim().toLowerCase();
  const updates = new Map<string, string>();
  for (const [key, value] of Object.entries(values)) {
    if (
      !/^[a-zA-Z0-9_. -]{1,80}$/.test(key) ||
      !key.trim() ||
      /[\r\n\0;#]/.test(value) ||
      typeof value !== "string"
    )
      throw Error("Use plain single-line keys and values");
    const k = key.trim().toLowerCase();
    if (updates.has(k)) throw Error("Duplicate requested key " + key);
    updates.set(k, value);
  }
  const segments = text.split(/(\r\n|\r|\n)/);
  const changed = new Set<string>();
  let selected = false,
    count = 0;
  for (let i = 0; i < segments.length; i += 2) {
    const line = segments[i];
    const header = /^\s*\[([^\]]+)\]\s*(?:[#;].*)?$/.exec(line);
    if (header) {
      selected = header[1].trim().toLowerCase() === folded;
      if (selected && ++count > 1) throw Error("Duplicate section " + section);
      continue;
    }
    if (!selected || /^\s*[;#]/.test(line)) continue;
    if (/^\s*\[/.test(line)) throw Error("Malformed section header");
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim().toLowerCase();
    if (!updates.has(key)) continue;
    if (changed.has(key)) throw Error("Ambiguous key " + key);
    const rest = line.slice(eq + 1);
    const m = /^(\s*)("[^"]*"|'[^']*'|[^;#'"]*?)(\s*(?:[;#].*)?)$/.exec(rest);
    if (!m) throw Error("Unsupported quoted value for " + key);
    const quote = /^['"]/.test(m[2]) ? m[2][0] : "";
    const value = updates.get(key)!;
    if (quote && value.includes(quote)) throw Error("Embedded quotes require an exact edit");
    segments[i] = line.slice(0, eq + 1) + m[1] + quote + value + quote + m[3];
    changed.add(key);
  }
  if (!count) throw Error("Missing section " + section);
  for (const key of updates.keys()) if (!changed.has(key)) throw Error("Missing key " + key);
  return segments.join("");
}
export const modIni: Tool = {
  name: "mod_ini",
  access: "write",
  effect: "edit",
  needsApproval: true,
  description:
    "After file_read, replace existing settings in one section of an ASCII/UTF-8 INI or CFG. Use string values. Preserve comments, quotes, formatting and other sections. Refuse missing or ambiguous keys.",
  parameters: {
    type: "object",
    properties: {
      file_path: { type: "string", pattern: "\\.([iI][nN][iI]|[cC][fF][gG])$" },
      section: { type: "string", minLength: 1, maxLength: 100 },
      values: {
        type: "object",
        minProperties: 1,
        maxProperties: 40,
        additionalProperties: { type: "string", maxLength: 500 },
      },
    },
    required: ["file_path", "section", "values"],
  },
  async prepare(a, ctx) {
    const name = String(a.file_path);
    if (!/\.(ini|cfg)$/i.test(name)) throw Error("Expected INI or CFG");
    const text = await readModText(ctx, name);
    const content = editIni(text, String(a.section), a.values as Record<string, string>);
    const { fileWriteTool } = await import("./files.js");
    return fileWriteTool.prepare!({ file_path: name, content }, ctx);
  },
  async call() {
    throw Error("Prepared approval required");
  },
};
