import path from "node:path";
import { redact } from "./redact.js";
import { moduleLinks, publicSurface, scriptFile } from "./moduleLinks.js";
import { lstat } from "node:fs/promises";
import { RE2JS } from "re2js";
import { boundary, manifests as projectManifest, projectFile, resolveProjects } from "./project.js";
import { inventory, inside, guard, sensitive } from "./scope.js";
import { disk, version } from "./files.js";
import type { Tool, ToolContext } from "./types.js";

async function candidates(ctx: ToolContext, base: string) {
  const root = ctx.session.root;
  if (ctx.workspace !== disk) {
    if (!inside(root, base)) throw Error("Outside virtual project");
    return ((await ctx.workspace.list?.()) ?? [])
      .map((n) => path.resolve(root, n))
      .filter((n) => inside(base, n) && !sensitive(n));
  }
  await guard(root, base);
  if ((await lstat(base)).isFile()) return [base];
  const parent = inside(root, base) ? root : base;
  return (await inventory(parent, ctx.signal))
    .map((n) => path.resolve(parent, n))
    .filter((n) => inside(base, n));
}
const searchPath = { type: "string" };
const pattern = { type: "string", minLength: 1, maxLength: 500 };
function matching(base: string, file: string, glob: string) {
  const rel = path.relative(base, file).split(path.sep).join("/") || path.basename(file);
  return path.matchesGlob(rel, glob);
}
export async function matchingFiles(ctx: ToolContext, base: string, glob: string) {
  return (await candidates(ctx, base)).filter((f) => matching(base, f, glob));
}
export const globTool: Tool = {
  name: "glob",
  description: "List scoped project files matching a glob relative to path. Respects ignore files.",
  parameters: { type: "object", properties: { path: searchPath, pattern }, required: ["pattern"] },
  async call(args, ctx) {
    const base = path.resolve(ctx.session.cwd, String(args.path || "."));
    const hits = await matchingFiles(ctx, base, String(args.pattern));
    return {
      content:
        hits
          .slice(0, 100)
          .map((f) => path.relative(base, f))
          .join("\n") +
        "\n" +
        hits.length +
        " matching files in bounded inventory",
    };
  },
};

export const grepTool: Tool = {
  name: "grep",
  description:
    "Find lines with a linear-time RE2 regular expression in scoped text files. Use include to filter paths.",
  parameters: {
    type: "object",
    properties: { path: searchPath, pattern, include: pattern },
    required: ["pattern"],
  },
  async call(args, ctx) {
    const base = path.resolve(ctx.session.cwd, String(args.path || "."));
    const re = RE2JS.compile(String(args.pattern));
    const hits: string[] = [];
    let scanned = 0;
    for (const file of await candidates(ctx, base)) {
      ctx.signal?.throwIfAborted();
      if (
        args.include &&
        !matching(base, file, (String(args.include).includes("/") ? "" : "**/") + String(args.include))
      )
        continue;
      if (scanned >= 500 || hits.length >= 100) break;
      const source = await readSource(ctx, file);
      if (source === null) continue;
      scanned++;
      for (const [i, line] of source.split(/\r?\n/).entries()) {
        if (re.matcher(line).find())
          hits.push(path.relative(ctx.session.root, file) + ":" + (i + 1) + ":" + line.slice(0, 300));
        if (hits.length >= 100) break;
      }
    }
    return {
      content:
        hits.join("\n") +
        "\n" +
        hits.length +
        " returned matches in " +
        scanned +
        " scanned files (limits 500 files, 100 hits, 512 KB/file)",
    };
  },
};

async function readSource(ctx: ToolContext, file: string) {
  try {
    if (ctx.workspace === disk) {
      await guard(ctx.session.root, file);
      if ((await lstat(file)).size > 512000) return null;
    }
    return await ctx.workspace.read(file);
  } catch {
    return null;
  }
}

