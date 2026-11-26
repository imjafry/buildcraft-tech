/**
 * Transactional email through Resend's HTTP API (works on Cloudflare Workers).
 * Nothing is sent until RESEND_API_KEY and EMAIL_FROM are configured; callers record
 * "not_configured" instead so the admin can see that delivery is off.
 */
export type EmailStatus = "sent" | "failed" | "not_configured";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

function env(name: string) {
  return (typeof process !== "undefined" ? process.env[name] : undefined)?.trim() || "";
}

export function emailConfig() {
  return {
    configured: Boolean(env("RESEND_API_KEY") && env("EMAIL_FROM")),
    from: env("EMAIL_FROM"),
    adminTo: env("ADMIN_NOTIFICATION_EMAIL"),
  };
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

export async function sendEmail(message: EmailMessage): Promise<EmailStatus> {
  const key = env("RESEND_API_KEY");
  const from = env("EMAIL_FROM");
  if (!key || !from || !message.to) return "not_configured";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html ?? textToHtml(message.text),
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      }),
    });
    if (!response.ok) {
      console.error(
        "[email] provider rejected message",
        response.status,
        await response.text().catch(() => ""),
      );
      return "failed";
    }
    return "sent";
  } catch (error) {
    console.error("[email] send failed", error);
    return "failed";
  }
}
