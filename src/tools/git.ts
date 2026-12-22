import { UnknownOutcome } from "./types.js";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { guard, sensitive } from "./scope.js";
import { disk, version } from "./files.js";
import type { Tool, ToolContext } from "./types.js";

const execute = promisify(execFile);
export async function git(ctx: ToolContext, ...args: string[]) {
  if (ctx.workspace !== disk) throw Error("Git disabled in virtual workspaces");
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_OPTIONAL_LOCKS: "0" } as NodeJS.ProcessEnv;
  for (const key of Object.keys(env))
    if (
      /^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|OBJECT_DIRECTORY|ALTERNATE_OBJECT_DIRECTORIES|PREFIX|NAMESPACE)$/i.test(
        key,
      )
    )
      delete env[key];
  const { stdout } = await execute(
    "git",
    ["--no-pager", "--literal-pathspecs", "-c", "core.fsmonitor=false", ...args],
    {
      cwd: ctx.session.root,
      windowsHide: true,
      timeout: 20000,
      maxBuffer: 4000000,
      signal: ctx.signal,
      env,
    },
  );
  return stdout;
}
const safeDiff = ["--no-color", "--no-ext-diff", "--no-textconv"];
const filePath = { type: "string", minLength: 1, maxLength: 512 };
async function relative(ctx: ToolContext, name: unknown) {
  const file = path.resolve(ctx.session.root, String(name));
  await guard(ctx.session.root, file, true);
  const rel = path.relative(ctx.session.root, file).split(path.sep).join("/");
  if (!rel) throw Error("Select a file");
  return rel;
}
async function conflicts(ctx: ToolContext, file: string) {
  const entries = await git(ctx, "ls-files", "--unmerged", "-z", "--", file || ".");
  const paths = new Map<string, Record<string, string>>();
  let restricted = false;
  for (const row of entries.split("\0")) {
    if (!row) continue;
    const match = /^([0-7]+) ([a-f0-9]+) ([123])\t([\s\S]+)$/.exec(row);
    if (!match) throw Error("Unexpected unmerged index entry");
    const [, mode, id, stage, name] = match;
    if (sensitive(name)) {
      restricted = true;
      continue;
    }
    const stages = paths.get(name) ?? {};
    stages[["", "base", "ours", "theirs"][Number(stage)]] = mode + " " + id;
    paths.set(name, stages);
  }
  return {
    content: JSON.stringify({
      restrictedPathsOmitted: restricted,
      count: paths.size,
      truncated: paths.size > 40,
      conflicts: [...paths].slice(0, 40).map(([path, stages]) => ({ path, stages })),
      guidance: entries
        ? "Preserve the working files. Compare index stages before any resolution. During rebase, ours is the rebased branch and theirs the replayed change."
        : "No unmerged entries in scope.",
    }),
  };
}

export const gitInspect: Tool = {
  name: "git_inspect",
  description:
    "Read Git status including branch, recent history, worktrees, staged or unstaged diff, unmerged conflict stages, file blame, merge-base or show a revision summary. Paths relative to root.",
  parameters: {
    type: "object",
    properties: {
      action: {
        type: "string",
        enum: [
          "status",
          "log",
          "worktrees",
          "staged",
          "unstaged",
          "conflicts",
          "blame",
          "merge-base",
          "show",
        ],
      },
      revision: { type: "string", pattern: "^[a-zA-Z0-9_][a-zA-Z0-9_./~^-]{0,180}$" },
      path: filePath,
    },
    required: ["action"],
  },
  async call(a, ctx) {
    const rev = String(a.revision ?? "HEAD");
    const f = a.path ? await relative(ctx, a.path) : "";
    switch (a.action) {
      case "status":
        try {
          return { content: await git(ctx, "status", "--short", "--branch", "--", ".") };
        } catch (e) {
          if (!/fatal: not a git repository/i.test(String(e))) throw e;
          return {
            content: "This directory is not a Git repository. Use git_diff to review recorded Bridge edits.",
          };
        }
      case "worktrees":
        return { content: await git(ctx, "worktree", "list", "--porcelain") };
      case "log":
        return { content: await git(ctx, "log", "-20", "--oneline", rev, "--", f || ".") };
      case "show":
        return { content: await git(ctx, "show", ...safeDiff, "--stat", rev, "--", ".") };
      case "conflicts":
        return conflicts(ctx, f);
      case "unstaged":
        return { content: await scopedDiff(ctx, false, f) };
      case "staged":
        return { content: await scopedDiff(ctx, true, f) };
      case "merge-base":
        return { content: await git(ctx, "merge-base", "HEAD", rev) };
      case "blame":
        if (f) return { content: await git(ctx, "blame", "-L", "1,+200", rev, "--", f) };
    }
    throw Error("Expected action and file for blame");
  },
};

