/**
 * Provider orchestration: key rotation, automatic fallback, retries with exponential backoff,
 * rate-limit cool-downs, usage tracking and health updates. Storage is injected so the logic
 * is unit-testable without a database.
 */
import { ProviderError, redact } from "./http.server";

export interface ProviderRow {
  id: string;
  enabled: boolean;
  supported: boolean;
  priority: number;
  settings: Record<string, unknown>;
}

export interface KeyRow {
  id: string;
  provider_id: string;
  label: string;
  enabled: boolean;
  is_default: boolean;
  priority: number;
  status: string;
  rate_limited_until: string | null;
  last_used_at: string | null;
  settings: Record<string, unknown>;
}

export interface UsageRecord {
  provider_id: string;
  key_id: string | null;
  task: string;
  outcome: "success" | "error" | "rate_limited" | "timeout" | "unavailable";
  http_status: number | null;
  latency_ms: number;
  units: number;
  estimated_cost: number;
  error: string;
}

export interface RunnerStore {
  providers(ids: string[]): Promise<ProviderRow[]>;
  keys(providerId: string): Promise<KeyRow[]>;
  secret(keyId: string): Promise<string | null>;
  recordUsage(u: UsageRecord): Promise<void>;
  updateKey(id: string, patch: Record<string, unknown>): Promise<void>;
  updateProvider(id: string, patch: Record<string, unknown>): Promise<void>;
}

export interface CallContext {
  provider: ProviderRow;
  key: KeyRow | null;
  secret: string | null;
  /** Provider settings overlaid with key settings. */
  settings: Record<string, unknown>;
}

export interface CallResult<T> {
  value: T;
  units?: number;
  cost?: number;
}

export interface Attempt {
  provider: string;
  key: string | null;
  outcome: string;
  error: string;
}

export class AllProvidersFailedError extends Error {
  constructor(
    public task: string,
    public attempts: Attempt[],
  ) {
    super(
      attempts.length
        ? `No provider could complete "${task}": ${attempts.map((a) => `${a.provider}${a.key ? ` (${a.key})` : ""}: ${a.error}`).join("; ")}`
        : `No enabled provider with a usable API key is configured for "${task}".`,
    );
    this.name = "AllProvidersFailedError";
  }
}

/** Providers that work without an API key (public endpoints). */
export const KEY_OPTIONAL = new Set(["openstreetmap", "pagespeed"]);

export function orderKeys(keys: KeyRow[], rotation: string, now: number): KeyRow[] {
  const usable = keys.filter(
    (k) =>
      k.enabled &&
      k.status !== "revoked" &&
      !(k.rate_limited_until && Date.parse(k.rate_limited_until) > now),
  );
  const lastUsed = (k: KeyRow) => (k.last_used_at ? Date.parse(k.last_used_at) : 0);
  return [...usable].sort((a, b) => {
    if (rotation !== "round_robin" && a.is_default !== b.is_default) return a.is_default ? -1 : 1;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return lastUsed(a) - lastUsed(b);
  });
}

export interface RunOptions<T> {
  task: string;
  order: string[];
  store: RunnerStore;
  call: (ctx: CallContext) => Promise<CallResult<T>>;
  maxRetries?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  /** Stop after the first provider that has usable keys but fails with a bad request. */
  failFastOnBadRequest?: boolean;
}

export interface RunResult<T> {
  value: T;
  providerId: string;
  keyId: string | null;
  attempts: Attempt[];
}

const defaultSleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runWithFallback<T>(opts: RunOptions<T>): Promise<RunResult<T>> {
  const { store, task } = opts;
  const maxRetries = opts.maxRetries ?? 2;
  const baseDelay = opts.baseDelayMs ?? 500;
  const sleep = opts.sleep ?? defaultSleep;
  const now = opts.now ?? Date.now;
  const attempts: Attempt[] = [];
  const rows = await store.providers(opts.order);
  const providers = opts.order
    .map((id) => rows.find((r) => r.id === id))
    .filter((p): p is ProviderRow => Boolean(p && p.enabled && p.supported));

  for (const provider of providers) {
    const rotation = String(provider.settings["rotation"] ?? "preferred");
    let keys: (KeyRow | null)[] = orderKeys(await store.keys(provider.id), rotation, now());
    if (!keys.length && KEY_OPTIONAL.has(provider.id)) keys = [null];
    let providerFailed = false;
    for (const key of keys) {
      const secret = key ? await store.secret(key.id) : null;
      if (key && !secret) {
        attempts.push({
          provider: provider.id,
          key: key.label,
          outcome: "error",
          error: "Key material missing",
        });
        continue;
      }
      const settings = { ...provider.settings, ...(key?.settings ?? {}) };
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        const started = now();
        try {
          const result = await opts.call({ provider, key, secret, settings });
          await store.recordUsage({
            provider_id: provider.id,
            key_id: key?.id ?? null,
            task,
            outcome: "success",
            http_status: 200,
            latency_ms: now() - started,
            units: result.units ?? 1,
            estimated_cost: result.cost ?? 0,
            error: "",
          });
          if (key)
            await store.updateKey(key.id, {
              last_used_at: new Date(now()).toISOString(),
              status: "ok",
              last_error: "",
              rate_limited_until: null,
            });
          await store.updateProvider(provider.id, {
            health_status: "healthy",
            health_checked_at: new Date(now()).toISOString(),
            last_error: "",
          });
          return { value: result.value, providerId: provider.id, keyId: key?.id ?? null, attempts };
        } catch (error) {
          const pe =
            error instanceof ProviderError
              ? error
              : new ProviderError("unavailable", (error as Error)?.message ?? String(error));
          const message = redact(pe.message, [secret]);
          const outcome =
            pe.kind === "rate_limited"
              ? "rate_limited"
              : pe.kind === "timeout"
                ? "timeout"
                : pe.kind === "unavailable"
                  ? "unavailable"
                  : "error";
          await store.recordUsage({
            provider_id: provider.id,
            key_id: key?.id ?? null,
            task,
            outcome,
            http_status: pe.status ?? null,
            latency_ms: now() - started,
            units: 0,
            estimated_cost: 0,
            error: message,
          });
          attempts.push({
            provider: provider.id,
            key: key?.label ?? null,
            outcome,
            error: message,
          });
          if (pe.kind === "rate_limited") {
            if (key)
              await store.updateKey(key.id, {
                status: "rate_limited",
                last_error: message,
                rate_limited_until: new Date(
                  now() + Math.min(pe.retryAfterMs ?? 60_000, 3_600_000),
                ).toISOString(),
              });
            break; // next key
          }
          if (pe.kind === "auth") {
            if (key) await store.updateKey(key.id, { status: "error", last_error: message });
            break; // next key
          }
          if (pe.kind === "bad_request" || pe.kind === "unsupported") {
            providerFailed = true;
            break;
          }
          // unavailable / timeout: retry this key with exponential backoff, then move on.
          if (attempt < maxRetries) {
            await sleep(baseDelay * 2 ** attempt + Math.floor(Math.random() * 100));
            continue;
          }
          providerFailed = true;
          if (key) await store.updateKey(key.id, { last_error: message });
        }
      }
      if (providerFailed) break;
    }
    if (providerFailed || keys.length)
      await store.updateProvider(provider.id, {
        health_status: providerFailed ? "down" : "degraded",
        health_checked_at: new Date(now()).toISOString(),
        last_error: attempts.at(-1)?.error ?? "",
      });
    if (providerFailed && opts.failFastOnBadRequest) break;
  }
  throw new AllProvidersFailedError(task, attempts);
}
