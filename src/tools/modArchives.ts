import iconv from "iconv-lite";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { lstat, readFile, mkdir, open, link, unlink } from "node:fs/promises";
import { zipSync } from "fflate";
import { crc32 } from "node:zlib";
import { chartFacts, inspectScenario, scenarioHint, scenarioMembers } from "./sins.js";
import yauzl from "yauzl";
import { guard, inside, sensitive } from "./scope.js";
import { disk } from "./files.js";
import { clip } from "../agent/context.js";
import { UnknownOutcome, type Tool, type ToolContext } from "./types.js";

const MAX = 32 * 1024 * 1024,
  LIMIT = 10000;
type Entry = { name: string; bytes: number; offset?: number };
export type Item = { name: string; data: Buffer };
export const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
function safeName(name: string) {
  if (
    !name ||
    name.length > 240 ||
    name.normalize("NFC") !== name ||
    /[\\:\x00-\x1f<>?"*|]/.test(name) ||
    name
      .split("/")
      .some(
        (x) =>
          !x || x === "." || x === ".." || /[ .]$/.test(x) || /^(con|nul|aux|prn|com\d|lpt\d)(\.|$)/i.test(x),
      )
  )
    throw Error("Unsafe archive path: " + JSON.stringify(name));
  return name;
}

// Only stream explicitly selected members into bounded memory. Never extract
// an archive to disk or execute an entry. Index-only calls do not decompress.
async function readZip(data: Buffer, signal?: AbortSignal, selected: string[] = []) {
  signal?.throwIfAborted();
  if (data.length > MAX) throw Error("Archive size outside supported range");
  const entries: Entry[] = [];
  const members = new Map<string, Buffer>();
  const wanted = new Set(selected.map((name) => safeName(name).toLowerCase()));
  const seen = new Set<string>();
  const zip = await yauzl.fromBufferPromise(data, { strictFileNames: true, validateEntrySizes: true });
  try {
    if (zip.entryCount > LIMIT) throw Error("Too many entries");
    for await (const item of zip.eachEntry()) {
      signal?.throwIfAborted();
      const name = safeName(item.fileName.replace(/\/$/, ""));
      if (((item.externalFileAttributes >>> 16) & 0xf000) === 0xa000) throw Error("Archive symlink");
      if (item.fileName.endsWith("/")) continue;
      entries.push({ name, bytes: item.uncompressedSize });
      const key = name.toLowerCase();
      if (!wanted.has(key)) continue;
      if (seen.has(key)) throw Error("Ambiguous ZIP member " + name);
      seen.add(key);
      if (!selected.includes(name)) continue;
      if (sensitive(name) || name.split("/").some((n) => n.startsWith(".")))
        throw Error("Restricted ZIP member");
      if (item.uncompressedSize > 1_000_000 || item.isEncrypted())
        throw Error("Encrypted or oversized ZIP member " + name);
      const stream = await zip.openReadStreamPromise(item);
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of stream) {
        signal?.throwIfAborted();
        if ((size += chunk.length) > item.uncompressedSize) throw Error("Invalid ZIP member size");
        chunks.push(chunk);
      }
      const bytes = Buffer.concat(chunks);
      if (size !== item.uncompressedSize || crc32(bytes) !== item.crc32)
        throw Error("ZIP member checksum mismatch: " + name);
      members.set(name, bytes);
    }
    signal?.throwIfAborted();
    return { entries, members };
  } finally {
    zip.close();
  }
}

export async function inspectZip(
  data: Buffer,
  sins: boolean,
  signal?: AbortSignal,
  member?: string,
  offset = 0,
) {
  if (sins && data.toString("latin1", 0, 2) !== "PK")
    throw Error(
      "Missing ZIP header. Skip this file as a template. Try mod_archive on a different .scenario from glob. " +
        scenarioHint,
    );
  const { entries, members } = await readZip(data, signal, member ? [member] : sins ? scenarioMembers : []);
  if (!member) return { entries, scenario: sins ? inspectScenario(members) : undefined };
  const bytes = members.get(member);
  if (!bytes) throw Error("Missing ZIP member " + member + ". Check the exact entry name with mod_archive.");
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (text.includes("\0")) throw Error("Binary ZIP member");
  const end = offset + 4000;
  return {
    entries,
    member: { name: member, text: text.slice(offset, end), nextOffset: end < text.length ? end : null },
  };
}

