import { createMiddleware } from "@tanstack/react-start";
import { getSupabase } from "./client";

/**
 * Sends the signed-in admin's access token with every server-function call so admin
 * functions can verify it. Safe when Supabase is not configured (sends nothing).
 */
export const attachAdminAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const supabase = getSupabase();
  const token = supabase ? (await supabase.auth.getSession()).data.session?.access_token : undefined;
  return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
});
