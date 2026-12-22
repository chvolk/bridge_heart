import { redact, externalTool } from "./tools/redact.js";
import { providerTools, type Provider } from "./tools/providers.js";
import { PassThrough } from "node:stream";
import { approvalKey, approvalScope, type Grant } from "./approvals.js";
import { routeStatus } from "./agent/routing.js";
import { goalStatus } from "./agent/goal.js";
import { ChatTerminal, displayText } from "./terminal.js";
import * as readline from "readline";
import chalk from "chalk";
import { agentLoop } from "./agent/loop.js";
import type { ApprovalDecision, ApprovalRequest, LoopOptions, Session } from "./agent/types.js";
import { target } from "./api/client.js";

interface ChatOptions extends Pick<LoopOptions, "workspace" | "checkpoint" | "team" | "maxTurns"> {
  tools: NonNullable<LoopOptions["tools"]>;
  reset: () => Session;
  autoApprove?: boolean;
  providers?: Record<string, Provider>;
  refreshMemory?: () => Promise<void>;
  memoryEnabled?: boolean;
}

export function runInteractive(
  session: Session,
  {
    reset,
    autoApprove = false,
    providers = {},
    refreshMemory,
    memoryEnabled = false,
    ...options
  }: ChatOptions,
) {
  const model = session.model;
  const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY && process.env.TERM !== "dumb");
  // Route approval keys before readline, so they never enter chat or history.
  const editor = interactive ? new PassThrough() : process.stdin;
  const rl = readline.createInterface({ input: editor, terminal: interactive });
  const chat = new ChatTerminal(process.stdout, rl, interactive, !process.env.NO_COLOR && chalk.level > 0);
  const outputLine = (text: string) => chat.output(text);
  if (editor instanceof PassThrough) {
    const wasRaw = process.stdin.isRaw;
    process.stdin.setRawMode(true);
    const receive = (chunk: Buffer) => {
      if (pendingApproval) {
        const key = approvalKey(chunk.toString(), rl.line, pendingApproval.feedback);
        if (key === "f") {
          pendingApproval.feedback = true;
          outputLine(chalk.dim("  Type feedback and press Enter to deny with instructions."));
          return;
        }
        if (key) {
          answerApproval(key);
          return;
        }
      }
      editor.write(chunk);
      chat.redraw();
    };
    process.stdin.on("data", receive);
    process.stdin.once("end", () => editor.end());
    process.stdout.on("resize", () => chat.redraw());
    const restore = () => {
      process.stdin.off("data", receive);
      process.stdin.pause();
      process.stdin.setRawMode(wasRaw);
    };
    process.once("exit", restore);
    rl.once("close", () => {
      process.off("exit", restore);
      restore();
    });
  }

  const THINK_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  const WORK_FRAMES = ["·∙∙∙", "∙·∙∙", "∙∙·∙", "∙∙∙·", "∙∙·∙", "∙·∙∙"];
  const REASON_FRAMES = ["·  ", "·· ", "···", " ··", "  ·", "   "];
  const THINK_VERBS = [
    "Thinking",
    "Analyzing",
    "Processing",
    "Computing",
    "Formulating",
    "Evaluating",
    "Synthesizing",
    "Deliberating",
    "Pondering",
    "Calculating",
  ];

  type SpinnerMode = "thinking" | "working" | "reasoning";
  let spinnerInterval: ReturnType<typeof setInterval> | null = null;
  let spinnerFrame = 0;
  let spinnerLabel = "";
  let spinnerMode: SpinnerMode = "thinking";

  const pickVerb = () => THINK_VERBS[Math.floor(Math.random() * THINK_VERBS.length)];

  function buildSpinnerText(): string {
    if (spinnerMode === "thinking") {
      return chalk.cyan(`  ${THINK_FRAMES[spinnerFrame % THINK_FRAMES.length]} `) + chalk.gray(spinnerLabel);
    } else if (spinnerMode === "working") {
      return (
        chalk.yellow(`  ${WORK_FRAMES[spinnerFrame % WORK_FRAMES.length]} `) + chalk.yellow(spinnerLabel)
      );
    } else {
      return chalk.dim(`  ${REASON_FRAMES[spinnerFrame % REASON_FRAMES.length]} `) + chalk.dim(spinnerLabel);
    }
  }

  function startSpinner(mode: SpinnerMode, label: string): void {
    if (!interactive) return;
    if (spinnerInterval) clearInterval(spinnerInterval);
    spinnerMode = mode;
    spinnerLabel = displayText(label);
    spinnerFrame = 0;
    chat.spinner(buildSpinnerText());
    spinnerInterval = setInterval(() => {
      spinnerFrame++;
      chat.spinner(buildSpinnerText());
    }, 120);
  }

  function stopSpinner(): void {
    if (!spinnerInterval) return;
    clearInterval(spinnerInterval);
    spinnerInterval = null;
    chat.spinner("");
  }

  let isProcessing = false;
  let currentAbort: AbortController | null = null;
  const pendingInput: string[] = [];

  const grants = new Map<string, string>();
  type Pending = { grant: Grant; tool: string; feedback: boolean; resolve: (d: ApprovalDecision) => void };
  let pendingApproval: Pending | null = null;

  function requestApproval(req: ApprovalRequest, signal?: AbortSignal): Promise<ApprovalDecision> {
    signal?.throwIfAborted();
    if (autoApprove) return Promise.resolve({ allow: true });
    const grant = approvalScope(req, session.root, session.cwd);
    if (grants.has(grant.key)) {
      outputLine(chalk.dim("  Allowed this session: " + displayText(grant.label)));
      return Promise.resolve({ allow: true });
    }
    stopSpinner();
    const detail =
      req.preview ?? (typeof req.args.command === "string" ? req.args.command : JSON.stringify(req.args));
    if (detail && (req.preview !== undefined || describeCall(req.tool, req.args) !== detail))
      outputLine(displayText(detail.replace(/\r(?!\n)/g, "\\r")));
    outputLine(
      chalk.yellow("  ? Allow? ") +
        chalk.gray(
          "[Y] once  [N] deny  [A] allow " +
            displayText(grant.label) +
            " this session" +
            (interactive ? "  [F] give feedback" : "  or type feedback, then Enter"),
        ),
    );
    if (interactive && rl.line)
      outputLine(chalk.dim("  Finish your draft or clear it with Ctrl+U before choosing."));
    return new Promise((resolve) => {
      const abort = () => {
        pendingApproval = null;
        resolve({ allow: false });
      };
      signal?.addEventListener("abort", abort, { once: true });
      pendingApproval = {
        grant,
        tool: req.tool,
        feedback: false,
        resolve: (decision) => {
          signal?.removeEventListener("abort", abort);
          resolve(decision);
        },
      };
    });
  }

  function answerApproval(input: string): void {
    if (!pendingApproval) return;
    const { grant, tool, feedback, resolve } = pendingApproval;
    pendingApproval = null;
    const answer = input.toLowerCase();
    if (!feedback && ["y", "yes", "a", "always"].includes(answer)) {
      const remember = answer.startsWith("a");
      if (remember) grants.set(grant.key, grant.label);
      outputLine(
        chalk.dim(remember ? "  Allowed this session: " + displayText(grant.label) : "  Allowed once."),
      );
      startSpinner("working", tool + "...");
      resolve({ allow: true });
    } else {
      outputLine(chalk.dim("  Denied."));
      resolve(
        !feedback && ["n", "no"].includes(answer) ? { allow: false } : { allow: false, feedback: input },
      );
    }
  }

  /** Stop the running turn. Returns false if nothing was running. */
  function interrupt(): boolean {
    if (!isProcessing || !currentAbort) return false;
    currentAbort.abort();
    pendingInput.length = 0;
    chat.queue(pendingInput);
    if (pendingApproval) {
      const { resolve } = pendingApproval;
      pendingApproval = null;
      resolve({ allow: false });
    }
    return true;
  }

  function quit() {
    chat.close();
    console.log(chalk.gray("Goodbye."));
    process.exit(0);
  }

  rl.on("SIGINT", () => {
    if (!interrupt()) quit();
  });
  rl.on("close", () => {
    if (interactive) {
      interrupt();
      chat.close();
    }
  });

  editor.on("keypress", (_s: string, key: { name?: string } | undefined) => {
    if (key?.name === "escape") interrupt();
  });

  const ctxSuffix = () =>
    session.usedTokens > 0 ? ` · ctx ${Math.round((session.usedTokens / session.contextWindow) * 100)}%` : "";
  const thinkLabel = () => pickVerb() + "..." + ctxSuffix();

  const C = chalk.cyan,
    W = chalk.bold.white,
    G = chalk.gray;
  const logo = [
    "",
    C("              .o."),
    C("             / | \\"),
    C("            /  |  \\"),
    C("           /") + W("  / \\") + C("  \\"),
    C("          /") + W("  / * \\") + C("  \\"),
    C("         /") + W("  /     \\") + C("  \\"),
    C("        /") + W("  /_     _\\") + C("  \\"),
    C("       /") + W("     |   |") + C("     \\"),
    C("      /") + W("      |   |") + C("      \\"),
    C("     /") + W("       |   |") + C("       \\"),
    C("    /________") + W("|   |") + C("________\\"),
    G("    \\_____________________/"),
    "",
    chalk.bold.cyan("        Bridge Computer"),
    chalk.gray(`  Model: ${displayText(model)}`),
    chalk.gray(`  Server: ${displayText(target(session.model).baseURL)} · ${session.contextWindow.toLocaleString("en-US")} tokens`),
    chalk.gray(`  Approvals: ${autoApprove ? "off (--yolo)" : "ask before commands and edits"}`),
    "",
    chalk.gray("  Enter to send · Esc to interrupt · Ctrl+C to quit · /help"),
  ].join("\n");

  // ── Boot ─────────────────────────────────────────────────────────────
  if (interactive) process.stdout.write("\x1b]0;Bridge Computer\x07");
  console.log(logo);
  chat.redraw();
  process.on("exit", () => chat.close());

  rl.on("line", (rawInput: string) => {
    const input = rawInput.trim();
    if (!input) return;

    if (pendingApproval?.feedback) {
      answerApproval(input);
      return;
    }
    if (/^\/goal(?:\s|$)/i.test(input) && isProcessing) {
      if (/^\/goal\s+cancel$/i.test(input) && session.goal) {
        interrupt();
        pendingInput.push(input);
        chat.queue(pendingInput);
      } else {
        chat.user(input);
        if (/^\/goal(?:\s+status)?$/i.test(input)) outputLine(goalStatus(session));
        else outputLine("Finish or interrupt the current request before starting a new goal.");
      }
      return;
    }
    if (/^\/permissions(?:\s+clear)?$/i.test(input)) {
      if (input.toLowerCase().endsWith("clear")) grants.clear();
      outputLine(
        chalk.gray(
          (autoApprove ? "Auto-approval is on. " : "") +
            (grants.size
              ? "Session grants:\n" + displayText([...grants.values()].join("\n"))
              : "No session grants."),
        ),
      );
      return;
    }
    if (pendingApproval && !interactive) {
      answerApproval(input);
      return;
    }

    if (pendingApproval && /^(y|n|a|yes|no|always)$/i.test(input)) {
      outputLine(chalk.gray("  Press Y, N or A as a single key to decide."));
      return;
    }
    if (/^(exit|quit)$/i.test(input)) quit();
    if (isProcessing) {
      pendingInput.push(input);
      chat.queue(pendingInput);
      return;
    }

    chat.user(input);
    if (input.startsWith("/")) {
      const cmd = input.toLowerCase();
      if (/^\/goal(?:\s|$)/.test(cmd)) {
        void handleInput(input);
        return;
      }
      if (cmd === "/clear") {
        Object.assign(session, reset());
        grants.clear();
        outputLine(chalk.gray("  Conversation cleared."));
      } else if (cmd === "/status") {
        outputLine(
          (session.goal ? goalStatus(session) + "\n" : "") +
            session.id +
            " " +
            session.cwd +
            "\n" +
            routeStatus(session.route) +
            "\nMemory " +
            (memoryEnabled ? "on" : "off") +
            " | MCP " +
            (Object.keys(providers).join(", ") || "off") +
            " | Approvals " +
            (autoApprove ? "off" : "on") +
            "\n" +
            session.todos.map((t) => t.status + " " + t.task).join("\n") +
            "\n" +
            [...session.changed, ...Object.keys(session.packages ?? {})].join("\n") +
            "\n" +
            session.verification +
            " " +
            session.failure,
        );
      } else if (cmd === "/yolo") {
        autoApprove = !autoApprove;
        outputLine(
          chalk.gray(
            `  Approvals ${autoApprove ? "off: commands, edits, network and MCP run without asking" : "on"}.`,
          ),
        );
      } else {
        outputLine(
          chalk.gray(
            "  /goal <objective>  work until verified\n  /goal status | resume | cancel\n  /status  show progress and session ID\n  /clear  start a new conversation\n" +
              "  /permissions [clear]  list or reset session grants\n" +
              "  /yolo   toggle asking before commands and edits\n" +
              "  exit    quit",
          ),
        );
      }
      return;
    }

    void handleInput(input);
  });

  // ── Agent loop ───────────────────────────────────────────────────────
  async function handleInput(userMessage: string): Promise<void> {
    isProcessing = true;
    currentAbort = new AbortController();
    const { signal } = currentAbort;

    let receivedFirstToken = false;

    startSpinner("thinking", thinkLabel());

    const external = providerTools(providers);
    try {
      await refreshMemory?.();
      const events = agentLoop(userMessage, session, {
        signal,
        ...options,
        tools: [...options.tools, ...external.tools],
        adaptive: true,
        approve: requestApproval,
      });
      for await (const event of events) {
        switch (event.type) {
          case "thinking_start":
            chat.endStream();
            receivedFirstToken = false;
            startSpinner("reasoning", "Reasoning...");
            break;

          case "thinking_end":
            startSpinner("thinking", thinkLabel());
            break;

          case "tool_building":
            chat.endStream();
            if (!spinnerInterval) {
              startSpinner("thinking", thinkLabel());
            }
            break;

          case "text_delta":
            if (!receivedFirstToken) {
              receivedFirstToken = true;
              stopSpinner();
            }
            chat.stream(event.content);
            break;

          case "tool_start":
            chat.endStream();
            stopSpinner();
            receivedFirstToken = true;
            outputLine(
              chalk.yellow(`  ▶ ${event.name} `) +
                chalk.gray(displayText(describeCall(event.name, event.args))),
            );
            startSpinner("working", `${event.name}...`);
            break;

          case "tool_result":
            stopSpinner();
            outputLine(
              event.isError
                ? chalk.red("  ✗ Error: ") + chalk.gray(displayText(truncateOutput(event.content, 200)))
                : chalk.green("  ✓ ") + chalk.gray(displayText(truncateOutput(event.content, 200))),
            );
            startSpinner("thinking", thinkLabel());
            receivedFirstToken = false;
            break;

          case "notice":
            chat.endStream();
            receivedFirstToken = false;
            outputLine(chalk.dim(`  [${displayText(event.message)}]`));
            break;

          case "turn_complete":
            chat.endStream();
            stopSpinner();
            break;

          case "error":
            chat.endStream();
            stopSpinner();
            if (!signal.aborted) {
              outputLine(chalk.red(`Error: ${displayText(event.message)}`));
            }
            break;
        }
      }
    } catch (err: unknown) {
      chat.endStream();
      stopSpinner();
      if (!signal.aborted) {
        outputLine(chalk.red(`Fatal: ${displayText(err instanceof Error ? err.message : String(err))}`));
      }
    } finally {
      await external.close();
    }

    chat.endStream();
    stopSpinner();

    if (signal.aborted) outputLine(chalk.gray("  Interrupted."));

    isProcessing = false;
    currentAbort = null;

    // If the user typed something while the bot was responding, send it now.
    const next = pendingInput.shift();
    if (next) {
      chat.queue(pendingInput);
      chat.user(next);
      void handleInput(next);
    }
  }
}

const truncateArgs = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n) + "...");

/** One-line description of a tool call: enough to decide whether to allow it. */
function describeCall(name: string, args: Record<string, unknown>): string {
  if (externalTool(name)) return truncateArgs(redact(JSON.stringify(args)), 240);
  const str = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v ?? ""));
  switch (name) {
    case "diagnostics":
    case "shell":
      // Show the whole command (within reason): the user is approving it.
      return truncateArgs(str(args.command).replace(/\s*\r?\n\s*/g, " ⏎ "), 600);
    case "file_write":
      return `${str(args.file_path)} (${str(args.content).split("\n").length} lines)`;
    case "file_edit":
    case "file_read":
      return str(args.file_path);
    case "glob":
    case "grep":
      return str(args.pattern) + (args.path ? ` in ${str(args.path)}` : "");
    case "web_fetch":
      return str(args.url);
    default:
      return truncateArgs(JSON.stringify(args), 120);
  }
}
const truncateOutput = (s: string, n: number) => {
  const l = s.replace(/^(\[Exit code: [^\]]+\])\s*\n\s*/, "$1 ").split("\n", 1)[0] ?? s;
  return l.length <= n ? l : l.slice(0, n) + "...";
};
