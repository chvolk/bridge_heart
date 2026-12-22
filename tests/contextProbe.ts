// Synthetic llama.cpp retrieval probe. No tools, project files, or generated code.
import { parseArgs } from "node:util";
import { auxiliary, createClient, detectServer } from "../src/api/client.js";

const { values } = parseArgs({
  options: {
    model: { type: "string" },
    tokens: { type: "string", default: "4096" },
    pattern: { type: "string", default: "both" },
  },
});
const server = await detectServer(values.model || process.env.BH_MODEL);
const tokens = Number(values.tokens);
const limit = Math.min(server.contextWindow - 1024, 130048);
if (!Number.isSafeInteger(tokens) || tokens < 1024 || tokens > limit)
  throw Error("Use --tokens 1024.." + limit + " for this context");
if (!["varied", "repeated", "both"].includes(values.pattern))
  throw Error("Use --pattern varied|repeated|both");
const client = createClient(server.model, server.contextWindow);
const url = new URL("/tokenize", client.baseURL);

async function measure(content: string) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + client.apiKey },
    body: JSON.stringify({ content, add_special: false }),
    signal: AbortSignal.timeout(15000),
    redirect: "error",
  });
  if (!response.ok) throw Error("Requires llama.cpp /tokenize, received " + response.status);
  const data = (await response.json()) as { tokens?: number[] };
  if (!Array.isArray(data.tokens) || !data.tokens.length) throw Error("Unexpected tokenizer response");
  return data.tokens.length;
}

const expected = ["orbit-723", "crane-481", "ember-905"];
function fixture(rows: number, pattern: string) {
  const lines = Array.from({ length: rows }, (_, i) => {
    if (pattern === "repeated") return "export const item = makeEntry(0);";
    return `export const item${i} = makeEntry(${(i * 7907) % 65521});`;
  });
  expected.forEach((code, i) => {
    lines[Math.floor(rows * [0.08, 0.5, 0.91][i])] = "// RELEASE_MARKER " + code;
  });
  return (
    lines.join("\n") +
    '\nList the three RELEASE_MARKER values in source order. Reply only with JSON {"markers":["...","...","..."]}.'
  );
}

for (const pattern of values.pattern === "both" ? ["varied", "repeated"] : [values.pattern]) {
  let rows = Math.floor(tokens / 10);
  let content = fixture(rows, pattern);
  let size = await measure(content);
  for (let attempt = 0; Math.abs(tokens - size) > 32 && attempt < 5; attempt++) {
    rows = Math.max(10, Math.round((rows * tokens) / size));
    content = fixture(rows, pattern);
    size = await measure(content);
  }
  if (Math.abs(tokens - size) > 32) throw Error("Unable to size prompt reliably");
  const start = performance.now();
  const result = await client.chat.completions.create(
    {
      model: server.model,
      ...auxiliary(server.model),
      temperature: 0,
      messages: [{ role: "user", content }],
      max_tokens: 128,
      response_format: { type: "json_object" },
    },
    { maxRetries: 0, signal: AbortSignal.timeout(1_800_000) },
  );
  const choice = result.choices[0];
  let correct = false;
  try {
    const answer = JSON.parse(choice.message.content ?? "");
    correct = choice.finish_reason === "stop" && JSON.stringify(answer.markers) === JSON.stringify(expected);
  } catch {
    /* Invalid answers count as failures. */
  }
  console.log(
    JSON.stringify({
      ...server,
      pattern,
      correct,
      tokens: size,
      prompt: result.usage?.prompt_tokens,
      seconds: Math.round(performance.now() - start) / 1000,
      finish: choice?.finish_reason,
    }),
  );
  if (!correct) process.exitCode = 1;
}
