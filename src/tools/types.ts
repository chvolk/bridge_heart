import type OpenAI from "openai";
import type { Fact, GroupedInput } from "../agent/requirements.js";

export interface Observation {
  digest: string;
  facts: Fact[];
}

export interface ToolResult {
  rejectedBeforeEdit?: boolean;
  invalidRequest?: boolean;
  /** Native project discovery signals. These never grant permissions or mark a file as read for editing. */
  frameworks?: string[];
  content: string;
  isError?: boolean;
  pause?: boolean;
  edited?: string[];
  /** Measurements made by the verifier, never inferred from its console output. */
  observation?: Observation;
}

export interface ToolContext {
  /** Aborted when the user interrupts the turn. */
  signal?: AbortSignal;
  workspace: import("./files.js").Workspace;
  session: import("../agent/types.js").Session;
}

export interface Tool {
  name: string;
  description: string;
  parameters: Record<string, unknown>; // JSON Schema
  /** True if the tool changes the machine (runs commands, writes files) and needs user approval. */
  needsApproval?: boolean;
  access?: "read" | "write" | "network" | "process" | "external";
  provider?: string;
  effect?: "edit" | "verify" | "review";
  groupedInput?: GroupedInput;
  /** Only advertise and approve operations supported by the virtual workspace. */
  virtual?: {
    description: string;
    accepts(input: Record<string, unknown>, ctx: ToolContext): boolean;
  };
  prepare?(
    input: Record<string, unknown>,
    ctx: ToolContext,
  ): Promise<{
    preview: string;
    proposal?: Observation & { check: string; target: string };
    execute(): Promise<ToolResult>;
  }>;
  call(input: Record<string, unknown>, ctx: ToolContext): Promise<ToolResult>;
}

export function toolToFunction(tool: Tool, virtual = false): OpenAI.ChatCompletionTool {
  const description = virtual && tool.virtual ? tool.virtual.description : tool.description;
  let parameters = tool.parameters;
  const properties = parameters.properties as Record<string, object> | undefined;
  if (virtual && tool.virtual && properties?.command)
    parameters = {
      ...parameters,
      properties: { ...properties, command: { ...properties.command, description } },
    };
  return {
    type: "function",
    function: {
      name: tool.name,
      description,
      parameters,
    },
  };
}

/** Stop the batch until the operator can reconcile an uncertain write. */
export class UnknownOutcome extends Error {}
