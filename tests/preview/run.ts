import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { agentLoop, createSession } from "../../src/agent/loop.js";
import { detectServer } from "../../src/api/client.js";
import { fileReadTool } from "../../src/tools/fileRead.js";
import { fileWriteTool } from "../../src/tools/files.js";
import { globTool, grepTool, repositoryMap } from "../../src/tools/repository.js";
import type { Tool } from "../../src/tools/types.js";
import { preview, snapshot, settings } from "./project.js";

const [source, profile, seedArg = "101"] = process.argv.slice(2);
if (!source || !profile) throw Error("Expected frontend root and trusted offline fixture JSON");
const config = settings.parse(JSON.parse(await readFile(profile, "utf8")));
const project = await snapshot(source, config);
if (
  [process.env.BH_BASE_URL, process.env.OLLAMA_BASE_URL].some(
    (url) => url && !/^http:\/\/(spark\.home|192\.168\.1\.114):11510\/v1\/?$/.test(url),
  )
)
  throw Error("Use Karen for private previews");
const server = await detectServer("qwen3-coder");
const dir = ".bridge-bench/preview-" + randomUUID().slice(0, 13);
await mkdir(dir, { recursive: true });
console.log(dir, server.contextWindow, "tokens", Object.keys(project.files).length, "files");
const root = project.virtualRoot;
let recipe: string | null = null;
const plan = path.resolve(root, "preview.json");
const workspace = {
  ...project.workspace,
  writableFiles: ["preview.json"],
  async read(key: string) {
    if (key === plan) return recipe;
    return project.workspace.read(key);
  },
  async publish(key: string, prior: string | null, next: string) {
    if (key !== plan || recipe !== prior || next.length > 512)
      throw Error("Only a small preview.json is writable");
    recipe = next;
  },
};
const session = createSession(
  server.model,
  server.contextWindow,
  "You work in an offline Vite monorepo sandbox. Use structured tools to discover how the real frontend starts. Files are read only except for preview.json. Startup manifests, entry points and route declarations are readable. The browser controller has already installed dependencies from the lockfile and supplies synthetic HTTP fixtures. No shell, auth, database or remote service access. Run diagnostics with command test then git_diff after editing.",
);
session.cwd = session.root = root;
const schema = z.object({ workspace: z.string(), script: z.literal("dev"), route: z.string() }).strict();
const evidence: unknown[] = [];
let verified: string | null = null;
async function check(width: number, signal?: AbortSignal) {
  try {
    if (!recipe) throw Error("Write preview.json first");
    const { workspace, route } = schema.parse(JSON.parse(recipe));
    const { png, sample, logs, ...result } = await preview(project, config, workspace, route, width, signal);
    const passed =
      !result.failures.length &&
      !!png &&
      !!sample &&
      result.status === 200 &&
      result.path === route &&
      result.width === width &&
      result.overflow !== undefined &&
      result.overflow <= 1 &&
      !!result.css &&
      (!config.disclosure || result.disclosureChecked === true) &&
      config.required.every((key) => result.endpoints.includes(key));
    evidence.push({ ...result, passed });
    if (passed && png) {
      const bytes = Buffer.from(png, "base64");
      if (
        bytes.length > 1500000 ||
        bytes.readUInt32BE(0) !== 0x89504e47 ||
        bytes.readUInt32BE(16) !== width ||
        bytes.readUInt32BE(20) !== 900
      )
        throw Error("Invalid screenshot");
      await writeFile(dir + "/" + evidence.length + "-" + width + ".png", bytes, { flag: "wx" });
      if (width === 390) verified = recipe;
    }
    console.log("browser", width, passed, result.failures.slice(0, 1));
    return {
      isError: !passed,
      content: JSON.stringify({
        ...result,
        passed,
        fixture: "Synthetic, no live backend",
        logs: passed ? undefined : logs,
      }),
    };
  } catch (e) {
    return { isError: true, content: String(e).slice(0, 650) };
  }
}
const tools: Tool[] = [
  fileReadTool,
  fileWriteTool,
  globTool,
  grepTool,
  repositoryMap,
  {
    name: "diagnostics",
    effect: "verify",
    description:
      "Use command test. Launch Vite from preview.json and inspect the requested page in offline Chromium.",
    parameters: {
      type: "object",
      properties: { command: { type: "string", enum: ["test"] } },
      required: ["command"],
    },
    async call(_, ctx) {
      return check(1366, ctx.signal);
    },
  },
  {
    name: "git_diff",
    effect: "review",
    description: "Review preview.json.",
    parameters: { type: "object", properties: {} },
    async call() {
      return { content: recipe ?? "No edits" };
    },
  },
];
const started = Date.now();
const prompt =
  '/goal --check "test" Get ' +
  config.target +
  " running from this repository in the offline browser. Identify the serving workspace and page path from source, then write preview.json with exactly three string fields: workspace (directory), script (npm script name) and route (absolute page path). Start it with diagnostics and verify. No changes to the application. Explain what remains untested.";
let outcome = "";
const calls: string[] = [];
for await (const e of agentLoop(prompt, session, {
  workspace,
  tools,
  adaptive: true,
  team: false,
  coderTrial: { profile: "baseline", seed: Number(seedArg) },
  signal: AbortSignal.timeout(420000),
  maxTurns: 22,
  approve: async (req) => ({ allow: req.tool === "file_write" && req.args.file_path === "preview.json" }),
  verify: (signal) => check(390, signal),
  verificationScope: "Synthetic API fixtures only. No live session, database or production integration.",
})) {
  if (e.type === "tool_start") {
    calls.push(e.name);
    console.log(e.name, String(e.args.file_path ?? e.args.pattern ?? "").slice(0, 120));
  }
  if (e.type === "tool_result" && e.isError) console.log("error", e.content.slice(0, 165));
  if (e.type === "turn_complete" || e.type === "error") outcome = e.type;
}
const passed = !!verified && verified === recipe && outcome === "turn_complete";
const result = {
  passed,
  outcome,
  layout: process.env.BH_CACHE_LAYOUT === "stable" ? "stable" : "default",
  image: project.tag,
  snapshot: createHash("sha256")
    .update(JSON.stringify([config, project.files]))
    .digest("hex"),
  files: Object.keys(project.files).length,
  readable: project.visible.size,
  seconds: (Date.now() - started) / 1000,
  context: server.contextWindow,
  seed: Number(seedArg),
  calls,
  evidence,
  recipe: verified,
  requestLog: session.route?.requestLog,
};
await writeFile(dir + "/report.json", JSON.stringify(result, null, 2), { flag: "wx" });
console.log({ passed, outcome, seconds: result.seconds, recipe: verified });
if (!passed) process.exitCode = 1;