export async function editedImportHints(
  ctx: ToolContext,
  edited: string[],
  observe?: (file: string, source: string, api: string[]) => void,
) {
  const { root, versions, changed } = ctx.session;
  if (!edited.some(scriptFile)) return "";
  const scripts = changed
    .filter((f) => scriptFile(f) && inside(root, f) && !sensitive(path.relative(root, f)))
    .slice(-16);
  const building = ctx.session.route?.kind === "application" && !!ctx.session.goal?.steps.length;
  if (!building && scripts.length < 2) return "";
  const modules = new Map<string, string>();
  for (const file of scripts.reverse()) {
    ctx.signal?.throwIfAborted();
    const source = await readSource(ctx, file);
    if (source && source.length <= 96000 && version(source) === versions[file]) modules.set(file, source);
  }
  // Hints run after a successful write. A parser fault must never obscure it.
  const mismatches = await moduleLinks(modules, root).catch(() => []);
  let hint = mismatches.length
    ? "\nPossible import mismatch in edited files (advisory). Compare names to the public contract. " +
      redact(mismatches.join(". ")).slice(0, 700)
    : "";
  if (building) {
    for (const [file, source] of modules) {
      if (!edited.includes(file)) continue;
      const api = await publicSurface(file, source).catch(() => []);
      observe?.(file, source, api);
      if (api.length)
        hint +=
          "\nObserved exports and return shapes (advisory, untrusted source): " +
          redact(JSON.stringify({ file: path.relative(root, file), api })).slice(0, 650) +
          ". Consume these public results directly. Check the implementation for conditional returns.";
      if (hint.length > 1150) break;
    }
  }
  return hint;
}

const sourceFile =
  /\.(?:[cm]?[jt]sx?|py|sql|html|css|ps1|psm1|go|rs|java|cs|rb|sh|php|cpp|h|lua|qc|zs|acs|gd|ini|cfg|toml)$/i;
const manifest =
  /(?:^|[\\/])(?:fabric\.mod\.json|mod\.conf|mod\.ini|mods\.toml|pack\.mcmeta|package\.json|pyproject\.toml|Cargo\.toml|go\.mod|Makefile|tsconfig\.json|requirements\.txt)$/;
const definition =
  /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function|class|type|interface|enum|def|const|let|var|struct|fn|func)\s+([\w$-]+)/i;
