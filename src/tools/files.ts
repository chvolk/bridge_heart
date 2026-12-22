import { guard } from "./scope.js";
import { scenarioHint, scenarioKeys, sinsRequest } from "./sins.js";
import { clip } from "../agent/context.js";
import { createHash, randomUUID } from "node:crypto";
import { lstat, readFile, open, mkdir, rename, link, unlink } from "node:fs/promises";
import path from "node:path";
import { applyPatch, createPatch, parsePatch } from "diff";
import type { Tool, ToolContext } from "./types.js";

export function version(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export interface Workspace {
  /** Optional root-relative POSIX paths for a restricted virtual project. publish still enforces the scope. */
  writableFiles?: readonly string[];
  readBinary?(file: string): Promise<Buffer | null>;
  createBinary?(file: string, data: Buffer): Promise<void>;
  list?(): Promise<string[]>;
  read(file: string): Promise<string | null>;
  publish(file: string, before: string | null, after: string): Promise<void>;
}

export class ZipContent extends Error {
  constructor(readonly bytes: Buffer) {
    super("Binary file (ZIP). Inspect with mod_archive.");
  }
}

export const disk: Workspace = {
  async read(file) {
    try {
      const info = await lstat(file);
      if (!info.isFile() || info.nlink > 1)
        throw Error("Expected a regular file without symbolic or hard links");
      if (info.size > 8000000) throw Error("File exceeds 8 MB");
      const data = await readFile(file);
      if (data.length >= 4 && [0x04034b50, 0x06054b50].includes(data.readUInt32LE()))
        throw new ZipContent(data);
      if (data.includes(0)) throw Error("Binary file");
      return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(data);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  },
  async publish(file, before, after) {
    await mkdir(path.dirname(file), { recursive: true });
    const temp = path.join(path.dirname(file), ".bridge-" + randomUUID());
    const mode = before === null ? undefined : (await lstat(file)).mode & 0o777;
    const handle = await open(temp, "wx", 0o600);
    try {
      try {
        await handle.writeFile(after);
        if (mode !== undefined) await handle.chmod(mode);
        await handle.sync();
      } finally {
        await handle.close();
      }
      if ((await disk.read(file)) !== before) throw Error("File changed during approval. Read it again.");
      if (before === null) await link(temp, file);
      else await rename(temp, file);
    } finally {
      await unlink(temp).catch(() => {});
    }
  },
};

const filePath = { type: "string", pattern: "\\S" };
const replacement = {
  old_string: { type: "string", minLength: 1 },
  new_string: { type: "string" },
  replace_all: { type: "boolean" },
};
const required = ["old_string", "new_string"];

// Return context for a new exact edit. Never apply a fuzzy match.
function editHint(text: string, old: string): string {
  const wanted = new Set(old.slice(0, 1000).match(/[a-zA-Z_$][\w$]*(?:\.[\w$]+)*/g));
  if (!wanted.size || text.length > 2_000_000) return "Read the file again.";
  const lines = text.split(/\r?\n/);
  let best = -1,
    score = 0;
  for (const [i, line] of lines.entries()) {
    const tokens = new Set(line.slice(0, 1000).match(/[a-zA-Z_$][\w$]*(?:\.[\w$]+)*/g));
    let value = 0;
    for (const token of tokens) if (wanted.has(token)) value += token.length;
    if (value > score) {
      best = i;
      score = value;
    }
  }
  if (score < 4) return "Read the file again.";
  const start = Math.max(0, best - 1);
  return (
    "Check exact whitespace and spelling. Possible match near line " +
    (best + 1) +
    " (verify before retrying):\n" +
    clip(lines.slice(start, best + 2).join("\n"), 600)
  );
}

function replace(text: string, edit: Record<string, unknown>): string {
  const normalize = (s: string) => (text.includes("\r\n") ? s.replace(/\r?\n/g, "\r\n") : s);
  const old = normalize(edit.old_string as string);
  const next = normalize(edit.new_string as string);
  const start = text.indexOf(old);
  if (!old || start < 0) throw Error("old_string not found. " + editHint(text, old));
  if (!edit.replace_all && text.indexOf(old, start + 1) >= 0)
    throw Error("Ambiguous old_string. Include more context or use replace_all.");
  return text.replaceAll(old, () => next);
}

function transform(name: string, before: string | null, args: Record<string, unknown>): string {
  if (name === "file_write" && typeof args.content === "string") {
    const bom = before?.startsWith("\ufeff") && !args.content.startsWith("\ufeff") ? "\ufeff" : "";
    return (
      bom +
      (before?.includes("\r\n") && !/(^|[^\r])\n/.test(before)
        ? args.content.replace(/\r?\n/g, "\r\n")
        : args.content)
    );
  }
  if (before === null) throw Error("Missing file. Use file_write to create it.");
  if (name === "range_edit") {
    const start = Number(args.start_line),
      end = Number(args.end_line);
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start || end - start >= 400)
      throw Error("Select 1 to 400 consecutive lines");
    const bom = before.startsWith("\ufeff") ? "\ufeff" : "";
    const body = before.slice(bom.length);
    const lines = body.split("\n");
    const count = lines.length - (body.endsWith("\n") ? 1 : 0);
    if (end > count) throw Error("Range extends beyond file length " + count);
    const anchor = String(args.anchor);
    if (!anchor.trim() || /[\r\n]/.test(anchor))
      throw Error("Anchor must be a short literal substring of the first line only. Omit line numbers and newlines.");
    if (!lines[start - 1].includes(anchor)) {
      const nearby: number[] = [];
      for (let n = Math.max(1, start - 40); n <= Math.min(count, start + 40) && nearby.length < 4; n++)
        if (lines[n - 1].includes(anchor)) nearby.push(n);
      const hint = nearby.length ? " Nearby matches on lines " + nearby.join(", ") + "." : "";
      throw Error("Anchor missing at line " + start + "." + hint + " Use file_read to confirm both ends of the range. No edit made.");
    }
    const eol = lines[start - 1].endsWith("\r") ? "\r\n" : "\n";
    const final = lines[end - 1].endsWith("\r") ? "\r" : "";
    const replacement = String(args.new_text)
      .replace(/\r?\n$/, "")
      .replace(/\r?\n/g, eol);
    lines.splice(start - 1, end - start + 1, ...(args.new_text === "" ? [] : [replacement + final]));
    return bom + lines.join("\n");
  }
  if (name === "apply_patch") {
    const patches = parsePatch(args.patch as string);
    if (patches.length !== 1 || !patches[0].hunks.length) throw Error("Expected one unified diff");
    const result = applyPatch(before, patches[0]);
    if (result === false) throw Error("Patch did not apply. Re-read the file.");
    return result;
  }
  const edits = name === "multi_edit" ? (args.edits as Record<string, unknown>[]) : [args];
  return edits.reduce<string>(replace, before);
}

function mutation(name: string, description: string, fields: object, keys: string[]): Tool {
  const prepare = async (input: Record<string, unknown>, ctx: ToolContext) => {
    const { session, workspace } = ctx;
    const file = path.resolve(session.cwd, input.file_path as string);
    if (workspace === disk) await guard(session.root, file, true);
    if (
      name === "file_write" &&
      /\.scenario$/i.test(file) &&
      (scenarioKeys.test(String(input.content)) || sinsRequest.test(session.task))
    )
      throw Error(scenarioHint);
    const before = await workspace.read(file);
    if (before === null ? session.versions[file] !== undefined : session.versions[file] !== version(before))
      throw Error("File unread or changed since last read. Use file_read first.");
    const after = transform(name, before, input);
    if (Buffer.byteLength(after) > 8000000) throw Error("File exceeds 8 MB");
    if (after.includes("\0") || Buffer.from(after).toString("utf8") !== after)
      throw Error("Expected valid UTF-8 text");
    if (before === after) throw Error("No change");
    const preview = createPatch(file, before ?? "", after);
    return {
      preview,
      async execute() {
        ctx.signal?.throwIfAborted();
        if (workspace === disk) await guard(session.root, file, true);
        await workspace.publish(file, before, after);
        session.versions[file] = version(after);
        session.patches = clip(session.patches + preview, 64000);
        if (!session.changed.includes(file)) session.changed.push(file);
        return { content: (before === null ? "Created " : "Updated ") + file };
      },
    };
  };
  return {
    name,
    description,
    needsApproval: true,
    effect: "edit",
    parameters: {
      type: "object",
      properties: { file_path: filePath, ...fields },
      required: ["file_path", ...keys],
    },
    prepare,
    async call(args, ctx) {
      return (await prepare(args, ctx)).execute();
    },
  };
}

export const fileWriteTool = mutation(
  "file_write",
  "Create or overwrite a UTF-8 file. Read existing files first.",
  { content: { type: "string" } },
  ["content"],
);
export const rangeEditTool = mutation(
  "range_edit",
  "Replace 1-400 whole lines after file_read. Supply inclusive one-based line numbers and a literal anchor present on the first line. Keep indentation in new_text. Empty replacement deletes the range.",
  {
    start_line: { type: "integer", minimum: 1 },
    end_line: { type: "integer", minimum: 1 },
    anchor: { type: "string", minLength: 1, maxLength: 240, description: "Short literal excerpt from start_line only, without a line number. Prefer 10-40 characters." },
    new_text: { type: "string" },
  },
  ["start_line", "end_line", "anchor", "new_text"],
);
export const fileEditTool = mutation(
  "file_edit",
  "Replace a unique exact string in a previously read file. Omit line numbers.",
  replacement,
  required,
);
export const multiEditTool = mutation(
  "multi_edit",
  "Apply ordered replacements to one file. All must succeed before publishing.",
  {
    edits: {
      type: "array",
      minItems: 1,
      maxItems: 100,
      items: {
        type: "object",
        properties: replacement,
        required,
        additionalProperties: false,
      },
    },
  },
  ["edits"],
);
export const patchTool = mutation(
  "apply_patch",
  "Apply one unified diff to file_path (headers do not select a destination).",
  { patch: { type: "string", minLength: 1 } },
  ["patch"],
);

export const batchEditTool: Tool = {
  name: "batch_edit",
  effect: "edit",
  needsApproval: true,
  description:
    "Apply the same exact replacement across previously read files. Preflight all paths and approve the combined patch. If interrupted, inspect partial changes before continuing.",
  parameters: {
    type: "object",
    properties: {
      paths: { type: "array", items: filePath, minItems: 1, maxItems: 20, uniqueItems: true },
      ...replacement,
    },
    required: ["paths", ...required],
  },
  async prepare(a, ctx) {
    const { session, workspace } = ctx;
    const files = (a.paths as string[]).map((p) => path.resolve(session.cwd, p));
    const keys = files.map((p) => (process.platform === "win32" ? p.toLowerCase() : p));
    if (new Set(keys).size !== keys.length) throw Error("Repeated path");
    const plans: { file: string; plan: Awaited<ReturnType<NonNullable<Tool["prepare"]>>>; stamp: string }[] =
      [];
    for (const file of files) {
      const plan = await fileEditTool.prepare!({ ...a, file_path: file }, ctx);
      plans.push({ file, plan, stamp: session.versions[file] });
    }
    return {
      preview: plans.map((p) => p.plan.preview).join("\n"),
      async execute() {
        for (const { file, stamp } of plans) {
          ctx.signal?.throwIfAborted();
          if (workspace === disk) await guard(session.root, file, true);
          const now = await workspace.read(file);
          if (now === null || version(now) !== stamp) throw Error("File changed during approval: " + file);
        }
        const edited: string[] = [];
        for (const { file, plan } of plans) {
          try {
            await plan.execute();
            edited.push(file);
          } catch (e) {
            return {
              isError: true,
              pause: true,
              edited,
              content:
                "Partial update. Inspect before continuing. " +
                JSON.stringify({ edited, failed: file, reason: String(e) }),
            };
          }
        }
        return { edited, content: "Updated " + JSON.stringify(edited) };
      },
    };
  },
  async call() {
    throw Error("Prepared approval required");
  },
};
