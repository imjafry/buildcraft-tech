import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null | undefined;

/** Returns the browser client, or null until VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY are set. */
export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;
  client =
    url && key
      ? createClient(url, key, {
          auth: {
            persistSession: typeof window !== "undefined",
            autoRefreshToken: typeof window !== "undefined",
          },
        })
      : null;
  return client;
}

export function isSupabaseConfigured() {
  return getSupabase() !== null;
}

export function requireSupabase(): SupabaseClient {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase is not configured yet.");
  return supabase;
}