// Index only. Never unpack a third-party archive or execute its contents.
export async function archiveIndex(data: Buffer, signal?: AbortSignal) {
  signal?.throwIfAborted();
  if (data.length < 12 || data.length > MAX) throw Error("Archive size outside supported range");
  const magic = data.toString("latin1", 0, 4);
  if (magic.startsWith("PK")) return { format: "ZIP", entries: (await readZip(data, signal)).entries };
  const pak = magic === "PACK";
  if (!pak && !["IWAD", "PWAD"].includes(magic)) throw Error("Expected ZIP, PACK or WAD");
  const size = pak ? 64 : 16;
  const start = data.readUInt32LE(pak ? 4 : 8),
    count = pak ? data.readUInt32LE(8) / 64 : data.readUInt32LE(4);
  if (!Number.isInteger(count) || count > LIMIT || start < 12 || start + size * count > data.length)
    throw Error("Invalid archive directory");
  const entries: Entry[] = [];
  for (let i = 0; i < count; i++) {
    const p = start + i * size;
    const offset = data.readUInt32LE(p + (pak ? 56 : 0)),
      bytes = data.readUInt32LE(p + (pak ? 60 : 4));
    if (bytes && (offset < 12 || offset + bytes > data.length)) throw Error("Entry outside archive");
    const name = data.toString("latin1", p + (pak ? 0 : 8), p + (pak ? 56 : 16)).split("\0")[0];
    if (!/^[\x20-\x7e]+$/.test(name)) throw Error("Unsupported archive name");
    entries.push({ name: pak ? safeName(name) : name, offset, bytes });
  }
  return { format: magic, entries };
}
export function buildPackage(format: "zip" | "pak" | "wad", files: Item[]) {
  if (files.length < 1 || files.length > 256 || files.reduce((n, f) => n + f.data.length, 0) > MAX - 200000)
    throw Error("Package limits exceeded");
  const seen = new Set<string>();
  for (const f of files) {
    const key = safeName(f.name).toLowerCase();
    if (
      seen.has(key) ||
      ["__proto__", "constructor", "prototype"].some((n) => key.split("/").includes(n)) ||
      sensitive(key) ||
      key.split("/").some((k) => k.startsWith("."))
    )
      throw Error("Duplicate or restricted entry " + key);
    seen.add(key);
    if (format === "wad" && !/^[A-Z0-9_]{1,8}$/.test(f.name))
      throw Error("Use 1-8 uppercase lump characters");
    if (format === "pak" && !/^[\x20-\x7e]{1,55}$/.test(f.name))
      throw Error("PAK names must be printable ASCII up to 55 characters");
  }
  if (format === "zip") {
    const entries = Object.create(null);
    for (const f of files) entries[f.name] = f.data;
    return Buffer.from(zipSync(entries, { level: 6, mtime: new Date(2000, 0, 1) }));
  }
  const pak = format === "pak",
    size = pak ? 64 : 16;
  const start = 12 + files.reduce((n, f) => n + f.data.length, 0);
  const out = Buffer.alloc(start + size * files.length);
  out.write(pak ? "PACK" : "PWAD");
  out.writeUInt32LE(pak ? start : files.length, 4);
  out.writeUInt32LE(pak ? size * files.length : start, 8);
  let offset = 12;
  files.forEach(({ data, name }, i) => {
    data.copy(out, offset);
    const p = start + i * size;
    out.write(name, p + (pak ? 0 : 8), "ascii");
    out.writeUInt32LE(offset, p + (pak ? 56 : 0));
    out.writeUInt32LE(data.length, p + (pak ? 60 : 4));
    offset += data.length;
  });
  return out;
}
export async function modBytes(ctx: ToolContext, file: string) {
  ctx.signal?.throwIfAborted();
  if (ctx.workspace !== disk) {
    if (!inside(ctx.session.root, file)) throw Error("Outside virtual project");
    const binary = await ctx.workspace.readBinary?.(file);
    if (binary) return binary;
    const value = await ctx.workspace.read(file);
    if (value === null) throw Error("Missing virtual file");
    return Buffer.from(value);
  }
  await guard(ctx.session.root, file);
  const info = await lstat(file);
  if (!info.isFile() || info.size > MAX) throw Error("Expected regular file <=32 MiB");
  return readFile(file, { signal: ctx.signal });
}
async function createPackage(ctx: ToolContext, file: string, data: Buffer) {
  if (ctx.workspace !== disk) {
    if (!ctx.workspace.createBinary) throw Error("Virtual workspace does not support packages");
    return ctx.workspace.createBinary(file, data);
  }
  const root = ctx.session.root;
  await guard(root, file, true);
  await mkdir(path.dirname(file), { recursive: true });
  await guard(root, file, true);
  const temp = path.join(path.dirname(file), ".bridge-" + randomUUID());
  const h = await open(temp, "wx", 0o600);
  try {
    try {
      await h.writeFile(data);
      await h.sync();
    } finally {
      await h.close();
    }
    ctx.signal?.throwIfAborted();
    await guard(root, file, true);
    await link(temp, file);
  } finally {
    await unlink(temp).catch(() => {});
  }
}
const filename = { type: "string", minLength: 1, maxLength: 512 };
export const modArchive: Tool = {
  name: "mod_archive",
  access: "read",
  description:
    "Index Sins II .scenario, ZIP/JAR/PK3, Quake PAK or Doom WAD archives (32 MiB each) and report possible case-insensitive overrides in supplied load order. No extraction. For one ZIP, set member to an exact entry name to read UTF-8 text (1 MB max). Offset is zero-based characters for member or entry index for listings.",
  parameters: {
    type: "object",
    properties: {
      member: filename,
      archives: { type: "array", minItems: 1, maxItems: 8, uniqueItems: true, items: filename },
      offset: { type: "integer", minimum: 0 },
    },
    required: ["archives"],
  },
  async call(a, ctx) {
    const seen = new Map<string, string>(),
      conflicts: { name: string; earlier: string; later: string }[] = [],
      archives = [];
    const offset = Number(a.offset ?? 0);
    const member = a.member as string | undefined;
    if (member && (a.archives as string[]).length !== 1) throw Error("Select one ZIP for member reads");
    for (const requested of a.archives as string[]) {
      let name = requested;
      let data: Buffer;
      try {
        data = await modBytes(ctx, path.resolve(ctx.session.cwd, name));
      } catch (error) {
        const missing =
          (error as NodeJS.ErrnoException).code === "ENOENT" ||
          (error instanceof Error && error.message === "Missing virtual file");
        const artifact = path.join(ctx.session.root, "bridge-packages", name);
        if (
          !missing ||
          !/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,90}\.scenario$/.test(name) ||
          !ctx.session.packages?.[artifact]
        )
          throw error;
        data = await modBytes(ctx, artifact);
        name = artifact;
      }
      const sins = /\.scenario$/i.test(name);
      const zip = sins || member ? await inspectZip(data, sins, ctx.signal, member, offset) : undefined;
      const { format, entries } = zip
        ? { format: "ZIP", entries: zip.entries }
        : await archiveIndex(data, ctx.signal);
      // Standalone scenarios don't overlay each other's root JSON files.
      if (!sins)
        for (const e of entries) {
          const key = e.name.toLowerCase();
          if (seen.has(key)) conflicts.push({ name: e.name, earlier: seen.get(key)!, later: name });
          seen.set(key, name);
        }
      const archivePath = path.resolve(ctx.session.cwd, name);
      const digest = hash(data);
      const reference =
        ctx.session.packages?.[archivePath] === digest ? ctx.session.mapExamples?.[archivePath] : undefined;
      archives.push({
        name,
        ...(reference && {
          authoring:
            "New fixed chart from orbital design with logarithmically compressed radii and minimum moon clearance. Reference parsed separately using the same scenario validator: " +
            reference,
        }),
        format,
        sha256: digest,
        count: entries.length,
        ...zip,
        entries: member ? undefined : entries.slice(offset, offset + 60),
      });
    }
    return {
      content: JSON.stringify({
        possibleOverrides: conflicts.length,
        conflicts: conflicts.slice(0, 60),
        archives,
      }),
    };
  },
};
const textEncodings = ["windows-1252", "cp437", "shift_jis", "utf16le"];
export function legacyEncode(text: string, encoding: string) {
  if (!textEncodings.includes(encoding) || text.includes("\0"))
    throw Error("Expected text and a supported encoding");
  const encoded = iconv.encode(text, encoding);
  if (iconv.decode(encoded, encoding, { stripBOM: false }) !== text)
    throw Error("Text cannot round-trip through " + encoding);
  return encoded;
}

