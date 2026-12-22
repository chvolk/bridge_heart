import { invalidateSteps } from "../agent/goal.js";
import { guard } from "./scope.js";
import { disk, version, ZipContent } from "./files.js";
import { inspectZip } from "./modArchives.js";
import { scenarioHint, scenarioKeys } from "./sins.js";
import path from "path";
import type { Tool, ToolResult } from "./types.js";

const DEFAULT_LIMIT = 400;
const MAX_LINE_LENGTH = 1000;

export const fileReadTool: Tool = {
  name: "file_read",
  description:
    "Read a text file with line numbers or identify a ZIP archive. For ZIP or Sins II .scenario members use mod_archive with member. Use offset and limit for text lines.",
  parameters: {
    type: "object",
    properties: {
      file_path: {
        type: "string",
        description: "Path to the file to read",
      },
      offset: {
        type: "integer",
        minimum: 1,
        description: "Line number to start reading from (1-based)",
      },
      limit: {
        type: "integer",
        minimum: 1,
        description: `Maximum number of lines to read (default: ${DEFAULT_LIMIT})`,
      },
    },
    required: ["file_path"],
  },

  async call(input, ctx): Promise<ToolResult> {
    const filePath = path.resolve(ctx.session.cwd, input.file_path as string);
    const offset = ((input.offset as number) || 1) - 1; // Convert to 0-based
    const limit = (input.limit as number) || DEFAULT_LIMIT;

    try {
      if (ctx.workspace === disk) await guard(ctx.session.root, filePath);
      const content = await ctx.workspace.read(filePath).catch((error: unknown) => {
        if (error instanceof ZipContent) return error.bytes;
        throw error;
      });
      if (
        ctx.session.versions[filePath] &&
        (typeof content !== "string" || ctx.session.versions[filePath] !== version(content))
      ) {
        ctx.session.verification = "";
        ctx.session.reviewed = false;
        const goal = ctx.session.goal;
        if (goal) {
          invalidateSteps(goal);
          goal.evidence = "";
          goal.lastCheck = undefined;
        }
      }
      if (typeof content !== "string") {
        delete ctx.session.versions[filePath];
        const bytes = content ?? (await ctx.workspace.readBinary?.(filePath));
        if (!bytes) throw Error("File not found");
        if (bytes.toString("latin1", 0, 2) !== "PK")
          throw Error("Binary file. Try mod_archive for PAK or WAD.");
        const sins = /\.scenario$/i.test(filePath);
        const { entries, scenario } = await inspectZip(bytes, sins, ctx.signal);
        return {
          content:
            "ZIP archive. Use mod_archive with archives: [" +
            JSON.stringify(input.file_path) +
            "] and member set to an exact entry name to read text.\n" +
            JSON.stringify({ scenario, count: entries.length, entries: entries.slice(0, 60) }) +
            (sins ? "\n" + scenarioHint : ""),
        };
      }
      const fingerprint = version(content);
      ctx.session.versions[filePath] = fingerprint;
      if (ctx.session.goal?.status === "active") {
        const inputs = (ctx.session.goal.inputs ??= []);
        if (!inputs.includes(filePath) && inputs.length < 256) inputs.push(filePath);
      }
      const lines = content.split(/\r?\n/);
      const totalLines = lines.length;
      const selected = lines.slice(offset, offset + limit);

      const numbered = selected
        .map((line, i) => {
          const lineNum = String(offset + i + 1).padStart(4, " ");
          const text =
            line.length > MAX_LINE_LENGTH
              ? line.slice(0, MAX_LINE_LENGTH) + ` [line truncated, ${line.length} chars]`
              : line;
          return `${lineNum} | ${text}`;
        })
        .join("\n");

      let result = numbered || "(file is empty)";
      if (offset > 0 || offset + limit < totalLines) {
        result += `\n\n[Showing lines ${offset + 1}-${offset + selected.length} of ${totalLines} total. Use offset/limit to read more.]`;
      }

      if (/\.scenario$/i.test(filePath) && scenarioKeys.test(content))
        result = "Plain JSON, not a packaged scenario. " + scenarioHint + "\n" + result;
      return { content: result };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: `Error reading file: ${msg}`, isError: true };
    }
  },
};
