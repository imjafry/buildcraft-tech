import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

type Ok<T> = { ok: true } & T;
type Fail = { ok: false; error: string };

async function guard() {
  const { requireAdmin, AuthError } = await import("./server/admin-auth.server");
  try {
    return { admin: await requireAdmin() };
  } catch (error) {
    return { error: error instanceof AuthError ? error.message : "Could not verify your session." };
  }
}

/** Whether transactional email is configured. Never returns secrets. */
export const getEmailStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<
    Ok<{ configured: boolean; from: string; adminTo: string; siteUrl: string }> | Fail
  > => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    const { getEmailConfig } = await import("./server/email.server");
    const { siteUrl } = await import("./server/request.server");
    const c = await getEmailConfig();
    return {
      ok: true,
      configured: c.configured,
      from: c.from,
      adminTo: c.adminTo,
      siteUrl: siteUrl(),
    };
  },
);

/**
 * Checks whether a site can be shown inside an iframe on buildcraft.tech by reading its
 * X-Frame-Options and Content-Security-Policy frame-ancestors headers. It does not try to
 * get around either; blocked sites fall back to the screenshot/video preview.
 */
export const checkEmbeddable = createServerFn({ method: "POST" })
  .validator(
    z.object({ url: z.string().url().max(500), projectId: z.string().uuid().optional() }),
  )
  .handler(async ({ data }): Promise<Ok<{ embeddable: boolean; reason: string }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    const { siteUrl } = await import("./server/request.server");
    let embeddable = false;
    let reason = "";
    try {
      const target = new URL(data.url);
      if (!["http:", "https:"].includes(target.protocol))
        throw new Error("Only http(s) addresses can be previewed.");
      const response = await fetch(target, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": "BuildCraft preview check" },
      });
      const xfo = (response.headers.get("x-frame-options") ?? "").toLowerCase();
      const csp = (response.headers.get("content-security-policy") ?? "").toLowerCase();
      const ancestors = csp
        .split(";")
        .map((d) => d.trim())
        .find((d) => d.startsWith("frame-ancestors"));
      const ownHost = new URL(siteUrl()).host;
      if (response.url.startsWith("http://")) {
        reason = "The site is served over http, which browsers block inside an https page.";
      } else if (xfo.includes("deny") || xfo.includes("sameorigin")) {
        reason = `The site sends X-Frame-Options: ${xfo.toUpperCase()}, so it cannot be embedded.`;
      } else if (ancestors && !/\*(\s|$)/.test(ancestors) && !ancestors.includes(ownHost)) {
        reason = `The site only allows embedding from: ${ancestors.replace("frame-ancestors", "").trim() || "nowhere"}.`;
      } else if (!response.ok) {
        reason = `The site answered with status ${response.status}.`;
      } else {
        embeddable = true;
        reason = "The site allows embedding.";
      }
    } catch (error) {
      reason =
        error instanceof Error
          ? `Could not reach the site: ${error.message}`
          : "Could not reach the site.";
    }
    if (data.projectId) {
      await g.admin.supabase
        .from("portfolio_projects")
        .update({ preview_embeddable: embeddable, preview_checked_at: new Date().toISOString() })
        .eq("id", data.projectId);
    }
    return { ok: true, embeddable, reason };
  });

const templates = [
  "info_request",
  "accepted",
  "delivered",
  "rejected",
  "follow_up",
  "custom",
] as const;

/** Emails the person who submitted a challenge and records it in the activity trail. */
export const sendChallengeEmail = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().uuid(),
      template: z.enum(templates),
      subject: z.string().trim().min(3).max(200),
      message: z.string().trim().min(5).max(6000),
    }),
  )
  .handler(async ({ data }): Promise<Ok<{ status: string }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    const { supabase, userId } = g.admin;
    const { data: sub, error } = await supabase
      .from("challenge_submissions")
      .select("id,email,full_name,reference")
      .eq("id", data.id)
      .single();
    if (error || !sub) return { ok: false, error: "Challenge not found." };
    const { sendEmail, getEmailConfig } = await import("./server/email.server");
    const adminTo = (await getEmailConfig()).adminTo;
    const status = await sendEmail({
      to: sub.email,
      subject: data.subject,
      text: data.message,
      ...(adminTo ? { replyTo: adminTo } : {}),
    });
    await supabase.from("challenge_activity").insert({
      submission_id: sub.id,
      actor_id: userId,
      kind: "email",
      message:
        status === "sent"
          ? `Email sent: ${data.subject}`
          : `Email not sent (${status.replace("_", " ")}): ${data.subject}`,
      metadata: { template: data.template, status, subject: data.subject },
    });
    if (status === "not_configured") {
      return {
        ok: false,
        error:
          "Email delivery is not configured yet. Set RESEND_API_KEY in Supabase secrets, or copy the message and send it yourself.",
      };
    }
    if (status === "failed")
      return {
        ok: false,
        error: "The email provider rejected the message. Check the provider dashboard.",
      };
    return { ok: true, status };
  });
