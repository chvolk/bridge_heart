import path from "node:path";
import { lstat, readdir, readFile, realpath } from "node:fs/promises";
import ignore from "ignore";

export function inside(root: string, file: string) {
  const relative = path.relative(root, file);
  return !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep);
}
export function sensitive(name: string) {
  return /(^|[\\/])(\.bridge|\.git|\.ssh|\.aws|\.env(?:\..*)?|\.npmrc|\.netrc|\.pypirc|credentials?|secrets?|id_rsa|id_ed25519)(?:[.\\/]|$)|\.(pem|key|pfx|p12)$/i.test(
    name,
  );
}
export async function guard(root: string, file: string, write = false) {
  const roots = [
    root,
    ...(write
      ? []
      : (process.env.BH_READ_ROOTS ?? "").split(path.delimiter).filter((x) => path.isAbsolute(x))),
  ];
  const base = roots.find((r) => inside(r, file));
  if (!base) throw Error("Outside permitted workspace");
  const rel = path.relative(base, file);
  if (sensitive(rel) || rel.includes(":") || /^(\\\\|\/\/)/.test(file)) throw Error("Restricted path");
  if (path.relative(path.resolve(base), await realpath(base)) !== "" || (await lstat(base)).isSymbolicLink())
    throw Error("Refusing linked root");
  let current = base;
  for (const part of rel.split(path.sep).filter(Boolean)) {
    if (
      process.platform === "win32" &&
      (/[ .]$/.test(part) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part))
    )
      throw Error("Invalid Windows path");
    current = path.join(current, part);
    const info = await lstat(current).catch((e: NodeJS.ErrnoException) => {
      if (e.code !== "ENOENT") throw e;
    });
    if (!info) break;
    if (info.isSymbolicLink() || (info.isFile() && info.nlink > 1)) throw Error("Refusing linked path");
  }
}
const excluded = new Set([
  ".next",
  ".bridge-bench",
  "node_modules",
  "dist",
  "build",
  "vendor",
  "coverage",
  "__pycache__",
  "target",
  ".venv",
]);
export async function inventory(root: string, signal?: AbortSignal, limit = 10000) {
  const results: string[] = [];
  let budget = 50000;
  type Rule = { base: string; matcher: ReturnType<typeof ignore> };
  async function visit(dir: string, rules: Rule[], depth: number) {
    signal?.throwIfAborted();
    if (depth > 32 || budget <= 0 || results.length >= limit) return;
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const name of [".gitignore", ".bridgeignore"]) {
      if (!entries.some((e) => e.name === name && e.isFile())) continue;
      const file = path.join(dir, name);
      const info = await lstat(file).catch(() => null);
      if (info?.isFile() && info.nlink === 1 && info.size < 100000) {
        const matcher = ignore().add(await readFile(file, "utf8"));
        rules = [...rules, { base: dir, matcher }];
      }
    }
    for (const entry of entries) {
      if (--budget < 0 || results.length >= limit) break;
      if (entry.isSymbolicLink() || sensitive(entry.name) || excluded.has(entry.name)) continue;
      const file = path.join(dir, entry.name);
      if (
        rules.some((r) =>
          r.matcher.ignores(
            path.relative(r.base, file).split(path.sep).join("/") + (entry.isDirectory() ? "/" : ""),
          ),
        )
      )
        continue;
      if (entry.isDirectory()) await visit(file, rules, depth + 1);
      else if (entry.isFile()) results.push(path.relative(root, file).split(path.sep).join("/"));
    }
  }
  await visit(root, [], 0);
  return results;
}
