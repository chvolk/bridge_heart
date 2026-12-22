import { readFile } from "node:fs/promises";
import { duel } from "./duel.js";
import path from "node:path";
import { createServer } from "node:http";
import ts from "typescript";
import { agentLoop, createSession } from "../src/agent/loop.js";
import { detectServer } from "../src/api/client.js";
import { fileReadTool } from "../src/tools/fileRead.js";
import { fileEditTool, fileWriteTool, multiEditTool, type Workspace } from "../src/tools/files.js";
import { todoTool } from "../src/tools/workflow.js";
import type { Tool } from "../src/tools/types.js";

const goal = process.argv.includes("--goal");
const root = path.resolve("/virtual");
const names = ["index.html", "style.css", "game.js"];
const files = new Map<string, string>();
const workspace: Workspace = {
  async read(key) {
    return files.get(path.basename(key)) ?? null;
  },
  async publish(key, before, after) {
    const name = path.basename(key);
    if (!names.includes(name) || path.dirname(key) !== root || after.length > 120000)
      throw Error("Use only index.html, style.css, game.js at project root.");
    if ((files.get(name) ?? null) !== before) throw Error("Stale edit");
    files.set(name, after);
  },
};
// Condensed mechanics, not game text or assets. See the benchmark notes for sources.
const notes = {
  market:
    "Star Realms official Learn to Play: one replenishing trade row from a common supply, purchases go into each player's discard and cycle through personal decks. Matching factions enable ally abilities.",
  evolution:
    "Pokemon TCG official rules: evolving an existing creature upgrades it while retaining prior investments like attached energy. Consider upgrades to lasting engines.",
  reaction:
    "Yu-Gi-Oh official rulebook: a set trap can trigger in response to a later event. Consider a delayed countermeasure.",
  resource:
    "Magic official How to Play: permanents stay in play, tapping spends a resource until refresh. Attackers can leave fewer available blockers.",
};
function diagnostics() {
  const errors = names.filter((n) => !files.get(n)).map((n) => "Missing " + n);
  const html = files.get("index.html") ?? "";
  if (!html.includes("game.js") || !html.includes("style.css")) errors.push("Link both JS and CSS.");
  const result = ts.transpileModule(files.get("game.js") ?? "", {
    fileName: "game.js",
    reportDiagnostics: true,
    compilerOptions: { allowJs: true, target: ts.ScriptTarget.ES2022 },
  });
  for (const d of result.diagnostics ?? [])
    errors.push(
      "Line " +
        (1 + (d.file?.getLineAndCharacterOfPosition(d.start ?? 0).line ?? 0)) +
        " " +
        ts.flattenDiagnosticMessageText(d.messageText, " "),
    );
  return {
    content:
      errors.join("\n") || "JS syntax and file references pass. No runtime execution. Review game logic.",
    isError: errors.length > 0,
  };
}
const tools: Tool[] = [
  fileReadTool,
  fileEditTool,
  fileWriteTool,
  multiEditTool,
  todoTool,
  {
    name: "research",
    description: "Read curated mechanics notes from four official rule sources.",
    parameters: { type: "object", properties: {} },
    async call() {
      return { content: JSON.stringify(notes) };
    },
  },
  {
    name: "diagnostics",
    description: goal
      ? "Use command duel to exercise a 10-round match and all card effects in sandboxed Chromium."
      : "Check syntax and required files in memory.",
    effect: "verify",
    parameters: goal
      ? { type: "object", properties: { command: { type: "string", enum: ["duel"] } }, required: ["command"] }
      : { type: "object", properties: {} },
    async call(_, ctx) {
      const syntax = diagnostics();
      return goal && !syntax.isError ? duel(files, ctx.signal) : syntax;
    },
  },
  {
    name: "git_diff",
    description: "Review all changes in memory.",
    effect: "review",
    parameters: { type: "object", properties: {} },
    async call(_, ctx) {
      if (goal) return { content: ctx.session.patches || "No changes yet." };
      return { content: [...files].map(([n, v]) => n + "\n" + v).join("\n") };
    },
  },
];
const server = await detectServer(process.env.BH_MODEL);
const session = createSession(
  server.model,
  server.contextWindow,
  goal
    ? "You are Bridge, a coding agent. Use tools to fix the existing virtual game. Only file tools are available for changes. Start with diagnostics, then use file_read and file_edit for targeted fixes. Run diagnostics and git_diff after your last edit. Reply briefly immediately after success."
    : "You are Bridge, a coding agent. Use structured tools. First call research, then todo_write. Build the app yourself in the virtual project. Use file_write for new files. After coding run diagnostics and git_diff, fix errors, mark todos done and give a short final answer. Avoid redundant tool calls.",
);
session.root = session.cwd = root;
const originalPrompt = `Make an original, small engine-builder card game webapp versus a strategic computer opponent. Combine all four researched ideas into a coherent new game with an original theme and card names. Shared face-up market and supply, personal draw/discard cycling, persistent upgrades, reactions, renewable resources. A working duel matters most. Both players use the same rules. No copyrighted assets, characters or text. Include visible costs, effects, turn log, rules, win/loss and restart. Make a beautiful playable compact illustrated tabletop with distinct card art via inline SVG or CSS, visual hierarchy, clear legal actions and responsive mobile layout. Open directly into a playable match. Use only three files in root: index.html, style.css, game.js (classic script). Offline no imports, storage, network, external assets or eval. Keep scope tight: about 8-12 card types. Aim for under 300 lines of JS. Write one file per call. No runtime available, mentally trace first round and deck recycling.`;
const repair = !goal && process.argv.includes("--repair");
const port = repair ? 38418 : 38417;
if (repair) {
  const previous = (await (await fetch("http://127.0.0.1:38417/", { redirect: "error" })).json()) as Record<
    string,
    string
  >;
  for (const name of names) {
    if (typeof previous[name] !== "string") throw Error("Incomplete virtual project");
    files.set(name, previous[name]);
  }
}
if (goal) {
  for (const name of names)
    files.set(
      name,
      await readFile(new URL("../examples/galactic-engineers/play/" + name, import.meta.url), "utf8"),
    );
  const source = files.get("game.js")!;
  const damaged = source
    .replace("g.round++;", "g.round += 0;")
    .replace("if (id === 0) p.energy += 2;", "if (id === 0) p.energy += 0;")
    .replace("rival.materials += 2;", "rival.materials += 0;");
  if (
    !damaged.includes("g.round += 0;") ||
    !damaged.includes("if (id === 0) p.energy += 0;") ||
    !damaged.includes("rival.materials += 0;")
  )
    throw Error("Fixture no longer matches the game.");
  files.set("game.js", damaged);
}
const prompt = goal
  ? '/goal --check "duel" Fix Galactic Engineers until a full 10-round AI match, restart and every card effect work. Run diagnostics with command duel first. Diagnose each failure using file_read, repair game.js and keep iterating. Preserve all rules, tests and descriptions. Verify and review.'
  : repair
    ? `Repair Galactic Engineers. First read index.html and game.js. Preserve the original theme, HTML IDs and CSS. Browser reports null textContent on both score elements, double init and broken buttons. Add missing score elements and fix game logic. Rewrite game.js concisely using file_write if helpful. Use one init and a synchronized end turn: human finishes, AI acts and always finishes automatically, then next round. 10 full rounds. Only allow human clicks on own hand and market; no stale timers after restart. Use a real shared market deck independent of small personal starter decks. Purchase to discard only, immediately refill market, discard unused hand at end and draw three with reshuffle. Both players buy and play by same rules. Ensure base income avoids deadlocks. Buildings persist and score, upgrades actually double production, reactions arm and trigger on opponent action, no placeholder effects. Provide meaningful AI priorities, visible costs, matching effects and accurate rules. Keep CSS unchanged, focus on functionality. No imports, external resources, eval or storage. Finish with diagnostics, git_diff, todo_write.`
    : originalPrompt;
