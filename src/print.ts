import {redact,externalTool} from "./tools/redact.js";
import chalk from "chalk";
import { agentLoop } from "./agent/loop.js";
import type { LoopOptions, Session } from "./agent/types.js";

/**
 * Non-interactive mode: run one prompt to completion, print the answer to
 * stdout and progress to stderr. Returns the process exit code.
 */
export async function runPrintMode(
  prompt: string,
  session: Session,
  autoApprove: boolean,
  checkpoint?: LoopOptions["checkpoint"],
  team?: boolean,
  tools?: LoopOptions["tools"],
): Promise<number> {
  if (!prompt.trim()) {
    console.error("Nothing to do: -p needs a prompt.");
    return 2;
  }

  const abort = new AbortController();
  const cancel = () => abort.abort();
  process.once("SIGINT", cancel);

  let failed = false;
  const events = agentLoop(prompt, session, {
    signal: abort.signal,
    team,adaptive:true,
    tools,
    checkpoint,
    approve: async () =>
      autoApprove
        ? { allow: true }
        : {
            allow: false,
            feedback:
              "this is a non-interactive run without --yolo, so commands and file changes are not permitted",
          },
  });

  for await (const event of events) {
    switch (event.type) {
      case "turn_complete":
        process.stdout.write(String(event.message.content));
        break;
      case "tool_start":
        console.error(chalk.yellow(`\n▶ ${event.name} `) + chalk.gray(externalTool(event.name)?redact(JSON.stringify(event.args)):JSON.stringify(event.args)));
        break;
      case "tool_result": {
        const mark = event.isError ? chalk.red("✗ ") : chalk.green("✓ ");
        console.error(mark + chalk.gray(event.content.split("\n").slice(0, 12).join("\n")));
        break;
      }
      case "notice":
        console.error(chalk.dim(`[${event.message}]`));
        break;
      case "error":
        console.error(chalk.red(event.message));
        failed = true;
        break;
    }
  }
  process.removeListener("SIGINT", cancel);
  process.stdout.write("\n");
  return failed || abort.signal.aborted ? 1 : 0;
}
