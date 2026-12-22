import { runInteractive } from "./interactive.js";
import { projectMemory } from "./agent/memory.js";
import { describe, readProviders, providerTools, type Provider } from "./tools/providers.js";
import { allTools } from "./tools/index.js";
import { SessionStore } from "./agent/store.js";
import { stripVTControlCharacters } from "node:util";
import chalk from "chalk";
import { createSession } from "./agent/loop.js";
import { detectServer, target } from "./api/client.js";
import { runPrintMode } from "./print.js";

// ── Arguments ────────────────────────────────────────────────────────
const USAGE = `Usage: bridge [model] [options]

  -m, --model <name>    qwen3-coder (default), qwen3.6, turing, or a custom server model
  --check-model         Check model identity and context without sending a prompt
  -y, --yolo            Auto-approve commands, writes, network requests and MCP calls
  -p, --print <prompt>  Run one prompt non-interactively and exit
  /goal <objective>     In chat, keep working until verified
  /goal --step "cmd" "label" --check "final" <objective>   Run ordered prerequisite checks
  --single              Disable specialist passes for goals
  --team                Force specialist passes for goals (default is adaptive)
  --inspect-mod <path>  Offline manifest, Lua or archive inspection (repeat for multiple inputs)
  --installed-mod <id=version>  Supply an installed dependency for --inspect-mod
  --mcp <names>         Enable trusted providers from ~/.bridge/providers.json (comma-separated)
  --mcp-check <names>   Start named trusted providers and check discovery, then disconnect
  --mcp-policy          Narrow allowed tools using bridge.providers.json in this directory
  --mcp-list            Inspect configured providers without starting them
  --mcp-demo            Isolated Everything reference tools only (requires -p)
  --memory              Include current user-confirmed project notes (off by default)
  --memories            Inspect project notes including stale and expired entries
  --remember <key> <text>  Add or replace a note for 30 days
  --forget <key>        Delete a note
  --sessions            List saved sessions for this directory
  --resume <id>         Restore a saved conversation
  --continue            Restore the latest conversation
  --no-save             Disable session checkpoints for this run
  -h, --help            Show this help

Environment: BH_BASE_URL, BH_MODEL, BH_CONTEXT, BH_API_KEY, BH_AUTO_APPROVE=1
             BH_KAREN_LOCK=1, BH_PARALLEL_REVIEWS=0
             BH_TEMPERATURE, BH_SPECIALIST_TEMPERATURE, BH_CACHE_LAYOUT, BH_READ_ROOTS, BH_NETWORK_ORIGINS`;

let modelArg = process.env.BH_MODEL || process.env.BH_LARGE_MODEL || "";
let autoApprove = process.env.BH_AUTO_APPROVE === "1";
let resume: string | undefined;
let team: boolean | undefined;
let persist = true;
let mcpDemo = false;
const providers: Record<string, Provider> = Object.create(null);
let providerNames: string[] = [];
let checkMcp = false;
let listMcp = false;
let projectPolicy = false;
let memoryEnabled = false;
let memoryAction: string[] | undefined;
const modPaths: string[] = [],
  modVersions: string[] = [];
let listSessions = false;
let checkModel = false;
let printPrompt: string | null = null;
{
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "-y" || a === "--yolo") autoApprove = true;
    else if (a === "-p" || a === "--print") printPrompt = argv[++i] ?? "";
    else if (a === "--check-model") checkModel = true;
    else if (a === "-m" || a === "--model") {
      if (!argv[i + 1] || argv[i + 1].startsWith("-")) {
        console.error("Missing argument for " + a);
        process.exit(2);
      }
      modelArg = argv[++i];
    }
    else if (a === "--team" || a === "--single") team = a === "--team";
    else if (a === "--inspect-mod" || a === "--installed-mod") {
      if (!argv[i + 1] || argv[i + 1].startsWith("--")) {
        console.error("Missing argument for " + a);
        process.exit(2);
      }
      (a === "--inspect-mod" ? modPaths : modVersions).push(argv[++i]);
    } else if (a === "--mcp-policy") projectPolicy = true;
    else if (a === "--mcp-list") listMcp = true;
    else if (a === "--mcp" || a === "--mcp-check") {
      if (a === "--mcp-check") checkMcp = true;
      if (!argv[i + 1]) throw Error("--mcp requires names");
      providerNames.push(...argv[++i].split(","));
    } else if (a === "--mcp-demo") mcpDemo = true;
    else if (a === "--memory" || a === "--no-memory") memoryEnabled = a === "--memory";
    else if (a === "--memories") memoryAction = [a];
    else if (a === "--remember") memoryAction = [a, argv[++i] ?? "", argv[++i] ?? ""];
    else if (a === "--forget") memoryAction = [a, argv[++i] ?? ""];
    else if (a === "--sessions") listSessions = true;
    else if (a === "--no-save") persist = false;
    else if (a === "--continue") resume = "";
    else if (a === "--resume") {
      resume = argv[++i];
      if (!resume) {
        console.error("--resume requires a session ID");
        process.exit(2);
      }
    } else if (a === "-h" || a === "--help") {
      console.log(USAGE);
      process.exit(0);
    } else if (!a.startsWith("-")) modelArg = a;
    else {
      console.error("Unknown option " + a + ". Run bridge --help.");
      process.exit(2);
    }
  }
}

