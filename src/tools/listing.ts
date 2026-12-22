import type { Workspace } from "./files.js";
import { opendir, lstat } from "node:fs/promises";
import path from "node:path";
import { guard, inside, sensitive } from "./scope.js";

export interface Listing {
  dir: string;
  pattern: string;
  kind?: "file" | "directory";
  names: boolean;
  length?: boolean;
  first?: number;
  hidden: boolean;
}

// A listing grant only authorizes this native operation. Never pass the
// model's string to a shell under a directory-listing grant.
export function parseListing(
  command: string,
  root: string,
  cwd: string,
  windows = process.platform === "win32",
): Listing | undefined {
  if (!inside(root, cwd) || /[^\x20-\x7e]/.test(command)) return;
  const [base, select, ...extra] = command.trim().split("|");
  if (extra.length || (!windows && select !== undefined)) return;
  const [cmd, ...args] = base.trim().split(/ +/);
  if (windows ? !/^(?:ls|dir|gci|get-childitem)$/i.test(cmd) : cmd !== "ls") return;
  const result: Listing = { dir: cwd, pattern: "*", names: !windows, hidden: false };
  if (select !== undefined) {
    const m = /^Select-Object +(?:(Name)(?: *, *(Length))?|-First +([1-9]\d{0,2}))$/i.exec(select.trim());
    if (!m) return;
    if (m[1]) result.names = true;
    if (m[2]) result.length = true;
    if (m[3]) result.first = Number(m[3]);
  }
  let directory = false;
  for (let i = 0; i < args.length; i++) {
    let arg = args[i];
    const flag = windows ? arg.toLowerCase() : arg;
    if (windows && flag === "-name") result.names = true;
    else if ((windows && flag === "-force") || (!windows && (flag === "-a" || flag === "-A")))
      result.hidden = true;
    else if (windows && (flag === "-file" || flag === "-directory")) {
      if (result.kind) return;
      result.kind = flag === "-file" ? "file" : "directory";
    } else if (windows && flag === "-filter") {
      const pattern = /^(["']?)([a-zA-Z0-9_.*?-]{1,100})\1$/.exec(args[++i] ?? "");
      if (!pattern) return;
      result.pattern = pattern[2];
    } else {
      if (windows && (flag === "-path" || flag === "-literalpath")) arg = args[++i];
      if (directory || !arg || arg.startsWith("-")) return;
      const relative = /^(["']?)([a-zA-Z0-9_.\\/-]{1,240})\1$/.exec(arg)?.[2];
      if (
        !relative ||
        path.isAbsolute(relative) ||
        relative.split(/[\\/]/).includes("..") ||
        (!windows && relative.includes("\\"))
      )
        return;
      result.dir = path.resolve(cwd, relative);
      if (!inside(root, result.dir) || sensitive(path.relative(root, result.dir))) return;
      directory = true;
    }
  }
  return result;
}

export async function listDirectory(root: string, listing: Listing, signal?: AbortSignal) {
  await guard(root, listing.dir);
  const lines: string[] = [];
  let scanned = 0;
  for await (const item of await opendir(listing.dir)) {
    signal?.throwIfAborted();
    if (++scanned > 10000 || lines.length >= 200) {
      lines.push("[Listing truncated. Use glob to narrow the search.]");
      break;
    }
    if (item.isSymbolicLink() || sensitive(item.name) || (!listing.hidden && item.name.startsWith(".")))
      continue;
    if ((listing.kind === "file" && !item.isFile()) || (listing.kind === "directory" && !item.isDirectory()))
      continue;
    if (!path.matchesGlob(item.name, listing.pattern)) continue;
    const bytes =
      listing.length && item.isFile() ? (await lstat(path.join(listing.dir, item.name))).size : undefined;
    lines.push(line(listing, item.name, item.isDirectory(), bytes));
  }
  return { content: lines.sort().slice(0, listing.first).join("\n") || "(no matching entries)" };
}

function line(listing: Listing, name: string, directory: boolean, bytes?: number) {
  return (
    (listing.names ? "" : directory ? "DIR: " : "FILE: ") + name + (bytes === undefined ? "" : "\t" + bytes)
  );
}
export async function listVirtual(
  root: string,
  listing: Listing,
  workspace: Workspace,
  signal?: AbortSignal,
) {
  if (!workspace.list || !inside(root, listing.dir)) throw Error("Virtual directory listing unavailable");
  const lines = new Set<string>();
  for (const file of (await workspace.list()).slice(0, 10000)) {
    signal?.throwIfAborted();
    const absolute = path.resolve(root, file);
    if (!inside(listing.dir, absolute) || sensitive(file)) continue;
    const [name, ...rest] = path.relative(listing.dir, absolute).split(path.sep);
    const dir = !!rest.length;
    if (
      !name ||
      (!listing.hidden && name.startsWith(".")) ||
      !path.matchesGlob(name, listing.pattern) ||
      listing.kind === (dir ? "file" : "directory")
    )
      continue;
    const bytes =
      listing.length && !dir
        ? ((await workspace.readBinary?.(absolute))?.length ??
          Buffer.byteLength((await workspace.read(absolute)) ?? ""))
        : undefined;
    lines.add(line(listing, name, dir, bytes));
    if (lines.size === 200) break;
  }
  return { content: [...lines].sort().slice(0, listing.first).join("\n") || "(no matching entries)" };
}
