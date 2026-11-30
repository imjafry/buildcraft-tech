/** Shared HTTP plumbing for provider adapters: timeouts and error classification. */

export type ProviderErrorKind =
  "rate_limited" | "unavailable" | "auth" | "bad_request" | "timeout" | "unsupported";

export class ProviderError extends Error {
  constructor(
    public kind: ProviderErrorKind,
    message: string,
    public status?: number,
    public retryAfterMs?: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

/** Redacts anything that looks like a credential from text that might be stored or logged. */
export function redact(text: string, secrets: (string | null | undefined)[] = []) {
  let out = text;
  for (const s of secrets) if (s && s.length >= 6) out = out.split(s).join("[redacted]");
  return out
    .replace(/(key|token|secret|authorization|api[-_]?key)=([^&\s"]+)/gi, "$1=[redacted]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/g, "Bearer [redacted]")
    .slice(0, 500);
}

function retryAfter(res: Response) {
  const h = res.headers.get("retry-after");
  if (!h) return undefined;
  const n = Number(h);
  if (Number.isFinite(n)) return n * 1000;
  const d = Date.parse(h);
  return Number.isFinite(d) ? Math.max(0, d - Date.now()) : undefined;
}

export interface HttpOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  secrets?: (string | null | undefined)[];
}

export async function providerFetch(
  url: string,
  init: RequestInit,
  opts: HttpOptions = {},
): Promise<Response> {
  const doFetch = opts.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await doFetch(url, { ...init, signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000) });
  } catch (error) {
    const name = (error as Error)?.name ?? "";
    if (name === "TimeoutError" || name === "AbortError")
      throw new ProviderError("timeout", "The provider did not respond in time.");
    throw new ProviderError(
      "unavailable",
      redact(`Network error: ${(error as Error)?.message ?? error}`, opts.secrets),
    );
  }
  if (res.ok) return res;
  const text = redact(await res.text().catch(() => ""), opts.secrets);
  const msg = `HTTP ${res.status}${text ? `: ${text.slice(0, 240)}` : ""}`;
  if (res.status === 429) throw new ProviderError("rate_limited", msg, 429, retryAfter(res));
  if (res.status === 401 || res.status === 403) throw new ProviderError("auth", msg, res.status);
  if (res.status === 408) throw new ProviderError("timeout", msg, 408);
  if (res.status >= 500 || res.status === 529)
    throw new ProviderError("unavailable", msg, res.status, retryAfter(res));
  throw new ProviderError("bad_request", msg, res.status);
}

export async function providerJson<T>(
  url: string,
  init: RequestInit,
  opts: HttpOptions = {},
): Promise<T> {
  const res = await providerFetch(url, init, opts);
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ProviderError("bad_request", "The provider returned a response that is not JSON.");
  }
}
