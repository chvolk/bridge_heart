import type OpenAI from "openai";
import type { AgentEvent, Session } from "./types.js";
import { calibrate } from "./context.js";

export interface Call {
  id: string;
  name: string;
  arguments: string;
}
export async function* consume(
  stream: AsyncIterable<OpenAI.ChatCompletionChunk>,
  session: Session,
  sentChars: number,
  report?: import("./types.js").UsageReporter,
): AsyncGenerator<
  AgentEvent,
  { assistantContent: string; calls: Call[]; finishReason: string | null; reasoningContent: string }
> {
  let assistantContent = "";
  let reasoningContent = "";
  let insideThinking = false;
  let reasoning = false;
  let pending = "";
  // Markers can span any number of transport chunks, including text on both sides.
  function* visible(text: string, flush = false): Generator<AgentEvent> {
    pending += text;
    while (pending) {
      const marker = insideThinking ? "</think>" : "<think>";
      const index = pending.indexOf(marker);
      if (index < 0) {
        let keep = 0;
        if (!flush) {
          for (let n = 1; n < marker.length; n++) {
            if (pending.endsWith(marker.slice(0, n))) keep = n;
          }
        }
        const output = pending.slice(0, pending.length - keep);
        pending = pending.slice(pending.length - keep);
        if (output && !insideThinking) {
          assistantContent += output;
          yield { type: "text_delta", content: output };
        }
        return;
      }
      if (index && !insideThinking) {
        const output = pending.slice(0, index);
        assistantContent += output;
        yield { type: "text_delta", content: output };
      }
      pending = pending.slice(index + marker.length);
      insideThinking = !insideThinking;
      yield { type: insideThinking ? "thinking_start" : "thinking_end" };
    }
  }
  const toolCalls = new Map<number, Call>();
  let finishReason: string | null = null;
  let usage: OpenAI.CompletionUsage | undefined;
  for await (const chunk of stream) {
    if (chunk.usage) {
      usage = chunk.usage;
      calibrate(session, sentChars, chunk.usage.prompt_tokens);
      session.usedTokens = chunk.usage.prompt_tokens + chunk.usage.completion_tokens;
    }

    const choice = chunk.choices[0];
    if (!choice) continue;
    const delta = choice.delta as
      | (typeof choice.delta & { reasoning_content?: string; reasoning?: string })
      | undefined;

    // Reasoning arrives on its own channel (llama.cpp, vLLM, newer Ollama)
    if (delta?.reasoning_content || delta?.reasoning) {
      const value = delta.reasoning_content || delta.reasoning;
      if (session.model === "turing" && typeof value === "string") reasoningContent += value;
      if (!reasoning) {
        reasoning = true;
        yield { type: "thinking_start" };
      }
    }

    if (delta?.content) {
      if (reasoning) {
        reasoning = false;
        yield { type: "thinking_end" };
      }
      yield* visible(delta.content);
    }

    // Accumulate tool calls (they arrive incrementally)
    if (delta?.tool_calls) {
      if (reasoning) {
        reasoning = false;
        yield { type: "thinking_end" };
      }
      if (toolCalls.size === 0 && delta.tool_calls.length > 0) {
        yield { type: "tool_building" };
      }
      for (const tc of delta.tool_calls) {
        if (!Number.isInteger(tc.index) || tc.index < 0) throw Error("Invalid tool call index");
        const existing = toolCalls.get(tc.index);
        if (existing) {
          if (tc.id) existing.id = tc.id;
          if (tc.function?.name) existing.name += tc.function.name;
          if (tc.function?.arguments) existing.arguments += tc.function.arguments;
        } else {
          toolCalls.set(tc.index, {
            id: tc.id || `call_${Date.now()}_${tc.index}`,
            name: tc.function?.name || "",
            arguments: tc.function?.arguments || "",
          });
        }
      }
    }

    if (choice.finish_reason) finishReason = choice.finish_reason;
  }
  yield* visible("", true);
  if (insideThinking && finishReason !== "length" && finishReason !== "content_filter") finishReason = null;
  report?.("lead", usage, undefined, finishReason);
  const calls = Array.from(toolCalls.values());
  if (new Set(calls.map((c) => c.id)).size !== calls.length) throw Error("Duplicate tool call ID");
  return { assistantContent, calls, finishReason, reasoningContent };
}
