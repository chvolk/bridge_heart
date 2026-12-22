import { parseListing, listDirectory, listVirtual } from "./listing.js";
import { disk } from "./files.js";
import { spawn, spawnSync } from "child_process";
import { mkdtempSync, writeFileSync, rmSync, existsSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import type { Tool, ToolResult } from "./types.js";

const MAX_CAPTURE_CHARS = 200_000; // hard memory cap; the agent loop trims further to fit context
const DEFAULT_TIMEOUT_MS = 120_000;
const MAX_TIMEOUT_MS = 600_000;
const CWD_MARK = "__BH_CWD_7f3a__";

const isWindows = process.platform === "win32";

export const SHELL_NAME = isWindows ? "PowerShell" : "bash";

/** Kill a process and everything it started. */
function killTree(pid: number | undefined): void {
  if (!pid) return;
  try {
    if (isWindows) {
      spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      process.kill(-pid, "SIGKILL");
    }
  } catch {
    // already gone
  }
}

/** Build the child process for a command. Returns a cleanup function for temp files. */
function launch(command: string, cwd: string) {
  if (!isWindows) {
    const script = `${command}\n__bh=$?\nprintf '\\n${CWD_MARK}%s\\n' "$PWD"\nexit $__bh`;
    const proc = spawn("bash", ["-c", script], {
      cwd,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
      detached: true, // own process group so killTree can take the whole group
    });
    return { proc, cleanup: () => {} };
  }

  // Windows: run the command from a temp script file. This avoids every
  // command-line quoting problem, and lets us report the exit status and the
  // final working directory.
  const dir = mkdtempSync(path.join(tmpdir(), "bridge-"));
  const file = path.join(dir, "cmd.ps1");
  const script = [
    "$ProgressPreference = 'SilentlyContinue'",
    "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
    "$OutputEncoding = [System.Text.Encoding]::UTF8",
    // Dot-sourced so cd and variables stick; piped to Out-Default so formatted
    // output (tables, lists) is flushed before we exit.
    "$__bhOk = $true; $global:LASTEXITCODE = 0",
    ". {",
    command,
    "$__bhOk = $?",
    "} | Out-Default",
    "$__bhCode = $LASTEXITCODE",
    `[Console]::Out.WriteLine(''); [Console]::Out.WriteLine('${CWD_MARK}' + (Get-Location).ProviderPath)`,
    "if (-not $__bhOk) { if ($__bhCode) { exit $__bhCode } else { exit 1 } }",
    "exit 0",
  ].join("\r\n");
  writeFileSync(file, "﻿" + script, "utf-8"); // BOM so PowerShell 5.1 reads it as UTF-8

  const proc = spawn(
    "powershell.exe",
    ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", file],
    { cwd, env: process.env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true },
  );
  return {
    proc,
    cleanup: () => {
      try {
        rmSync(dir, { recursive: true, force: true });
      } catch {
        // best effort
      }
    },
  };
}

export const shellTool: Tool = {
  name: "shell",
  description:
    `Run a ${SHELL_NAME} command on the user's machine and return its output (stdout + stderr). ` +
    (isWindows
      ? "Use Windows PowerShell 5.1 syntax directly. Avoid nested powershell -Command, cmd flags and PowerShell 7-only parameters. "
      : "") +
    `Use for git, builds, tests, package managers, running programs, and any system operation. ` +
    `The working directory persists between calls (cd/Set-Location carries over). ` +
    `Commands run non-interactively with no stdin: never start something that waits for input.`,
  parameters: {
    type: "object",
    properties: {
      command: {
        type: "string",
        description: `The ${SHELL_NAME} command or script to execute`,
      },
      timeout: {
        type: "integer",
        minimum: 1,
        maximum: MAX_TIMEOUT_MS,
        description: `Timeout in milliseconds (default ${DEFAULT_TIMEOUT_MS}, max ${MAX_TIMEOUT_MS})`,
      },
    },
    required: ["command"],
  },
  needsApproval: true,

  access: "process",
  virtual: {
    description: "Only basic directory listings like ls are available here. Prefer glob. No processes.",
    accepts: (args, { session }) => !!parseListing(String(args.command), session.root, session.cwd),
  },
  async call(input, ctx): Promise<ToolResult> {
    ctx.signal?.throwIfAborted();
    const command = String(input.command ?? "");
    if (!command.trim()) return { content: "Error: empty command", isError: true };
    const listing = parseListing(command, ctx.session.root, ctx.session.cwd);
    if (listing)
      return ctx.workspace === disk
        ? listDirectory(ctx.session.root, listing, ctx.signal)
        : listVirtual(ctx.session.root, listing, ctx.workspace, ctx.signal);
    if (ctx.workspace !== disk) throw Error("Shell disabled in virtual workspaces");
    const timeout = Math.min(Number(input.timeout) || DEFAULT_TIMEOUT_MS, MAX_TIMEOUT_MS);

    return new Promise((resolve) => {
      let output = "";
      let dropped = 0;
      let endedBy: "timeout" | "abort" | null = null;
      let settled = false;

      const { proc, cleanup } = launch(command, ctx.session.cwd);

      const collect = (data: Buffer) => {
        const s = data.toString("utf-8");
        output += s;
        if (output.length > MAX_CAPTURE_CHARS) {
          dropped += output.length - MAX_CAPTURE_CHARS;
          output = output.slice(0, MAX_CAPTURE_CHARS / 2) + output.slice(-MAX_CAPTURE_CHARS / 2);
        }
      };
      proc.stdout?.on("data", collect);
      proc.stderr?.on("data", collect);

      const timer = setTimeout(() => {
        endedBy = "timeout";
        killTree(proc.pid);
      }, timeout);

      const onAbort = () => {
        endedBy = "abort";
        killTree(proc.pid);
      };
      if (ctx?.signal?.aborted) onAbort();
      else ctx?.signal?.addEventListener("abort", onAbort, { once: true });

      const finish = (result: ToolResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        ctx?.signal?.removeEventListener("abort", onAbort);
        cleanup();
        resolve(result);
      };

      proc.on("error", (err) => {
        finish({ content: `Error executing command: ${err.message}`, isError: true });
      });

      proc.on("close", (code) => {
        // Pull out the working-directory marker and follow any cd the command did.
        const markAt = output.lastIndexOf(CWD_MARK);
        if (markAt !== -1) {
          const rest = output.slice(markAt + CWD_MARK.length);
          const lineEnd = rest.search(/\r?\n/);
          const newCwd = (lineEnd === -1 ? rest : rest.slice(0, lineEnd)).trim();
          // Remove only the marker line: PowerShell can flush formatted output after it.
          output = (
            output.slice(0, markAt).replace(/(\r?\n)+$/, "") + (lineEnd === -1 ? "" : rest.slice(lineEnd))
          ).trimEnd();
          if (newCwd && newCwd !== ctx.session.cwd && existsSync(newCwd)) {
            ctx.session.cwd = newCwd;
            output += `\n[Working directory is now ${newCwd}]`;
          }
        }

        output = output.replace(/\r\n/g, "\n").trim();
        if (dropped > 0) output += `\n[${dropped} more characters of output were discarded]`;

        if (endedBy === "timeout") {
          finish({
            content:
              `${output}\n[Command timed out after ${timeout}ms and was interrupted. Inspect side effects before resuming.]`.trim(),
            isError: true,
            pause: true,
          });
        } else if (endedBy === "abort") {
          finish({ content: `${output}\n[Command interrupted by the user]`.trim(), isError: true });
        } else if (code !== 0) {
          finish({ content: `[Exit code: ${code}]\n${output}`.trim(), isError: true });
        } else {
          finish({ content: output || "(no output)" });
        }
      });
    });
  },
};