// ── Connect ──────────────────────────────────────────────────────────
async function connect() {
  try {
    return await detectServer(modelArg || undefined);
  } catch (err) {
    console.error(chalk.red(stripVTControlCharacters(err instanceof Error ? err.message : String(err))));
    process.exit(1);
  }
}
if (checkModel) {
  const server = await connect();
  console.log(JSON.stringify({ ...server, baseURL: target(server.model).baseURL }, null, 2));
  process.exit(0);
}
if (modPaths.length || modVersions.length) {
  try {
    if (
      printPrompt !== null ||
      resume !== undefined ||
      providerNames.length ||
      listMcp ||
      mcpDemo ||
      memoryAction ||
      listSessions
    )
      throw Error("Use --inspect-mod as a standalone command");
    const { inspectMods } = await import("./modInspect.js");
    const { result, failed } = await inspectMods(modPaths, modVersions);
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = failed ? 1 : 0;
  } catch (e) {
    console.error("Cannot inspect mods: " + stripVTControlCharacters(String(e)));
    process.exitCode = 2;
  }
  // Allow redirected JSON output to drain before exiting.
  await new Promise<void>((resolve) => process.stdout.write("", () => resolve()));
  process.exit(process.exitCode);
}
if (
  mcpDemo &&
  (printPrompt === null || resume !== undefined || listSessions || /^\/goal\b/i.test(printPrompt.trim()))
) {
  console.error("Use --mcp-demo with a standalone -p prompt. Sessions and goals are disabled in the demo.");
  process.exit(2);
}
if (projectPolicy && !listMcp && !providerNames.length)
  throw Error("--mcp-policy requires --mcp-list or --mcp");
if (listMcp || providerNames.length) {
  if (mcpDemo) throw Error("Demo cannot load external providers");
  const catalog = await readProviders(projectPolicy);
  if (listMcp) {
    for (const [name, p] of Object.entries(catalog)) console.log(describe(name, p));
    process.exit(0);
  }
  for (const name of providerNames) {
    if (!Object.hasOwn(catalog, name)) throw Error("Unknown provider " + name);
    providers[name] = catalog[name];
    console.error("Enabled " + describe(name, providers[name]));
  }
}
if (checkMcp) {
  const group = providerTools(providers);
  const isolated = createSession("offline", 8192, "discovery");
  try {
    for (const t of group.tools.filter((t) => t.name.endsWith("_search"))) {
      const { disk } = await import("./tools/files.js");
      const response = await t.call(
        {},
        { session: isolated, workspace: disk, signal: AbortSignal.timeout(20000) },
      );
      console.log(t.name, response.content);
    }
  } finally {
    await group.close();
  }
  process.exit(0);
}
if (memoryAction) {
  const memory = await projectMemory(process.cwd());
  const [op, key, text] = memoryAction;
  if (op !== "--memories" && (!key || (op === "--remember" && !text))) {
    console.error("Expected " + op + " <key>" + (op === "--remember" ? " <text>" : ""));
    process.exit(2);
  }
  if (op === "--memories") console.log(JSON.stringify(await memory.list(), null, 2));
  else if (op === "--forget") await memory.forget(key);
  else await memory.remember(key, text);
  process.exit(0);
}
const store = new SessionStore(process.cwd());
if (listSessions) {
  for (const row of await store.list()) console.log(row.id, row.date.toISOString());
  process.exit(0);
}
const checkpoint = persist ? store.save.bind(store) : undefined;
const server = await connect();
if (mcpDemo && printPrompt !== null) {
  const prompt = printPrompt;
  try {
    const { withEverything, demoPrompt } = await import("./tools/mcpDemo.js");
    const code = await withEverything(async (tools, count) => {
      console.error("Everything MCP: " + tools.length + " enabled of " + count + " discovered");
      const isolated = createSession(server.model, server.contextWindow, demoPrompt);
      return runPrintMode(prompt, isolated, false, undefined, false, tools);
    });
    process.exit(code);
  } catch (err) {
    console.error("MCP demo failed:", err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
const session = createSession(server.model, server.contextWindow);
if (resume !== undefined) {
  await store.restore(session, resume || undefined).catch((err: Error) => {
    console.error("Cannot restore session: " + err.message);
    process.exit(1);
  });
  console.error(
    "Restored " +
      session.id +
      (session.active
        ? session.goal
          ? " (unfinished, type /goal resume)"
          : " (unfinished, type continue to resume)"
        : ""),
  );
}

const basePrompt = session.systemPrompt;
async function refreshMemory() {
  if (memoryEnabled) session.systemPrompt = basePrompt + (await (await projectMemory(session.root)).prompt());
}

if (printPrompt !== null) {
  const external = providerTools(providers);
  await refreshMemory();
  const code = await runPrintMode(printPrompt, session, autoApprove, checkpoint, team, [
    ...allTools,
    ...external.tools,
  ]).finally(() => external.close());
  process.exit(code);
}

runInteractive(session, {
  tools: allTools,
  checkpoint,
  team,
  autoApprove,
  providers,
  refreshMemory,
  memoryEnabled,
  reset: () => createSession(server.model, server.contextWindow),
});