export const gitRecord: Tool = {
  name: "git_record",
  needsApproval: true,
  description:
    "Only when explicitly requested. Stage named text files or commit only those paths. Preserves unrelated index entries. Refuses partial staging conflicts and deletions.",
  parameters: {
    type: "object",
    properties: {
      action: { enum: ["stage", "commit"] },
      paths: { type: "array", minItems: 1, maxItems: 40, uniqueItems: true, items: filePath },
      message: { type: "string", maxLength: 2000, pattern: "\\S" },
    },
    required: ["action", "paths"],
  },
  async prepare(a, ctx) {
    if (ctx.workspace !== disk) throw Error("Real repository required");
    if ((await git(ctx, "rev-parse", "--show-prefix")).trim())
      throw Error("Run git_record at repository root");
    const commit = a.action === "commit";
    if (commit && !a.message) throw Error("Commit message required");
    const files = await Promise.all((a.paths as string[]).map((f) => relative(ctx, f)));
    if (new Set(files).size !== files.length) throw Error("Repeated path");
    const read = async () => {
      const head = (await git(ctx, "rev-parse", "--verify", "HEAD")).trim();
      const branch = await git(ctx, "rev-parse", "--abbrev-ref", "HEAD");
      const index = await git(ctx, "ls-files", "--stage", "-z");
      if (index.split("\0").some((row) => /^[0-7]+ [a-f0-9]+ [123]\t/.test(row)))
        throw Error("Unresolved conflicts. Use git_inspect conflicts before staging or committing.");
      const pending = await git(
        ctx,
        "status",
        "--porcelain=v1",
        "--untracked-files=all",
        "--no-renames",
        "-z",
      );
      const content = [],
        blobs = [];
      for (const file of files) {
        await relative(ctx, file);
        const data = await disk.read(path.join(ctx.session.root, file));
        if (data === null) throw Error("Missing " + file);
        const status = pending.split("\0").find((x) => x.slice(3) === file);
        if (!status || !["??", " M", "M ", "A "].includes(status.slice(0, 2)))
          throw Error("No change or unsafe index state for " + file);
        content.push(version(data));
        blobs.push((await git(ctx, "hash-object", "--", file)).trim());
      }
      return { head, branch, index, pending, content, blobs };
    };
    const snapshot = await read();
    const diffs = [await git(ctx, "diff", ...safeDiff, "HEAD", "--", ...files)];
    for (const file of files)
      if (snapshot.pending.split("\0").includes("?? " + file)) {
        if (commit) throw Error("Stage new files first");
        diffs.push(file + "\n" + (await disk.read(path.join(ctx.session.root, file))));
      }
    return {
      preview: JSON.stringify(a) + "\n" + version(JSON.stringify(snapshot)) + "\n" + diffs.join("\n"),
      async execute() {
        if (JSON.stringify(await read()) !== JSON.stringify(snapshot))
          throw Error("Repository changed during approval");
        const unrelated = (index: string) =>
          index.split("\0").filter((x) => x && !files.includes(x.slice(x.indexOf("\t") + 1)));
        const verified = async (commitId?: string) => {
          const index = await git(ctx, "ls-files", "--stage", "-z");
          if (JSON.stringify(unrelated(snapshot.index)) !== JSON.stringify(unrelated(index))) return false;
          for (const [i, file] of files.entries()) {
            if ((await git(ctx, "rev-parse", ":" + file)).trim() !== snapshot.blobs[i]) return false;
            if (commitId && (await git(ctx, "rev-parse", commitId + ":" + file)).trim() !== snapshot.blobs[i])
              return false;
            await relative(ctx, file);
            const current = await disk.read(path.join(ctx.session.root, file));
            if (current === null || version(current) !== snapshot.content[i]) return false;
          }
          return true;
        };
        try {
          if (!commit) {
            await git(ctx, "add", "--", ...files);
            if (!(await verified()) || (await git(ctx, "rev-parse", "HEAD")).trim() !== snapshot.head)
              throw Error("Unexpected index after staging");
            return { content: await git(ctx, "diff", "--cached", "--stat", "--", ...files) };
          }
          await git(ctx, "commit", "--only", "-m", String(a.message), "--", ...files);
          const head = (await git(ctx, "rev-parse", "HEAD")).trim();
          const parent = (await git(ctx, "rev-parse", head + "^")).trim();
          const names = (await git(ctx, "diff", "--no-renames", "--name-only", "-z", snapshot.head, head))
            .split("\0")
            .filter(Boolean);
          if (
            parent !== snapshot.head ||
            names.length !== files.length ||
            names.some((n) => !files.includes(n)) ||
            !(await verified(head))
          )
            throw Error("Commit " + head + " created but verification failed. Inspect before continuing.");
          return { content: head + " " + JSON.stringify(names) };
        } catch (e) {
          throw new UnknownOutcome(
            "Git operation outcome unknown. Inspect status, HEAD and index before continuing. " +
              String(e).slice(0, 600),
          );
        }
      },
    };
  },
  async call() {
    throw Error("Prepared approval required");
  },
};

