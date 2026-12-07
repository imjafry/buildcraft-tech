/**
 * Transactional email. The Resend key, sender and admin inbox live as Supabase
 * secrets and are used only inside the `send-email` Edge Function. This server
 * never reads RESEND_API_KEY from the app environment.
 */
export type EmailStatus = "sent" | "failed" | "not_configured";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

export interface EmailSettings {
  configured: boolean;
  from: string;
  adminTo: string;
}

function serverEnv(name: string) {
  return (typeof process !== "undefined" ? process.env[name] : undefined)?.trim() || "";
}

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );

export function textToHtml(text: string) {
  return `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#141416">${text
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("")}</div>`;
}

let cached: { at: number; settings: EmailSettings } | null = null;

async function callFunction(body: Record<string, unknown>): Promise<Response | null> {
  const url = (serverEnv("SUPABASE_URL") || serverEnv("VITE_SUPABASE_URL")).replace(/\/+$/, "");
  const key = serverEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return null;
  try {
    return await fetch(`${url}/functions/v1/send-email`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        apikey: key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    console.error("[email] could not reach Supabase", error);
    return null;
  }
}

export async function getEmailConfig(): Promise<EmailSettings> {
  if (cached && Date.now() - cached.at < 60_000) return cached.settings;
  const empty = { configured: false, from: "", adminTo: "" };
  const response = await callFunction({ op: "config" });
  if (!response?.ok) {
    if (response) console.error("[email] config", response.status);
    return empty;
  }
  const data = (await response.json().catch(() => null)) as Partial<EmailSettings> | null;
  const settings = {
    configured: Boolean(data?.configured),
    from: typeof data?.from === "string" ? data.from : "",
    adminTo: typeof data?.adminTo === "string" ? data.adminTo : "",
  };
  cached = { at: Date.now(), settings };
  return settings;
}

export async function sendEmail(message: EmailMessage): Promise<EmailStatus> {
  if (!message.to) return "not_configured";
  const response = await callFunction({
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html ?? textToHtml(message.text),
    ...(message.replyTo ? { replyTo: message.replyTo } : {}),
  });
  if (!response) return "not_configured";
  if (!response.ok) {
    console.error("[email] function rejected", response.status, await response.text().catch(() => ""));
    return response.status === 404 ? "not_configured" : "failed";
  }
  const data = (await response.json().catch(() => null)) as { status?: EmailStatus } | null;
  if (data?.status === "sent" || data?.status === "failed" || data?.status === "not_configured")
    return data.status;
  return "failed";
}
