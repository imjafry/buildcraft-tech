import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { ADMIN_AUTH_STORAGE_KEY } from "./auth-attacher";

export type TypedClient = SupabaseClient<Database>;

/** Public Supabase settings. Only the project URL and the publishable (anon) key ever reach the browser. */
export function publicSupabaseConfig(): { url: string; key: string } | null {
  const env = import.meta.env as Record<string, string | undefined>;
  const serverEnv = typeof process !== "undefined" ? process.env : {};
  const url = env["VITE_SUPABASE_URL"] || serverEnv["SUPABASE_URL"] || "";
  const key =
    env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
    env["VITE_SUPABASE_ANON_KEY"] ||
    serverEnv["SUPABASE_PUBLISHABLE_KEY"] ||
    serverEnv["SUPABASE_ANON_KEY"] ||
    "";
  if (!url || !key || !/^https?:\/\//.test(url)) return null;
  return { url: url.replace(/\/+$/, ""), key };
}

/**
 * supabase-js always constructs a Realtime client. On Node < 22 that throws
 * (“native WebSocket not found”). This app never uses realtime on the server,
 * so provide a closed stub transport when WebSocket is missing.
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

let browserClient: TypedClient | null | undefined;
let serverClient: TypedClient | null | undefined;

/**
 * The shared client. In the browser it keeps the admin session in localStorage;
 * on the server it is stateless and only ever reads public, RLS-filtered data.
 * Returns null when Supabase is not configured so pages can fall back to defaults.
 */
export function getSupabase(): TypedClient | null {
  const isBrowser = typeof window !== "undefined";
  if (isBrowser && browserClient !== undefined) return browserClient;
  if (!isBrowser && serverClient !== undefined) return serverClient;
  const config = publicSupabaseConfig();
  const client = config
    ? createClient<Database>(config.url, config.key, {
        auth: {
          persistSession: isBrowser,
          autoRefreshToken: isBrowser,
          detectSessionInUrl: isBrowser,
          storageKey: ADMIN_AUTH_STORAGE_KEY,
        },
        realtime: realtimeOptions(),
      })
    : null;
  if (isBrowser) browserClient = client;
  else serverClient = client;
  return client;
}

export function isSupabaseConfigured() {
  return publicSupabaseConfig() !== null;
}

export function requireSupabase(): TypedClient {
  const supabase = getSupabase();
  if (!supabase)
    throw new Error(
      "Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.",
    );
  return supabase;
}

/** A per-request client that acts as the signed-in user (server side, for admin server functions). */
export function supabaseForToken(token: string): TypedClient | null {
  const config = publicSupabaseConfig();
  if (!config) return null;
  return createClient<Database>(config.url, config.key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    realtime: realtimeOptions(),
  });
}
