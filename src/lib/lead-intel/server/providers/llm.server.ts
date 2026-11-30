/**
 * Text-generation adapters: OpenAI-compatible Chat Completions, Anthropic Messages, Google Gemini.
 * Each adapter maps the provider's own API; capabilities are not assumed to be identical.
 */
import { ProviderError, providerJson, type HttpOptions } from "./http.server";

export interface LlmRequest {
  system: string;
  user: string;
  json?: boolean;
  maxTokens?: number;
  temperature?: number;
}

export interface LlmResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
}

export const LLM_PROVIDERS = new Set(["openai_compatible", "anthropic", "gemini"]);

const str = (v: unknown, fallback: string) =>
  typeof v === "string" && v.trim() ? v.trim() : fallback;
const num = (v: unknown, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

export async function llmComplete(
  providerId: string,
  secret: string,
  settings: Record<string, unknown>,
  req: LlmRequest,
  http: HttpOptions = {},
): Promise<LlmResponse> {
  const opts = { timeoutMs: 60_000, ...http, secrets: [secret] };
  const maxTokens = req.maxTokens ?? 1200;
  const temperature = req.temperature ?? 0.6;
  if (providerId === "openai_compatible") {
    const base = str(settings["base_url"], "https://api.openai.com/v1").replace(/\/+$/, "");
    const model = str(settings["model"], "gpt-4o-mini");
    const json = await providerJson<{
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
      model?: string;
    }>(
      `${base}/chat/completions`,
      {
        method: "POST",
        headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          temperature,
          messages: [
            { role: "system", content: req.system },
            { role: "user", content: req.user },
          ],
          ...(req.json ? { response_format: { type: "json_object" } } : {}),
        }),
      },
      opts,
    );
    const text = json.choices?.[0]?.message?.content ?? "";
    if (!text) throw new ProviderError("unavailable", "The model returned an empty response.");
    return {
      text,
      inputTokens: json.usage?.prompt_tokens ?? 0,
      outputTokens: json.usage?.completion_tokens ?? 0,
      model: json.model ?? model,
    };
  }
  if (providerId === "anthropic") {
    const model = str(settings["model"], "claude-sonnet-4-5");
    const json = await providerJson<{
      content?: { type: string; text?: string }[];
      usage?: { input_tokens?: number; output_tokens?: number };
      model?: string;
    }>(
      "https://api.anthropic.com/v1/messages",
      {
        method: "POST",
        headers: {
          "x-api-key": secret,
          "anthropic-version": "2023-06-01",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          temperature,
          system: req.json
            ? `${req.system}\n\nRespond with a single JSON object and nothing else.`
            : req.system,
          messages: [{ role: "user", content: req.user }],
        }),
      },
      opts,
    );
    const text = (json.content ?? [])
      .filter((c) => c.type === "text")
      .map((c) => c.text ?? "")
      .join("");
    if (!text) throw new ProviderError("unavailable", "The model returned an empty response.");
    return {
      text,
      inputTokens: json.usage?.input_tokens ?? 0,
      outputTokens: json.usage?.output_tokens ?? 0,
      model: json.model ?? model,
    };
  }
  if (providerId === "gemini") {
    const model = str(settings["model"], "gemini-2.0-flash");
    const json = await providerJson<{
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    }>(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "x-goog-api-key": secret, "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.system }] },
          contents: [{ role: "user", parts: [{ text: req.user }] }],
          generationConfig: {
            maxOutputTokens: maxTokens,
            temperature,
            ...(req.json ? { responseMimeType: "application/json" } : {}),
          },
        }),
      },
      opts,
    );
    const text = (json.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
    if (!text) throw new ProviderError("unavailable", "The model returned an empty response.");
    return {
      text,
      inputTokens: json.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: json.usageMetadata?.candidatesTokenCount ?? 0,
      model,
    };
  }
  throw new ProviderError("unsupported", `${providerId} is not a text-generation provider.`);
}

/** Estimated cost in USD from per-million-token prices configured on the key or provider. */
export function llmCost(settings: Record<string, unknown>, r: LlmResponse) {
  const inPrice = num(settings["input_cost_per_mtok"], 0);
  const outPrice = num(settings["output_cost_per_mtok"], 0);
  return (r.inputTokens * inPrice + r.outputTokens * outPrice) / 1_000_000;
}

/** Cheap authenticated call used by "Test connection" (lists models; no tokens spent). */
export async function llmTest(
  providerId: string,
  secret: string,
  settings: Record<string, unknown>,
  http: HttpOptions = {},
) {
  const opts = { timeoutMs: 15_000, ...http, secrets: [secret] };
  if (providerId === "openai_compatible") {
    const base = str(settings["base_url"], "https://api.openai.com/v1").replace(/\/+$/, "");
    const json = await providerJson<{ data?: unknown[] }>(
      `${base}/models`,
      { headers: { authorization: `Bearer ${secret}` } },
      opts,
    );
    return `Connected. ${json.data?.length ?? 0} models available.`;
  }
  if (providerId === "anthropic") {
    const json = await providerJson<{ data?: unknown[] }>(
      "https://api.anthropic.com/v1/models",
      { headers: { "x-api-key": secret, "anthropic-version": "2023-06-01" } },
      opts,
    );
    return `Connected. ${json.data?.length ?? 0} models available.`;
  }
  if (providerId === "gemini") {
    const json = await providerJson<{ models?: unknown[] }>(
      "https://generativelanguage.googleapis.com/v1beta/models",
      { headers: { "x-goog-api-key": secret } },
      opts,
    );
    return `Connected. ${json.models?.length ?? 0} models available.`;
  }
  throw new ProviderError("unsupported", `${providerId} is not a text-generation provider.`);
}

/** Extracts the first JSON object from model output (tolerates code fences). */
export function parseJsonObject(text: string): Record<string, unknown> {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start)
    throw new ProviderError("bad_request", "The model did not return JSON.");
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    throw new ProviderError("bad_request", "The model returned malformed JSON.");
  }
}