export async function scopedDiff(ctx: ToolContext, staged: boolean, file = "") {
  const args = ["diff", ...safeDiff, "--no-renames", "--relative", ...(staged ? ["--cached"] : [])];
  const names = (await git(ctx, ...args, "--name-only", "-z", "--", file || ".")).split("\0").filter(Boolean);
  const allowed = names.filter((n) => !sensitive(n));
  if (allowed.length > 300 || allowed.join(" ").length > 24000)
    throw Error("Too many changes. Choose a single file.");
  const patch = allowed.length ? await git(ctx, ...args, "--", ...allowed) : "";
  return patch + (allowed.length < names.length ? "\nRestricted paths omitted.\n" : "");
}

export const gitBranch: Tool = {
  name: "git_branch",
  needsApproval: true,
  description:
    "When requested create a new local branch at current HEAD without switching branches or changing the worktree. Does not push.",
  parameters: {
    type: "object",
    properties: {
      name: { type: "string", minLength: 1, maxLength: 150, pattern: "^[a-zA-Z0-9_][a-zA-Z0-9_./-]*$" },
    },
    required: ["name"],
  },
  async prepare(a, ctx) {
    const name = String(a.name);
    await git(ctx, "check-ref-format", "--branch", name);
    const inspect = async () => ({
      head: (await git(ctx, "rev-parse", "--verify", "HEAD")).trim(),
      branch: await git(ctx, "rev-parse", "--abbrev-ref", "HEAD"),
      index: version(await git(ctx, "ls-files", "--stage", "-z")),
      status: version(await git(ctx, "status", "--porcelain=v1", "-z")),
    });
    const snapshot = await inspect();
    if ((await git(ctx, "branch", "--list", name)).trim()) throw Error("Branch already exists");
    return {
      preview: JSON.stringify({ name, ...snapshot }),
      async execute() {
        if (JSON.stringify(snapshot) !== JSON.stringify(await inspect()))
          throw Error("Repository changed during approval");
        try {
          await git(ctx, "branch", "--no-track", name, snapshot.head);
          if (
            (await git(ctx, "rev-parse", "--verify", "refs/heads/" + name)).trim() !== snapshot.head ||
            JSON.stringify(snapshot) !== JSON.stringify(await inspect())
          )
            throw Error("Branch verification failed");
          return { content: "Created " + name + " at " + snapshot.head + " without switching" };
        } catch (e) {
          throw new UnknownOutcome(
            "Git branch outcome unknown. Inspect branches before continuing. " + String(e),
          );
        }
      },
    };
  },
  async call() {
    throw Error("Prepared approval required");
  },
};
