/**
 * Server-side data access for background jobs and secret handling. Uses the Supabase service
 * role (server-only, bypasses RLS) — never import this from route or component files.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import { decryptSecret } from "./crypto.server";
import type { KeyRow, ProviderRow, RunnerStore } from "./providers/runner.server";

export type ServiceClient = SupabaseClient<Database>;

let client: ServiceClient | null = null;

/**
 * supabase-js builds a Realtime client even when it is unused, which throws on Node < 22
 * ("native WebSocket not found"). Background jobs never use realtime, so give it a closed stub,
 * the same way src/lib/supabase/client.ts does.
 */
function realtimeOptions() {
  if (typeof WebSocket !== "undefined") return {};
  class ClosedWebSocket {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSING = 2;
    static readonly CLOSED = 3;
    readyState = ClosedWebSocket.CLOSED;
    close() {}
    send() {}
    addEventListener() {}
    removeEventListener() {}
    dispatchEvent() {
      return false;
    }
  }
  return { transport: ClosedWebSocket as unknown as typeof WebSocket };
}

function env(name: string) {
  return (typeof process !== "undefined" ? process.env[name] : undefined)?.trim() || "";
}

export function serviceConfigured() {
  return (
    Boolean(env("SUPABASE_URL") || env("VITE_SUPABASE_URL")) &&
    Boolean(env("SUPABASE_SERVICE_ROLE_KEY"))
  );
}

export function serviceDb(): ServiceClient {
  if (client) return client;
  const url = env("SUPABASE_URL") || env("VITE_SUPABASE_URL");
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key)
    throw new Error(
      "Lead intelligence background processing needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server.",
    );
  client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    realtime: realtimeOptions(),
  });
  return client;
}

/** Allows tests to inject a fake client. */
export function setServiceDb(c: ServiceClient | null) {
  client = c;
}

export const asJson = (v: unknown) => v as Json;

export async function getSetting<T>(db: ServiceClient, key: string, fallback: T): Promise<T> {
  const { data } = await db.from("li_settings").select("value").eq("key", key).maybeSingle();
  if (!data) return fallback;
  return { ...(fallback as object), ...((data.value as object) ?? {}) } as T;
}

export async function getRouting(db: ServiceClient, task: string): Promise<string[]> {
  const { data } = await db
    .from("li_task_routing")
    .select("provider_order")
    .eq("task", task)
    .maybeSingle();
  return data?.provider_order ?? [];
}

export function runnerStore(db: ServiceClient): RunnerStore {
  return {
    async providers(ids) {
      const { data, error } = await db
        .from("li_providers")
        .select("id,enabled,supported,priority,settings")
        .in("id", ids);
      if (error) throw new Error(error.message);
      return (data ?? []).map((p) => ({
        ...p,
        settings: (p.settings ?? {}) as Record<string, unknown>,
      })) as ProviderRow[];
    },
    async keys(providerId) {
      const { data, error } = await db
        .from("li_api_keys")
        .select(
          "id,provider_id,label,enabled,is_default,priority,status,rate_limited_until,last_used_at,settings",
        )
        .eq("provider_id", providerId);
      if (error) throw new Error(error.message);
      return (data ?? []).map((k) => ({
        ...k,
        settings: (k.settings ?? {}) as Record<string, unknown>,
      })) as KeyRow[];
    },
    async secret(keyId) {
      const { data } = await db
        .from("li_api_key_secrets")
        .select("ciphertext,iv")
        .eq("key_id", keyId)
        .maybeSingle();
      if (!data) return null;
      return decryptSecret(data.ciphertext, data.iv);
    },
    async recordUsage(u) {
      await db.from("li_provider_usage").insert(u);
      if (u.key_id) {
        const { data } = await db
          .from("li_api_keys")
          .select("success_count,error_count")
          .eq("id", u.key_id)
          .maybeSingle();
        if (data)
          await db
            .from("li_api_keys")
            .update(
              u.outcome === "success"
                ? { success_count: data.success_count + 1 }
                : { error_count: data.error_count + 1 },
            )
            .eq("id", u.key_id);
      }
    },
    async updateKey(id, patch) {
      await db
        .from("li_api_keys")
        .update(patch as Database["public"]["Tables"]["li_api_keys"]["Update"])
        .eq("id", id);
    },
    async updateProvider(id, patch) {
      await db
        .from("li_providers")
        .update(patch as Database["public"]["Tables"]["li_providers"]["Update"])
        .eq("id", id);
    },
  };
}

type EvidenceInsert = Database["public"]["Tables"]["li_evidence"]["Insert"];

/** Inserts evidence, ignoring exact duplicates (same business, claim, source and summary). */
export async function addEvidence(db: ServiceClient, rows: EvidenceInsert[]) {
  if (!rows.length) return;
  const { error } = await db
    .from("li_evidence")
    .upsert(rows, { onConflict: "business_id,fingerprint", ignoreDuplicates: true });
  if (error) throw new Error(`Could not store evidence: ${error.message}`);
}

/** Inserts one evidence record and returns its id (existing id when it is a duplicate). */
export async function addEvidenceOne(
  db: ServiceClient,
  row: EvidenceInsert,
): Promise<string | null> {
  await addEvidence(db, [row]);
  const { data } = await db
    .from("li_evidence")
    .select("id")
    .eq("business_id", row.business_id)
    .eq("claim", row.claim)
    .eq("source_url", row.source_url)
    .eq("summary", row.summary ?? "")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.id ?? null;
}

export async function leadEvent(
  db: ServiceClient,
  businessId: string,
  kind: string,
  message: string,
  data: Record<string, unknown> = {},
  actorId: string | null = null,
) {
  await db
    .from("li_lead_events")
    .insert({ business_id: businessId, kind, message, data: asJson(data), actor_id: actorId });
  await db
    .from("li_businesses")
    .update({ last_activity_at: new Date().toISOString() })
    .eq("id", businessId);
}
