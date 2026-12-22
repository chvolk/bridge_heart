import { target } from "./client.js";

export function normalCoder(model: string, env = process.env) {
  const { baseURL } = target(model, env);
  return (
    model === "qwen3-coder" &&
    ["http://spark.home:11510/v1", "http://192.168.1.114:11510/v1"].includes(baseURL)
  );
}

// The slot endpoint is a scheduling hint, never a lock or a source of conversation data.
// A race with another client is safe: llama.cpp can queue either read-only request.
export async function canPairReviews(
  model: string,
  context: number,
  signal?: AbortSignal,
  env = process.env,
  request = fetch,
) {
  signal?.throwIfAborted();
  if (!normalCoder(model, env) || env.BH_PARALLEL_REVIEWS === "0") return false;
  try {
    const timeout = AbortSignal.timeout(1500);
    const res = await request(new URL("/slots", target(model, env).baseURL), {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      redirect: "error",
    });
    if (!res.ok) {
      await res.body?.cancel();
      return false;
    }
    const slots = await res.json();
    return (
      Array.isArray(slots) &&
      slots.length === 2 &&
      slots.every((s) => s?.is_processing === false && Number.isSafeInteger(s.n_ctx) && s.n_ctx >= context) &&
      slots[0].id !== slots[1].id &&
      slots.every((s) => Number.isSafeInteger(s.id))
    );
  } catch {
    signal?.throwIfAborted();
    return false;
  }
}
