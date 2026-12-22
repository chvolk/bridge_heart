import type OpenAI from "openai";

// Re-export the OpenAI message types we use
export type ChatMessage = OpenAI.ChatCompletionMessageParam;
export type AssistantMessage = OpenAI.ChatCompletionAssistantMessageParam;
export type ToolMessage = OpenAI.ChatCompletionToolMessageParam;

export interface Todo {
  task: string;
  status: "pending" | "in_progress" | "done";
}

export interface Session {
  packageRecipes?: Record<string, string>;
  mapExamples?: Record<string, string>;
  packagedSources?: Record<string, Record<string, string>>;
  packages?: Record<string, string>;
  route?: import("./routing.js").Route;
  goal?: import("./goal.js").Goal;
  id: string;
  root: string;
  cwd: string;
  task: string;
  summary: string;
  todos: Todo[];
  versions: Record<string, string>;
  changed: string[];
  verification: string;
  reviewed: boolean;
  failure: string;
  editFailures: Record<string, string>;
  patches: string;
  active: boolean;
  model: string;
  /** Context window in tokens, as reported by the server. */
  contextWindow: number;
  systemPrompt: string;
  /** Conversation so far, without the system prompt. Includes tool calls and results. */
  messages: ChatMessage[];
  /** Running estimate of tokens per character, calibrated from server usage reports. */
  tokensPerChar: number;
  /** Prompt + completion tokens of the most recent request (0 before the first one). */
  usedTokens: number;
}

export interface ApprovalRequest {
  tool: string;
  args: Record<string, unknown>;
  preview?: string;
}

export interface ApprovalDecision {
  allow: boolean;
  /** What the user said instead of yes/no, passed on to the model. */
  feedback?: string;
}

export type Role = "explorer" | "planner" | "reviewer" | "tester";
export type UsageReporter = (
  role: Role | "lead" | "summary" | "assessment",
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    prompt_tokens_details?: { cached_tokens?: number | null } | null;
  },
  latencyMs?: number,
  finishReason?: string | null,
) => void;
export interface LoopOptions {
  coderTrial?: import("../api/client.js").CoderTrial;
  adaptive?: boolean;
  team?: boolean;
  /** A trusted host may permit two independent, read-only verification calls. */
  canPairReviews?: (signal?: AbortSignal) => Promise<boolean>;
  /** Hold across the entire task, including approval, verification and retry gaps. */
  acquireLock?: (signal?: AbortSignal) => Promise<import("../api/coderLock.js").CoderLock>;
  onUsage?: UsageReporter;
  maxTurns?: number;
  /** Host-controlled checks unavailable through lead tools. */
  verify?: (signal?: AbortSignal) => Promise<import("../tools/types.js").ToolResult>;
  /** Scope supplied by the trusted host for automatic verification receipts. */
  verificationScope?: string;
  signal?: AbortSignal;
  workspace?: import("../tools/files.js").Workspace;
  tools?: readonly import("../tools/types.js").Tool[];
  client?: OpenAI;
  checkpoint?: (session: Session) => Promise<void>;
  /** Mutating tools fail closed without an approval handler. */
  approve?: (req: ApprovalRequest, signal?: AbortSignal) => Promise<ApprovalDecision>;
}

export type AgentEvent =
  | { type: "text_delta"; content: string }
  | { type: "thinking_start" }
  | { type: "thinking_end" }
  | { type: "tool_building" }
  | { type: "tool_start"; name: string; id: string; args: Record<string, unknown> }
  | { type: "tool_result"; id: string; name: string; content: string; isError: boolean }
  | { type: "notice"; message: string; reportRole?: Role; parallelReview?: boolean }
  | { type: "turn_complete"; message: AssistantMessage }
  | { type: "error"; message: string };
