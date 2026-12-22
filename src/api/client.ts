import OpenAI from "openai";
import type { FinalRequestOptions } from "openai/core";

const shared = "qwen3.6:35b-a3b-q8_0";
const profiles = new Map([
  ["qwen3-coder", { port: 11510, context: 32768 }],
  [shared, { port: 11434, context: 16384 }],
  ["turing", { port: 11500, context: 65536 }],
]);

export function target(name?: string, env = process.env) {
  const override = env.BH_BASE_URL || env.OLLAMA_BASE_URL;
  const model = name === "qwen3.6" ? shared : name || (override ? undefined : "qwen3-coder");
  const profile = profiles.get(model ?? "");
  const baseURL = (override || "http://spark.home:" + (profile?.port ?? 11510) + "/v1").replace(/\/+$/, "");
  return { model, baseURL, requireMatch: !!profile || !override };
}

const apiKey = () => process.env.BH_API_KEY || "local";

const FALLBACK_CONTEXT = 8192;

export interface ServerInfo {
  model: string;
  /** Context window in tokens available to one conversation. */
  contextWindow: number;
}

// The Big Mode port can be reassigned while a session is open. Check again
// before each request (including SDK retries) without sending conversation data.
class TuringClient extends OpenAI {
  constructor(private readonly context?: number) {
    super({ baseURL: target("turing").baseURL, apiKey: apiKey(), timeout: 1_800_000, maxRetries: 0 });
  }
  protected override async prepareOptions(options: FinalRequestOptions) {
    const info = await detectServer("turing", options.signal ?? undefined);
    if (this.context && info.contextWindow < this.context)
      throw Error("Turing context decreased. Restart Bridge with --model turing --continue to re-budget.");
    await super.prepareOptions(options);
  }
}

export function createClient(model?: string, context?: number): OpenAI {
  if (model === "turing") return new TuringClient(context);
  return new OpenAI({ baseURL: target(model).baseURL, apiKey: apiKey(), maxRetries: 1 });
}

// Short, structured auxiliary calls must fit their output budget even on a
// reasoning model. Leave the lead's thinking and sampling defaults to Karen.
export function auxiliary(model: string) {
  return model === "turing" ? { chat_template_kwargs: { enable_thinking: false } } : {};
}
export function auxiliaryTimeout(model: string, normal: number) {
  return model === "turing" ? 600_000 : normal;
}

/**
 * Ask the server which model it serves and how much context it has.
 * Karen's single-model servers can ignore a requested ID. Require a match
 * there, but keep support for custom gateways with unlisted model names.
 */