export const modText: Tool = {
  name: "mod_text",
  access: "read",
  description:
    "Read an explicitly encoded legacy text file (Windows-1252, CP437, Shift JIS or UTF-16LE) without changing it. Reject ambiguous conversions. Edit in a new UTF-8 source file and use mod_package with an encoding for export.",
  parameters: {
    type: "object",
    properties: {
      file_path: filename,
      encoding: { type: "string", enum: textEncodings },
      offset: { type: "integer", minimum: 1 },
    },
    required: ["file_path", "encoding"],
  },
  async call(a, ctx) {
    const bytes = await modBytes(ctx, path.resolve(ctx.session.cwd, String(a.file_path)));
    if (bytes.length > 1000000) throw Error("Expected text up to 1 MB");
    const enc = String(a.encoding);
    if (!textEncodings.includes(enc)) throw Error("Unsupported encoding");
    const text = iconv.decode(bytes, enc, { stripBOM: false });
    if (!legacyEncode(text, enc).equals(bytes)) throw Error("Text cannot round-trip identically");
    const offset = Number(a.offset ?? 1);
    const lines = text.split(/\r?\n/);
    return {
      content: JSON.stringify({
        encoding: enc,
        sha256: hash(bytes),
        total: lines.length,
        offset,
        lines: lines.slice(offset - 1, offset + 198).map((line) => line.slice(0, 1500)),
      }),
    };
  },
};
export const modPackage: Tool = {
  name: "mod_package",
  access: "write",
  effect: "edit",
  needsApproval: true,
  description:
    "Create a Sins II .scenario (ZIP of scenario_info.json, galaxy_chart_fillings.json and either galaxy_chart.json or galaxy_chart_generator_params.json), ZIP, PK3, Quake PAK or Doom PWAD under bridge-packages/ from explicitly named original mod files. Give a filename only and source-to-entry mappings. No overwrite, installation, extraction or execution. WAD entries use uppercase lump names. Optional entry encoding converts UTF-8 text for legacy games, otherwise bytes are unchanged.",
  parameters: {
    type: "object",
    properties: {
      output: { type: "string", pattern: "^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,90}\\.(zip|pk3|pak|wad|scenario)$" },
      files: {
        type: "array",
        minItems: 1,
        maxItems: 256,
        items: {
          type: "object",
          properties: { source: filename, name: filename, encoding: { type: "string", enum: textEncodings } },
          required: ["source", "name"],
          additionalProperties: false,
        },
      },
    },
    required: ["output", "files"],
  },
  prepare: preparePackage,
  async call() {
    throw Error("Prepared approval required");
  },
};

