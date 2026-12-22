import path from "node:path";
import semver from "semver";
import { version } from "./files.js";

export const manifests =
  /(?:^|[\\/])(?:package(?:-lock)?\.json|pnpm-(?:lock|workspace)\.yaml|yarn\.lock|pyproject\.toml|requirements(?:[-.][\w-]+)?\.txt|uv\.lock|poetry\.lock|Pipfile(?:\.lock)?|\.python-version|manage\.py|next\.config\.[cm]?[jt]s)$/i;
const frameworks =
  /^(?:next|react|react-dom|django|djangorestframework|psycopg2?|stripe|pg|@clerk\/[\w-]+|@stripe\/[\w-]+|recharts|chart\.js|d3|playwright|beautifulsoup4|scrapy|requests|httpx|cheerio|axios|fastapi|vite|tailwindcss|typescript|pytest|prisma|drizzle-orm)$/i;
type Dependency = {
  name: string;
  requested?: string;
  resolved?: string;
  conflict?: boolean;
  scope?: string;
  line: number;
};

export function projectFile(file: string, text: string) {
  const deps: Dependency[] = [];
  const scopes: string[] = [];
  const location = (s: string) => text.slice(0, Math.max(0, text.indexOf(s))).split("\n").length;
  const add = (name: string, requested?: unknown, resolved?: unknown, line?: number, scope?: string) => {
    if (!frameworks.test(name) || deps.length >= 40) return;
    const safe = (x: unknown) =>
      typeof x === "string" && /^[\d.*~^<>=!| +-][\w.*~^<>=!| +,-]{0,78}$/.test(x) ? x : undefined;
    deps.push({
      name: name.toLowerCase(),
      requested: safe(requested),
      resolved: safe(resolved),
      line: line ?? location(name),
      scope,
    });
  };
  if (file.endsWith(".json")) {
    try {
      const data = JSON.parse(text);
      for (const section of [data.dependencies, data.devDependencies, data.peerDependencies]) {
        for (const [name, v] of Object.entries(section ?? {}))
          add(name, v, typeof v === "object" && v !== null && "version" in v ? v.version : undefined);
      }
      const ws = data.workspaces?.packages ?? data.workspaces;
      if (Array.isArray(ws))
        for (const item of ws.slice(0, 40))
          if (typeof item === "string" && /^[\w*/.-]{1,100}$/.test(item) && !item.includes(".."))
            scopes.push(item);
      for (const [k, obj] of Object.entries(data.packages ?? {})) {
        const match = /^(?:([\w./-]+)\/)?node_modules\/((?:@[\w-]+\/)?[\w.-]+)$/.exec(k);
        if (match && !match[1]?.includes("node_modules") && frameworks.test(match[2]) && deps.length < 40)
          add(match[2], undefined, (obj as { version?: string })?.version, location(k), match[1]);
      }
    } catch {
      return { file, error: "Malformed manifest", deps, scopes };
    }
  } else {
    let current = "";
    for (const [i, row] of text.split(/\r?\n/).entries()) {
      const s = row.trim().slice(0, 400);
      if (!s || s.startsWith("#")) continue;
      if (/(?:pnpm-lock\.yaml|yarn\.lock)$/.test(file)) {
        const key = /^['"]?((?:@[\w-]+\/)?[\w.-]+)@(?:npm:)?([\d.^~*+-]+)["']?:/.exec(s);
        if (key) {
          current = key[1];
          if (file.endsWith("yaml") && semver.valid(key[2])) add(current, undefined, key[2], i + 1);
        }
        const locked = /^version(?:\s+|:\s*)["']?([\d.]+[-.\w]*)/.exec(s);
        if (locked && current && file.endsWith("yarn.lock")) {
          add(current, undefined, locked[1], i + 1);
          current = "";
        }
        continue;
      }
      if (s.startsWith("[")) current = "";
      const named = /^name\s*=\s*["']([\w-]+)["']/.exec(s);
      if (named) current = named[1];
      const pin = /^version\s*=\s*["']([\w.+-]+)["']/.exec(s);
      if (current && pin && file.endsWith(".lock")) add(current, undefined, pin[1], i + 1);
      const dep =
        /^["']?([@\w./-]+)(?:\[[\w,-]+\])?["']?\s*(==|>=|<=|~=|=|:)\s*["']?([\d~^][\w.,!<>=+*-]*)/.exec(s);
      if (dep) add(dep[1], dep[2] + dep[3], dep[2] === "==" ? dep[3] : undefined, i + 1);
    }
  }
  return { file, revision: version(text).slice(0, 12), deps, scopes };
}

// Only attach an npm resolution from the same project or its declared workspace.
export function resolveProjects(projects: ReturnType<typeof projectFile>[]) {
  for (const p of projects.filter((p) => path.basename(p.file) === "package.json")) {
    const dir = path.dirname(p.file);
    const locks = projects
      .filter((l) => {
        if (path.basename(l.file) !== "package-lock.json") return false;
        const root = path.dirname(l.file);
        const rel = path.relative(root, dir);
        return (
          root === dir ||
          (!rel.startsWith("..") &&
            projects.some(
              (m) =>
                path.normalize(m.file) === path.join(root, "package.json") &&
                m.scopes.some((s) => path.matchesGlob(rel, s)),
            ))
        );
      })
      .sort((a, b) => b.file.length - a.file.length);
    for (const dep of p.deps) {
      const lock = locks[0];
      if (!lock) continue;
      const rel = path.relative(path.dirname(lock.file), dir).split(path.sep).join("/");
      const matches = lock.deps.filter((x) => x.name === dep.name && x.resolved);
      const pin = (matches.find((x) => x.scope === rel) ?? matches.find((x) => !x.scope))?.resolved;
      if (!pin || !semver.valid(pin)) continue;
      if (dep.requested && semver.validRange(dep.requested) && !semver.satisfies(pin, dep.requested))
        dep.conflict = true;
      else dep.resolved = pin;
    }
  }
  return projects;
}

export function boundary(file: string, line: string) {
  if (/(?:^|[\\/])(?:tests?|__tests__)[\\/]|(?:test_|\.spec\.|\.test\.)/.test(file)) return "test";
  if (/(?:^|[\\/])migrations[\\/]|\.sql$/i.test(file)) return "schema";
  if (/models\.py$/.test(file)) return "model";
  if (/serializers?\.py$/.test(file)) return "serializer";
  if (/urls\.py$|route\.[jt]s$/.test(file)) return "route";
  if (/views?\.py$/.test(file)) return "handler";
  if (/\b(fetch|axios|request)\b/.test(line)) return "client";
  if (/\.[jt]sx$/.test(file)) return "component";
  return "source";
}
