import { git, scopedDiff } from "./git.js";
import type { Todo } from "../agent/types.js";
import type { Tool } from "./types.js";
import { shellTool } from "./shell.js";
import { chartFacts, inspectionPath, summarizeFixedChart } from "./sins.js";
import { modArchive } from "./modArchives.js";

export const todoTool: Tool = {
  name: "todo_write",
  description: "Replace the complete plan. Keep finished items and update status as work proceeds.",
  parameters: {
    type: "object",
    required: ["todos"],
    properties: {
      todos: {
        type: "array",
        minItems: 1,
        maxItems: 40,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["task", "status"],
          properties: {
            task: { type: "string", pattern: "\\S", maxLength: 240 },
            status: { type: "string", enum: ["pending", "in_progress", "done"] },
          },
        },
      },
    },
  },
  async call(args, { session }) {
    session.todos = args.todos as Todo[];
    return { content: session.todos.map((t) => t.status + " " + t.task).join("\n") };
  },
};

export const diagnosticsTool: Tool = {
  ...shellTool,
  name: "diagnostics",
  effect: "verify",
  virtual: {
    description:
      "Only native archive verification is available. After creating a package, copy its staticCheck command exactly. No shell commands or file discovery.",
    accepts: (args) => !!inspectionPath(String(args.command)),
  },
  description:
    "Run one relevant test, type check, lint or build command through the shell. For a Sins II package, command 'bridge --inspect-mod bridge-packages/NAME.scenario' runs the built-in static inspector directly.",
  async call(args, ctx) {
    // The interactive PowerShell bridge alias is unavailable in a -NoProfile
    // child. Use the native inspector for supported local package paths.
    const file = inspectionPath(String(args.command));
    if (file) {
      const result = await modArchive.call({ archives: [file] }, ctx);
      const {
        archives: [archive],
      } = JSON.parse(result.content);
      if (archive.authoring && archive.scenario?.layout === "fixed") {
        return {
          observation: { digest: archive.sha256, facts: chartFacts(archive.scenario) },
          content: [
            "Static inspection of newly created ZIP " + archive.name + " (SHA-256 " + archive.sha256 + ")",
            "Reopened and checked JSON members and CRC: " +
              archive.entries.map((e: { name: string }) => e.name).join(", "),
            archive.authoring,
            summarizeFixedChart(archive.scenario),
            "Runtime behavior remains untested.",
          ].join("\n"),
        };
      }
      return result;
    }
    return shellTool.call(args, ctx);
  },
};

export const diffTool: Tool = {
  name: "git_diff",
  effect: "review",
  description:
    "Inspect staged and unstaged changes and untracked names at the project root. Read new files separately.",
  parameters: { type: "object", properties: {} },
  async call(_, { session, signal, workspace }) {
    const run = (...args: string[]) => git({ session, signal, workspace }, ...args);
    const edits = session.patches && "Bridge edits (in order):\n" + session.patches;
    try {
      const status = await run("status", "--short", "--", ".");
      const tree =
        status +
        (await scopedDiff({ session, signal, workspace }, true)) +
        (await scopedDiff({ session, signal, workspace }, false));
      return { content: edits + "\nWorking tree:\n" + (tree || "Clean working tree") };
    } catch (err) {
      if (!edits || signal?.aborted) throw err;
      return { content: "Git unavailable. Reviewing recorded changes only.\n" + edits };
    }
  },
};
