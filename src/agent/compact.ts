import { clip, messageChars, promptBudget, promptChars } from "./context.js";
import type { ChatMessage, Session } from "./types.js";

type Summarize = (excerpt: string) => Promise<string>;

// Coder repeatedly truncated summaries or invented intermediate edits. Keep
// a bounded record of the original request and the most recent evidence.
export function transcriptDigest(text: string, limit: number): string {
  if (limit <= 0) return "";
  if (text.length <= limit) return text;
  const marker = "\n[Earlier activity omitted]\n";
  if (limit <= marker.length) return text.slice(-limit);
  const head = Math.floor((limit - marker.length) / 5);
  const tail = text.slice(-(limit - marker.length - head));
  const newline = tail.indexOf("\n");
  return (
    text.slice(0, head) +
    marker +
    (newline >= 0 && newline < tail.length / 3 ? tail.slice(newline + 1) : tail)
  );
}

function describe(m: ChatMessage): string {
  const text = typeof m.content === "string" ? m.content : "";
  const calls =
    m.role === "assistant"
      ? m.tool_calls?.map((c) => c.function.name + " " + clip(c.function.arguments, 260)).join(", ")
      : "";
  return m.role + ": " + (calls || clip(text, 600));
}

/** Retire whole transactions only. Never send orphaned results or partial JSON. */
export async function compact(s: Session, schemas: number, summarize?: Summarize): Promise<string | null> {
  const budget = promptBudget(s);
  // The previous turn's characters/token ratio can underestimate the next
  // prompt. Retire old history a little early, preserving the output budget.
  // Don't reject a single large request solely because of this margin.
  const margin = s.messages.length > 1 ? Math.min(512, Math.floor(s.contextWindow / 64)) : 0;
  const limit = Math.floor((budget - margin) / s.tokensPerChar);
  let size = promptChars(s, schemas);
  if (size <= limit) return null;
  // Only user and tool messages are edited below. Keep assistant identity
  // for the in-memory provider state of surviving transactions.
  const recent = s.messages.map((m) => (m.role === "assistant" ? m : { ...m }));
  // Long web pages and repeated diff previews can fill the context after
  // only a few turns. Shorten stale observations before paying for a summary.
  // Keep the latest two transactions intact and preserve every tool call ID.
  let boundary = 0,
    transactions = 0;
  for (let i = recent.length - 1; i >= 0; i--) {
    if (recent[i].role === "assistant" && ++transactions === 2) {
      boundary = i;
      break;
    }
  }
  let shortened = 0;
  for (let i = 0; i < boundary && size > limit * 0.8; i++) {
    const message = recent[i];
    if (message.role !== "tool" || typeof message.content !== "string" || message.content.length < 6000)
      continue;
    const excerpt = clip(message.content, 1400);
    size -= message.content.length - excerpt.length;
    message.content = excerpt;
    shortened++;
  }
  if (shortened && size <= limit * 0.9) {
    s.messages.splice(0, s.messages.length, ...recent);
    return "Trimmed " + shortened + " older tool results without summarizing history.";
  }
  const removed: ChatMessage[] = [];
  const task = "Current request: " + clip(s.task, Math.min(6000, Math.floor(limit / 5)));
  // Leave headroom for the next generation and a rolling summary.
  while (size > limit * 0.78 && recent.length) {
    const next = recent.findIndex((m, i) => i > 0 && m.role !== "tool");
    if (next < 0) break;
    const group = recent.splice(0, next);
    for (const message of group) size -= messageChars(message);
    removed.push(...group);
  }

  let summary = s.summary;
  if (removed.length) {
    const transcript = [s.summary, ...removed.map(describe)].filter(Boolean).join("\n");
    const maximum = Math.min(2400, Math.floor(limit / 8));
    summary = transcriptDigest(transcript, maximum);
    if (s.model !== "qwen3-coder" && summarize) {
      try {
        const result = (await summarize(clip(transcript, Math.min(10000, limit)))).trim();
        if (result) summary = clip(result, maximum);
      } catch {
        /* Retain the deterministic transcript digest if inference fails. */
      }
    }
    if (recent[0]?.role === "user") {
      if (recent[0].content !== s.task) recent[0].content = task + "\n" + recent[0].content;
    } else recent.unshift({ role: "user", content: task });
  }

  const fits = () => promptChars({ ...s, messages: recent, summary }, schemas) * s.tokensPerChar <= budget;
  for (const m of recent) {
    if (fits()) break;
    if (m.role === "tool" && typeof m.content === "string" && m.content.length > 400)
      m.content = clip(m.content, 400);
  }
  if (!fits() && recent.some((m) => m.role === "tool")) {
    // An oversized write can dominate the prompt even with tiny results.
    const evidence = recent.map(describe).join("\n");
    recent.splice(0, recent.length, {
      role: "user",
      content: task + "\nLatest activity:\n" + clip(evidence, 1600),
    });
  }
  if (!fits())
    throw Error("Context exhausted. Increase BH_CONTEXT or shorten the task or project instructions.");
  s.summary = summary;
  s.messages.splice(0, s.messages.length, ...recent);
  return "Compacted history (" + removed.length + " messages summarized)";
}
