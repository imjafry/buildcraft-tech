import { createMiddleware } from "@tanstack/react-start";

export const ADMIN_AUTH_STORAGE_KEY = "buildcraft-admin-auth";

/**
 * Sends the signed-in admin's access token with server-function calls so admin functions can
 * verify it. Public visitors have no stored session, so Supabase is never loaded for them.
 */
export const attachAdminAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  let hasSession = false;
  try {
    hasSession = typeof window !== "undefined" && Boolean(window.localStorage.getItem(ADMIN_AUTH_STORAGE_KEY));
  } catch {
    hasSession = false;
  }
  if (!hasSession) return next();
  const { getSupabase } = await import("./client");
  const token = (await getSupabase()?.auth.getSession())?.data.session?.access_token;
  return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
});