export async function preparePackage(
  a: Record<string, unknown>,
  ctx: ToolContext,
  design?: {
    items: Item[];
    example: string;
    corrections: string[];
    source?: { file: string; sha256: string };
  },
) {
  const requested = safeName(String(a.output));
  let output = requested;
  if (output.includes("/") || !/\.(zip|pk3|pak|wad|scenario)$/.test(output))
    throw Error("Expected package filename only");
  const directory = path.join(ctx.session.root, "bridge-packages");
  let file = path.join(directory, output);
  for (let suffix = 2; ; suffix++) {
    let exists: boolean;
    if (ctx.workspace === disk) {
      await guard(ctx.session.root, file, true);
      exists = !!(await lstat(file).catch((e: NodeJS.ErrnoException) => {
        if (e.code !== "ENOENT") throw e;
      }));
    } else {
      if (!ctx.workspace.createBinary || !ctx.workspace.readBinary)
        throw Error("Virtual workspace does not support packages");
      exists = !!design && (await ctx.workspace.readBinary(file)) !== null;
    }
    if (!exists) break;
    if (!design || suffix > 100)
      throw Error(
        "Package already exists at " +
          file +
          ". Inspect it with mod_archive. For changed sources choose a new output filename.",
      );
    // Only new orbital designs may propose a different name. Approval shows
    // the final destination. Exclusive creation still protects against races.
    output = path.basename(requested, ".scenario").slice(0, 86) + "-" + suffix + ".scenario";
    file = path.join(directory, output);
  }
  const format = output.endsWith(".wad") ? "wad" : output.endsWith(".pak") ? "pak" : "zip";
  const read = async () => {
    const items: Item[] = [],
      sources = [];
    let bytes = 0;
    for (const { name, source, encoding } of a.files as {
      source: string;
      name: string;
      encoding?: string;
    }[]) {
      const pathName = path.resolve(ctx.session.cwd, source);
      if (!inside(ctx.session.root, pathName)) throw Error("Package sources must be inside project");
      const raw = await modBytes(ctx, pathName);
      if (encoding && raw.length > 1000000) throw Error("Text conversion exceeds 1 MB");
      const data = encoding
        ? legacyEncode(new TextDecoder("utf-8", { fatal: true }).decode(raw), encoding)
        : raw;
      if ((bytes += data.length) > MAX) throw Error("Package too large");
      items.push({ name, data });
      sources.push({
        name,
        source,
        encoding,
        bytes: data.length,
        sha256: hash(raw),
        entrySha256: hash(data),
      });
    }
    return { items, sources };
  };
  const initial = design ? { items: design.items, sources: [] } : await read();
  const data = buildPackage(format, initial.items);
  const scenario = output.endsWith(".scenario");
  if (scenario && initial.items.some((item) => !scenarioMembers.includes(item.name)))
    throw Error("Expected only Sins II root JSON entries");
  const indexed = scenario
    ? await readZip(data, ctx.signal, scenarioMembers)
    : await archiveIndex(data, ctx.signal);
  const validation = "members" in indexed ? inspectScenario(indexed.members, true) : undefined;
  if (
    indexed.entries.length !== initial.items.length ||
    initial.items.some((i) => !indexed.entries.some((e) => e.name === i.name && e.bytes === i.data.length))
  )
    throw Error("Package verification failed");
  const stamp = hash(data);
  const report = {
    file,
    scenario: validation,
    preserved: requested !== output ? requested : undefined,
    sha256: stamp,
    bytes: data.length,
    files: design ? design.items.map((i) => ({ name: i.name, bytes: i.data.length })) : initial.sources,
    example: design?.example,
    designSource: design?.source,
    corrections: design?.corrections.length ? design.corrections : undefined,
    ...(scenario && ctx.session.cwd === ctx.session.root && !ctx.session.goal?.command
      ? {
          nextTool: "diagnostics",
          staticCheck: "bridge --inspect-mod bridge-packages/" + output,
          then: "git_diff",
        }
      : {}),
  };
  const summary = JSON.stringify(report);
  return {
    proposal:
      design && validation && "connected" in validation && report.staticCheck
        ? { digest: stamp, target: requested, check: report.staticCheck, facts: chartFacts(validation) }
        : undefined,
    preview: validation
      ? [
          file,
          stamp,
          report.preserved && "Keeping existing " + report.preserved,
          report.example,
          report.designSource && JSON.stringify(report.designSource),
          ...(report.corrections ?? []),
          ...report.files.map((f) => JSON.stringify(f)),
          ...Object.entries(validation).map(
            ([key, value]) =>
              JSON.stringify(key) +
              ": " +
              (Array.isArray(value) && value.length > 1
                ? "\n" + value.map((x) => "  " + JSON.stringify(x)).join("\n")
                : JSON.stringify(value)),
          ),
        ]
          .filter(Boolean)
          .join("\n")
      : JSON.stringify(report, null, 2),
    async execute() {
      if (design?.source && hash(await modBytes(ctx, design.source.file)) !== design.source.sha256)
        throw Error("Map design changed during approval");
      const current = design ? initial : await read();
      if (JSON.stringify(current.sources) !== JSON.stringify(initial.sources))
        throw Error("Package input changed during approval");
      ctx.signal?.throwIfAborted();
      await createPackage(ctx, file, data);
      try {
        if (hash(await modBytes(ctx, file)) !== stamp) throw Error("Package mismatch");
      } catch {
        throw new UnknownOutcome("Package created but unreadable or changed. Inspect " + file);
      }
      (ctx.session.packages ??= {})[file] = stamp;
      if (design) (ctx.session.mapExamples ??= {})[file] = design.example;
      // A successful export resolves a rejected attempt to write the same
      // scenario name as plain text. Keep unrelated edit failures blocking.
      if (scenario) {
        const target = path.resolve(ctx.session.cwd, output);
        if (ctx.session.editFailures[target]?.includes(scenarioHint)) delete ctx.session.editFailures[target];
      }
      const inputs = (ctx.session.packagedSources ??= {});
      // A rebuild supersedes only that export recipe. The same input can
      // also ship in another format, encoding, order or archive location.
      const recipes = (ctx.session.packageRecipes ??= {});
      const recipe = hash(
        Buffer.from(
          JSON.stringify([
            design?.source?.file ?? (design ? output : path.extname(output)),
            ...initial.sources.map((x) => [path.resolve(ctx.session.cwd, x.source), x.name, x.encoding]),
          ]),
        ),
      );
      const sources = Object.fromEntries(
        initial.sources.map((x) => [path.resolve(ctx.session.cwd, x.source), x.sha256]),
      );
      if (design?.source) sources[design.source.file] = design.source.sha256;
      for (const [prior, signature] of Object.entries(recipes)) {
        if (recipe !== signature) continue;
        delete inputs[prior];
        delete recipes[prior];
      }
      recipes[file] = recipe;
      inputs[file] = sources;
      ctx.session.patches = clip(ctx.session.patches + "\nCreated mod package " + summary, 64000);
      return { content: summary, edited: [file] };
    },
  };
}
