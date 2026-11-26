import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase, type TypedClient } from "@/lib/supabase/client";

export function db(): TypedClient {
  const client = getSupabase();
  if (!client) throw new Error("Supabase is not configured.");
  return client;
}

export type AdminCheck =
  | { status: "unconfigured" }
  | { status: "signed-out" }
  | { status: "forbidden"; email: string }
  | { status: "admin"; session: Session; userId: string; email: string };

/** Confirms there is a session and that the database grants the admin role. */
export async function checkAdmin(): Promise<AdminCheck> {
  const supabase = getSupabase();
  if (!supabase) return { status: "unconfigured" };
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session) return { status: "signed-out" };
  const { data: isAdmin, error } = await supabase.rpc("is_admin");
  if (error || isAdmin !== true) return { status: "forbidden", email: session.user.email ?? "" };
  return { status: "admin", session, userId: session.user.id, email: session.user.email ?? "" };
}

export function useAuthUser() {
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    void supabase.auth
      .getUser()
      .then(({ data }) => data.user && setUser({ id: data.user.id, email: data.user.email ?? "" }));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session ? { id: session.user.id, email: session.user.email ?? "" } : null);
      if (
        event === "SIGNED_OUT" &&
        window.location.pathname.startsWith("/admin") &&
        !window.location.pathname.startsWith("/admin/login")
      ) {
        window.location.assign("/admin/login");
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return user;
}

/** Turns a Supabase/PostgREST error into a message an admin can act on. */
export function friendlyError(error: unknown): string {
  const e = error as { message?: string; code?: string } | null;
  const message = e?.message ?? (error instanceof Error ? error.message : "Something went wrong.");
  if (e?.code === "23505")
    return "That value is already used by another record (it must be unique).";
  if (e?.code === "23503")
    return "This record is linked to other records. Remove those links first.";
  if (e?.code === "42501" || /row-level security|permission denied/i.test(message))
    return "Your account isn’t allowed to do that. Sign in again as an administrator.";
  if (/JWT|token/i.test(message)) return "Your session expired. Sign in again.";
  return message;
}
