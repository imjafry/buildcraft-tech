/**
 * Sends transactional mail with the Resend key stored as a Supabase secret.
 * The app server calls this with the service-role key; the Resend key never leaves Supabase.
 *
 * Secrets (Dashboard → Edge Functions → Secrets):
 *   RESEND_API_KEY              required
 *   EMAIL_FROM                  optional, defaults below
 *   ADMIN_NOTIFICATION_EMAIL    optional, defaults below
 */
const DEFAULT_FROM = "BuildCraft <studio@buildcraft.tech>";
const DEFAULT_ADMIN_TO = "studio@buildcraft.tech";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Gateway must keep verify_jwt on, so this payload was signed by the project. */
function isServiceRole(req: Request) {
  const header = (req.headers.get("Authorization") ?? "").trim();
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  const injected = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim();
  if (injected && token === injected) return true;

  const part = token.split(".")[1];
  if (!part) return false;
  try {
    const padded = part.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((part.length + 3) % 4);
    const payload = JSON.parse(atob(padded)) as { role?: string; ref?: string };
    const projectRef = (Deno.env.get("SUPABASE_URL") ?? "").replace(/^https?:\/\//, "").split(".")[0];
    return payload.role === "service_role" && Boolean(projectRef) && payload.ref === projectRef;
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!isServiceRole(req)) return json({ error: "Unauthorized" }, 401);

  const key = (Deno.env.get("RESEND_API_KEY") ?? "").trim();
  const from = (Deno.env.get("EMAIL_FROM") ?? "").trim() || DEFAULT_FROM;
  const adminTo = (Deno.env.get("ADMIN_NOTIFICATION_EMAIL") ?? "").trim() || DEFAULT_ADMIN_TO;

  let body: {
    op?: string;
    to?: string;
    subject?: string;
    text?: string;
    html?: string;
    replyTo?: string;
  };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  if (body.op === "config") {
    return json({ configured: Boolean(key && from), from, adminTo });
  }

  const to = (body.to ?? "").trim();
  if (!key || !from || !to) return json({ status: "not_configured" });

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        subject: body.subject ?? "",
        text: body.text ?? "",
        ...(body.html ? { html: body.html } : {}),
        ...(body.replyTo ? { reply_to: body.replyTo } : {}),
      }),
    });
    if (!response.ok) {
      console.error("[send-email]", response.status, await response.text().catch(() => ""));
      return json({ status: "failed" });
    }
    return json({ status: "sent" });
  } catch (error) {
    console.error("[send-email]", error);
    return json({ status: "failed" });
  }
});