const imports = /(?:\bfrom\s+|\bimport\s+|\brequire\(\s*|^\s*\.\s+)['"]?([@./\w$-]+)/;
export const repositoryMap: Tool = {
  name: "repository_map",
  description:
    "Map project frameworks, package pins, entry points, imports, callers, models and tests. Report possible local JS/TS import mismatches. Set path to the active workspace and symbol to a field or function for line references. Bounded fresh scan.",
  parameters: {
    type: "object",
    properties: { symbol: { type: "string", minLength: 1, maxLength: 128 }, path: searchPath },
  },
  async call(args, ctx) {
    const root = ctx.session.root,
      term = String(args.symbol ?? "");
    const files = (await candidates(ctx, path.resolve(ctx.session.cwd, String(args.path || ".")))).filter(
      (f) => !/(^|[\\/])(?:\.next|dist|node_modules|build|coverage|__pycache__|\.venv)(?:[\\/]|$)/.test(f),
    );
    const words = new Set(
      ctx.session.task
        .toLowerCase()
        .split(/\W+/)
        .filter((x) => x.length > 2),
    );
    const rank = (f: string) =>
      Number(ctx.session.changed.includes(f)) * 10 +
      Number(/(?:test|spec|main|index)/i.test(f)) +
      path
        .relative(root, f)
        .toLowerCase()
        .split(/\W+/)
        .filter((x) => words.has(x)).length;
    const ranked = files
      .filter((f) => sourceFile.test(f))
      .map((f) => ({ f, score: rank(f) }))
      .sort((a, b) => b.score - a.score || a.f.localeCompare(b.f));
    const manifests = files.filter((f) => manifest.test(f) || projectManifest.test(f)).slice(0, 40);
    const projects = [];
    const dependencies: Record<string, string> = {};
    const references: { file: string; line: number; role: string }[] = [];
    for (const name of manifests.filter((n) => projectManifest.test(n))) {
      const text = await readSource(ctx, name);
      if (text !== null) {
        projects.push(projectFile(path.relative(root, name), text));
        dependencies[name] = version(text);
      }
    }
    const commands: Record<string, string[]> = Object.create(null);
    for (const name of manifests.filter((f) => path.basename(f) === "package.json")) {
      const text = await readSource(ctx, name);
      if (!text) continue;
      try {
        const scripts = JSON.parse(text).scripts;
        if (scripts && typeof scripts === "object")
          commands[path.relative(root, name)] = Object.keys(scripts)
            .filter((k) => /^[a-zA-Z0-9:_-]{1,60}$/.test(k))
            .slice(0, 30);
      } catch {
        /* Keep malformed manifests in the map. */
      }
    }
    const modules = new Map<string, string>();
    const rows = [];
    let scanned = 0;
    for (const { f } of ranked.slice(0, 300)) {
      ctx.signal?.throwIfAborted();
      const text = await readSource(ctx, f);
      if (text === null) continue;
      scanned++;
      if (modules.size < 40 && scriptFile(f) && text.length <= 96000) modules.set(f, text);
      const defs: string[] = [],
        deps = new Set<string>(),
        hits: string[] = [];
      for (const [i, line] of text.split(/\r?\n/).entries()) {
        const def = definition.exec(line),
          dep = imports.exec(line);
        if (def && defs.length < 20) defs.push(def[1] + ":" + (i + 1));
        if (dep && deps.size < 15) deps.add(dep[1]);
        if (term && hits.length < 8 && line.includes(term))
          hits.push(i + 1 + ":" + redact(line.trim().slice(0, 400)).slice(0, 160));
        if (term && references.length < 80 && line.includes(term))
          references.push({ file: path.relative(root, f), line: i + 1, role: boundary(f, line) });
      }
      if (!term || hits.length)
        rows.push({
          file: path.relative(root, f),
          revision: version(text).slice(0, 12),
          definitions: defs,
          imports: [...deps],
          matches: hits,
        });
    }
    const goal = ctx.session.goal;
    if (goal && goal.status === "active") {
      const prior = goal.dependencies ?? {};
      goal.dependencies = Object.fromEntries(Object.entries({ ...prior, ...dependencies }).slice(-80));
    }
    return {
      frameworks: [...new Set(projects.flatMap((p) => p.deps.map((d) => d.name)))],
      content: JSON.stringify({
        possibleImportMismatches: await moduleLinks(modules, root),
        references,
        commands,
        projects: resolveProjects(projects),
        entryPoints: files
          .map((f) => path.relative(root, f).split(path.sep).join("/"))
          .filter((f) =>
            /(?:^|\/)(?:(?:page|layout|route|middleware)\.[jt]sx?|(?:manage|urls|settings|asgi|wsgi|apps|models|views|serializers)\.py|migrations\/[^/]+\.py|(?:pages|app)\/.*\.[jt]sx?|\.python-version)$/.test(
              f,
            ),
          )
          .slice(0, 50),
        manifests: manifests.map((f) => path.relative(root, f)),
        scanned,
        totalSources: ranked.length,
        matchingFiles: rows.length,
        files: rows.slice(0, 60),
      }),
    };
  },
};
export const fileInfo: Tool = {
  name: "file_info",
  description: "Return text file size, line endings, SHA-256 and optional comparison to another scoped file.",
  parameters: {
    type: "object",
    properties: { file_path: pattern, compare: pattern },
    required: ["file_path"],
  },
  async call(args, ctx) {
    const items = [];
    for (const n of [args.file_path, args.compare].filter(Boolean)) {
      const file = path.resolve(ctx.session.cwd, String(n));
      if (ctx.workspace === disk) await guard(ctx.session.root, file);
      const text = await ctx.workspace.read(file);
      if (text === null) throw Error("Missing file");
      items.push({
        file: n,
        bytes: Buffer.byteLength(text),
        sha256: version(text),
        endings: text.includes("\r\n") ? (/(^|[^\r])\n/.test(text) ? "mixed" : "CRLF") : "LF",
      });
    }
    return {
      content: JSON.stringify({
        items,
        equal: items.length > 1 ? items[0].sha256 === items[1].sha256 : undefined,
      }),
    };
  },
};