export async function detectServer(preferred?: string, signal?: AbortSignal): Promise<ServerInfo> {
  const { baseURL, model: requested, requireMatch } = target(preferred);
  const hint =
    requested === "turing" ? " Select Turing in Karen's Big Mode first. Bridge does not switch modes." : "";
  const envCtx = Number(process.env.BH_CONTEXT ?? 0);
  if (!Number.isInteger(envCtx) || envCtx < 0 || (envCtx > 0 && envCtx < 2048))
    throw Error("BH_CONTEXT must be an integer of at least 2048");
  let res: Response;
  try {
    const timeout = AbortSignal.timeout(8000);
    res = await fetch(`${baseURL}/models`, {
      headers: { Authorization: `Bearer ${apiKey()}` },
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (err: unknown) {
    signal?.throwIfAborted();
    const detail = err instanceof Error ? (err.cause as NodeJS.ErrnoException | undefined)?.code : undefined;
    const why = detail || (err instanceof Error ? err.message : String(err));
    throw new Error(
      `Cannot reach the model server at ${baseURL} (${why}).` +
        (hint || " Check that it is running and reachable, or set BH_BASE_URL."),
    );
  }
  if (!res.ok) {
    throw new Error(`Model server at ${baseURL} answered ${res.status} for /models.` + hint);
  }

  const body = (await res.json()) as {
    data?: Array<{ id: string; aliases?: string[]; meta?: { n_ctx?: number } }>;
  };
  const models = body.data ?? [];
  const chosen = requested
    ? models.find((m) => m.id === requested || (Array.isArray(m.aliases) && m.aliases.includes(requested)))
    : models[0];
  if (requireMatch && !chosen)
    throw Error(`Model server at ${baseURL} does not advertise ${requested}.` + hint);

  const model = requested || chosen?.id;
  if (!model) throw new Error(`Model server at ${baseURL} lists no models.`);

  // llama.cpp reports the per-slot context in meta.n_ctx; other servers don't.
  const reported = chosen?.meta?.n_ctx;
  const profile = profiles.get(model);
  const available = reported ?? profile?.context ?? FALLBACK_CONTEXT;
  if (!Number.isSafeInteger(available) || available < 2048) throw Error("Invalid server context size");
  if (profile && envCtx > available)
    throw Error(`BH_CONTEXT exceeds the ${available}-token budget for ${model}. Check the loaded context.`);
  const contextWindow = envCtx || available;
  return { model, contextWindow };
}

// llama.cpp expects these fields in the request body, alongside temperature.
export const coderProfiles = {
  baseline: { temperature: 0.2, top_k: 40, top_p: 0.9, min_p: 0.05, repeat_penalty: 1 },
  qwen: { temperature: 0.7, top_k: 20, top_p: 0.8, min_p: 0, repeat_penalty: 1.05 },
} as const;
export type CoderTrial = { profile: keyof typeof coderProfiles; seed?: number };

export function sampling(model?: string, trial?: CoderTrial) {
  function value(name: string) {
    const raw = process.env[name];
    if (raw === undefined) return undefined;
    const n = Number(raw);
    if (!raw.trim() || !Number.isFinite(n) || n < 0 || n > 2) throw Error(name + " must be between 0 and 2");
    return n;
  }
  const thinking = model === "turing" ? process.env.BH_TURING_THINKING : undefined;
  if (thinking !== undefined && thinking !== "off" && thinking !== "default")
    throw Error("BH_TURING_THINKING must be off or default");
  const profile = trial?.profile ?? (model === "qwen3-coder" ? process.env.BH_CODER_PROFILE : undefined);
  if (profile !== undefined && (model !== "qwen3-coder" || (profile !== "baseline" && profile !== "qwen")))
    throw Error("BH_CODER_PROFILE must be baseline or qwen for qwen3-coder");
  if (
    trial?.seed !== undefined &&
    (!Number.isInteger(trial.seed) || trial.seed < 0 || trial.seed >= 0xffffffff)
  )
    throw Error("Expected a fixed 32-bit seed below 4294967295");
  if (profile && process.env.BH_TEMPERATURE !== undefined)
    throw Error("Unset BH_TEMPERATURE when selecting a fixed Coder profile");
  return {
    ...(profile ? { profile: profile as keyof typeof coderProfiles, seed: trial?.seed } : {}),
    ...(thinking === "off" ? { thinking: "off" as const } : {}),
    ...(process.env.BH_CACHE_LAYOUT === "stable" ? { layout: "stable" } : {}),
    lead: profile ? coderProfiles[profile].temperature : value("BH_TEMPERATURE"),
    specialist: value("BH_SPECIALIST_TEMPERATURE") ?? 0,
  };
}

export type Sampling = ReturnType<typeof sampling>;
export function requestSettings(
  settings: Sampling,
  role: "lead" | "specialist" | "auxiliary",
): Record<string, number> {
  if (!settings.profile) {
    const temperature =
      role === "lead" ? settings.lead : role === "specialist" ? settings.specialist : undefined;
    return temperature === undefined ? {} : { temperature };
  }
  // Only vary the lead. All other roles remain identical between paired trials.
  return {
    ...coderProfiles[role === "lead" ? settings.profile : "baseline"],
    ...(role === "specialist" ? { temperature: settings.specialist } : {}),
    ...(settings.seed !== undefined ? { seed: settings.seed } : {}),
  };
}
