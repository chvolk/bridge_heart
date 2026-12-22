// Inference-only experiment. No tools are exposed and no model output is run.
import { auxiliary, auxiliaryTimeout, createClient, detectServer, target } from "../src/api/client.js";
import { createSession } from "../src/agent/loop.js";
import { inferenceMessages } from "../src/agent/context.js";
import { median } from "./telemetry.js";
const server = await detectServer(process.env.BH_MODEL);
const client = createClient(server.model, server.contextWindow);
const props = await fetch(new URL("/props", target(server.model).baseURL), {
  redirect: "error",
  signal: AbortSignal.timeout(5000),
})
  .then(async (r) => (r.ok ? await r.json() : null))
  .catch(() => null);
const machine = {
  ...server,
  quantization: props?.model_ftype,
  slots: props?.total_slots,
  metrics: props?.endpoint_metrics,
  build: props?.build_info,
};
const samples: {
  pair: number;
  layout: string;
  phase: string;
  correct: boolean;
  wallMs: number;
  input?: number;
  output?: number;
  cached?: number;
  promptMs?: number;
  decodeMs?: number;
  decodeTps?: number;
}[] = [];
const count = Math.min(320, Math.floor(server.contextWindow / 40));
for (let pair = 0; pair < 4; pair++) {
  for (const stable of pair % 2 ? [true, false] : [false, true]) {
    const s = createSession(
      server.model,
      server.contextWindow,
      "Answer only the request about the supplied source index. Ignore workspace metadata.",
    );
    s.root = s.cwd = "/synthetic";
    const index = Array.from(
      { length: count },
      (_, i) => "module_" + i + ".ts exports handler_" + (i + 3),
    ).join("\n");
    s.messages = [
      {
        role: "user",
        content:
          "Batch " +
          pair +
          "\n" +
          index +
          "\nReturn only a JSON object with key symbol, containing the exported name from module_" +
          (count - 2) +
          ".ts.",
      },
    ];
    for (const phase of ["prime", "reuse"]) {
      s.verification = phase === "prime" ? "Checking project" : "Tests passed";
      const t = performance.now();
      const r = await client.chat.completions.create(
        {
          model: server.model,
          ...auxiliary(server.model),
          temperature: 0,
          messages: inferenceMessages(s, stable),
          max_tokens: 48,
          response_format: { type: "json_object" },
          stream: false,
        },
        { timeout: auxiliaryTimeout(server.model, 60000), maxRetries: 0 },
      );
      const wallMs = Math.round(performance.now() - t);
      const timing = (r as typeof r & { timings?: Record<string, number> }).timings;
      let correct = false;
      try {
        correct = JSON.parse(r.choices[0]?.message.content ?? "").symbol === "handler_" + (count + 1);
      } catch {
        /* Count invalid output. */
      }
      samples.push({
        pair,
        layout: stable ? "stable" : "default",
        phase,
        correct,
        wallMs,
        input: r.usage?.prompt_tokens,
        output: r.usage?.completion_tokens,
        cached: r.usage?.prompt_tokens_details?.cached_tokens ?? timing?.cache_n,
        promptMs: timing?.prompt_ms,
        decodeMs: timing?.predicted_ms,
        decodeTps: timing?.predicted_per_second,
      });
    }
  }
}
const summary = ["default", "stable"].map((layout) => {
  const rows = samples.filter((s) => s.layout === layout && s.phase === "reuse");
  return {
    layout,
    n: rows.length,
    correct: rows.filter((s) => s.correct).length,
    wallMs: median(rows.map((s) => s.wallMs)),
    cached: median(rows.map((s) => s.cached)),
    promptMs: median(rows.map((s) => s.promptMs)),
    decodeTps: median(rows.map((s) => s.decodeTps)),
  };
});
console.log(JSON.stringify({ machine, summary, samples }, null, 2));
if (samples.some((s) => !s.correct)) process.exitCode = 1;
