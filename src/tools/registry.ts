import path from "node:path";
import { Ajv, type ValidateFunction } from "ajv";
import type { Tool } from "./types.js";

const aliases = new Map(
  Object.entries({
    bash: "shell",
    powershell: "shell",
    run_command: "shell",
    read_file: "file_read",
    write_file: "file_write",
    edit_file: "file_edit",
  }),
);

/** The same schemas are advertised to the model and enforced before dispatch. */
export class ToolRegistry {
  private ajv = new Ajv({ strict: false, ownProperties: true });
  private entries = new Map<string, { tool: Tool; validate: ValidateFunction }>();
  readonly tools: Tool[] = [];

  constructor(tools: readonly Tool[]) {
    for (const source of tools) {
      if (this.entries.has(source.name)) throw Error("Duplicate tool " + source.name);
      const tool = { ...source, parameters: { additionalProperties: false, ...source.parameters } };
      this.entries.set(tool.name, { tool, validate: this.ajv.compile(tool.parameters) });
      this.tools.push(tool);
    }
  }

  private lookup(name: string) {
    return this.entries.get(name) ?? this.entries.get(aliases.get(name) ?? "");
  }

  canonical(name:string) {
    return this.lookup(name)?.tool.name ?? name;
  }

  editTarget(name: string, raw: string, cwd: string) {
    if (this.lookup(name)?.tool.effect !== "edit") return;
    try {
      const file = JSON.parse(raw)?.file_path;
      if (typeof file === "string" && file.trim()) return path.resolve(cwd, file);
    } catch {
      /* resolve supplies the validation error */
    }
  }

  batchTargets(name: string, raw: string, cwd: string) {
    if (this.lookup(name)?.tool.name !== "batch_edit") return [];
    try {
      const { args } = this.resolve(name, raw);
      return (args.paths as string[]).map((file) => path.resolve(cwd, file));
    } catch {
      return [];
    }
  }

  resolve(name: string, raw: string) {
    const entry = this.lookup(name);
    if (!entry)
      throw Error("Unknown tool " + name + ". Available: " + this.tools.map((t) => t.name).join(", "));
    const args = JSON.parse(raw);
    if (!entry.validate(args)) throw Error(name + ": " + this.ajv.errorsText(entry.validate.errors));
    return { tool: entry.tool, args: args as Record<string, unknown> };
  }
}
