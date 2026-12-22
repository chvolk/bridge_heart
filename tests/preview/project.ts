import path from "node:path";
import { lstat, readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { z } from "zod";
import { guard, sensitive } from "../../src/tools/scope.js";
import { isolated } from "../../src/tools/lab.js";
import { redact } from "../../src/tools/redact.js";
import type { Workspace } from "../../src/tools/files.js";

const folder = z.string().regex(/^[\w-]+$/);
export const settings = z.object({
  roots: z.array(folder).min(1),
  assets: z.array(z.string().regex(/^[\w-]+(?:\/[\w-]+)*\.(css|png)$/)).default([]),
  staticRoot: z
    .string()
    .regex(/^[\w-]+(?:\/[\w-]+)*$/)
    .optional(),
  heading: z.string().min(1),
  target: z.string().min(1),
  route: z.string().regex(/^\/(?!\/)[\w/-]*$/),
  mocks: z.record(z.unknown()),
  required: z.array(z.string()).min(1),
  emptyText: z.string().min(1).optional(),
  disclosure: z.string().min(1).optional(),
  readable: z.array(z.string()).default([]),
});
export type Profile = z.infer<typeof settings>;
export function eligible(name: string) {
  return (
    !sensitive(name) &&
    !/[\\:\x00-\x1f]/.test(name) &&
    !name
      .split("/")
      .some(
        (s) =>
          !s ||
          s.startsWith(".") ||
          /^(node_modules|dist|build|coverage|fixtures?|__.*__|tests?|data|datasets?|mocks?)$/i.test(s),
      ) &&
    !/\.((spec|test|stories)\.|d\.ts$)/i.test(name) &&
    /\.(?:tsx?|jsx?|mjs|css|svg|webp|jpg|png|woff2?|ico|html)$/.test(name)
  );
}

export async function snapshot(source: string, config: Profile) {
  const root = path.resolve(source);
  const files: Record<string, string> = Object.create(null);
  const visible = new Map<string, string>();
  const spaces: string[] = [];
  const virtualRoot = path.resolve("/bridge-preview");
  let bytes = 0;
  async function add(name: string, show = false) {
    if (sensitive(name) || name.split("/").includes("node_modules")) throw Error("Restricted file");
    const full = path.resolve(root, name);
    await guard(root, full);
    const info = await lstat(full);
    if (!info.isFile() || info.size > 2_000_000 || (bytes += info.size) > 21_000_000)
      throw Error("Snapshot too large or not a file");
    const data = await readFile(full);
    files[name] = data.toString("base64");
    if (show || config.readable.some((glob) => path.matchesGlob(name, glob)))
      visible.set(name, redact(data.toString("utf8")));
  }
  async function visit(dir: string) {
    const base = path.resolve(root, dir);
    await guard(root, base);
    for (const d of await readdir(base, { withFileTypes: true })) {
      const name = dir + "/" + d.name;
      if (d.isDirectory() && eligible(name + "/file.ts")) await visit(name);
      if (d.isFile() && eligible(name)) await add(name);
    }
  }
  await add("package.json", true);
  for (const w of config.roots) {
    await add(w + "/package.json", true);
    const pkg = JSON.parse(Buffer.from(files[w + "/package.json"], "base64").toString());
    if (pkg.scripts?.dev === "vite") spaces.push(w);
    for (const part of ["src", "public"])
      await visit(w + "/" + part).catch((e) => {
        if (e.code !== "ENOENT") throw e;
      });
    for (const name of [
      "index.html",
      "vite.config.ts",
      "vite.config.js",
      "tailwind.config.js",
      "postcss.config.js",
      "tsconfig.json",
    ])
      await add(w + "/" + name, true).catch((e) => {
        if (e.code !== "ENOENT") throw e;
      });
  }
  for (const name of config.assets) await add(name);
  const lock = path.resolve(root, "package-lock.json");
  await guard(root, lock);
  const tag =
    "bridge-preview:" +
    createHash("sha256")
      .update(await readFile(lock))
      .digest("hex")
      .slice(0, 20);
  const workspace: Workspace = {
    writableFiles: [],
    async list() {
      return Object.keys(files);
    },
    async read(key) {
      const name = path.relative(virtualRoot, key).split(path.sep).join("/");
      if (Object.hasOwn(files, name) && !visible.has(name)) {
        const nearby = [...visible.keys()]
          .filter((f) => path.posix.dirname(f) === path.posix.dirname(name))
          .slice(0, 4);
        throw Error(
          "File is included in the browser build but excluded from model reads. Do not retry it. " +
            (nearby.length
              ? "Readable siblings: " + nearby.join(", ")
              : "Search route declarations with grep or inspect the workspace manifest."),
        );
      }
      return visible.get(name) ?? null;
    },
    async publish() {
      throw Error("Read-only preview");
    },
  };
  return { files, spaces, workspace, virtualRoot, tag, visible };
}

export async function preview(
  project: Awaited<ReturnType<typeof snapshot>>,
  config: Profile,
  space: string,
  route: string,
  width: number,
  signal?: AbortSignal,
  capture = true,
) {
  if (!project.spaces.includes(space))
    throw Error("Choose a workspace with a Vite dev script. Inspect its package.json.");
  if (route !== config.route)
    throw Error("This is not the requested page. Inspect the route declarations for the target.");
  const script = await readFile(new URL("./launch.py", import.meta.url), "utf8");
  const program = await readFile(new URL("./runner.cjs", import.meta.url), "utf8");
  const raw = await isolated(
    script,
    {
      files: project.files,
      space,
      route,
      width,
      heading: config.heading,
      mocks: config.mocks,
      required: config.required,
      staticRoot: config.staticRoot,
      emptyText: config.emptyText,
      disclosure: config.disclosure,
      capture,
      program,
    },
    signal,
    80000,
    2_800_000,
    project.tag,
  );
  return z
    .object({
      width: z.number(),
      disclosureChecked: z.boolean().optional(),
      heading: z.string(),
      status: z.number(),
      failures: z.array(z.string()),
      endpoints: z.array(z.string()),
      blocked: z.number(),
      css: z.number().optional(),
      overflow: z.number().optional(),
      sample: z.string().optional(),
      path: z.string().optional(),
      logs: z.string().optional(),
      png: z.string().optional(),
    })
    .parse(JSON.parse(raw));
}
