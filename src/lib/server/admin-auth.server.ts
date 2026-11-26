import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseForToken, type TypedClient } from "@/lib/supabase/client";

export class AuthError extends Error {
  constructor(message = "Sign in as an administrator to continue.") {
    super(message);
    this.name = "AuthError";
  }
}

/**
 * Verifies the bearer token on a server-function request and confirms the admin role in the
 * database. Returns a client that acts as that admin, so every query still goes through RLS.
 */
export async function requireAdmin(): Promise<{
  supabase: TypedClient;
  userId: string;
  email: string;
}> {
  const header = getRequestHeader("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new AuthError();
  const supabase = supabaseForToken(token);
  if (!supabase) throw new AuthError("Supabase is not configured.");
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new AuthError();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) throw new AuthError("This account does not have admin access.");
  return { supabase, userId: data.user.id, email: data.user.email ?? "" };
}