// Local review endpoint serves inert JSON only, never model-controlled HTML.
const web = createServer((req, res) => {
  if (req.method !== "GET" || req.headers.host !== "127.0.0.1:" + port || req.url !== "/") {
    res.writeHead(404).end();
    return;
  }
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  res.setHeader("Content-Type", "application/json");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(Object.fromEntries(files)));
});
if (!goal) web.listen(port, "127.0.0.1");
web.on("error", (err) => {
  console.error(err.message);
  process.exit(1);
});
if (!goal) console.log("Virtual workspace. Inspect JSON at http://127.0.0.1:" + port + "/.");
let completed = false;
for await (const e of agentLoop(prompt, session, {
  workspace,
  tools,
  signal: AbortSignal.timeout(1200000),
  approve: async () => ({ allow: true }),
})) {
  if (e.type === "tool_result")
    console.log(
      e.name.replace(/[^a-z_]/gi, ""),
      e.isError ? JSON.stringify(e.content.slice(0, 200)) : "ok",
      [...files].map(([n, v]) => n + " " + v.length),
    );
  if (e.type === "notice" || e.type === "error") console.log(JSON.stringify(e.message));
  if (e.type === "turn_complete") {
    completed = true;
    console.log(JSON.stringify(e.message.content));
  }
}
if (!completed || diagnostics().isError || !session.reviewed || !session.verification.startsWith("Passed"))
  process.exitCode = 1;
if (!goal) {
  console.log("Done. JSON available on loopback for review for 15 minutes.");
  setTimeout(() => web.close(), 900000);
} else console.log("Goal status", session.goal?.status, "checks", session.goal?.attempts);
