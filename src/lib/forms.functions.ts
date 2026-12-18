import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { inquirySchema } from "./inquiry";
import { challengeSchema } from "./challenge";
import { attributionSchema } from "./attribution";

const MIN_FILL_MS = 2500;

export type FormResult =
  | { ok: true; stored: boolean; emailed: boolean; reference?: string; uploadToken?: string }
  | { ok: false; error: string };

const knownMessages = ["Too many submissions", "Enter a valid email", "Consent is required"];
function publicError(message: string | undefined, fallback: string) {
  if (message && knownMessages.some((m) => message.startsWith(m))) return message;
  return fallback;
}

export const submitInquiry = createServerFn({ method: "POST" })
  .validator(
    inquirySchema.extend({
      website: z.string().max(200),
      startedAt: z.number(),
      attribution: attributionSchema,
    }),
  )
  .handler(async ({ data }): Promise<FormResult> => {
    // Bots fill the hidden field or submit instantly; answer as if it worked.
    if (data.website || Date.now() - data.startedAt < MIN_FILL_MS)
      return { ok: true, stored: false, emailed: true };
    const { getSupabase } = await import("./supabase/client");
    const supabase = getSupabase();
    if (!supabase) return { ok: true, stored: false, emailed: false };
    const { visitorFingerprint } = await import("./server/request.server");
    const { ipHash, userAgent } = await visitorFingerprint();
    const { error } = await supabase.rpc("submit_inquiry", {
      _name: data.name,
      _email: data.email,
      _company: data.company,
      _service: data.projectType,
      _budget: data.budget,
      _timeline: data.timeline,
      _message: data.message,
      _ip_hash: ipHash,
      _user_agent: userAgent,
      _attribution: data.attribution,
    });
    if (error) {
      console.error("[inquiry]", error.message);
      return {
        ok: false,
        error: publicError(
          error.message,
          "We couldn’t save your inquiry. Please try again in a moment.",
        ),
      };
    }
    const { getEmailConfig, sendEmail } = await import("./server/email.server");
    const config = await getEmailConfig();
    let emailed = false;
    if (config.configured && config.adminTo) {
      const status = await sendEmail({
        to: config.adminTo,
        replyTo: data.email,
        subject: `New project inquiry from ${data.name}`,
        text: `${data.name} <${data.email}>${data.company ? ` · ${data.company}` : ""}\n\n${data.projectType} · ${data.budget} · ${data.timeline}\n\n${data.message}`,
      });
      emailed = status === "sent";
    }
    return { ok: true, stored: true, emailed };
  });

export const submitChallenge = createServerFn({ method: "POST" })
  .validator(
    challengeSchema.extend({
      website: z.string().max(200),
      startedAt: z.number(),
      attribution: attributionSchema,
    }),
  )
  .handler(async ({ data }): Promise<FormResult> => {
    if (data.website || Date.now() - data.startedAt < MIN_FILL_MS)
      return { ok: true, stored: false, emailed: true, reference: "BC-RECEIVED" };
    const { getSupabase } = await import("./supabase/client");
    const supabase = getSupabase();
    if (!supabase) return { ok: true, stored: false, emailed: false };
    const { visitorFingerprint, siteUrl } = await import("./server/request.server");
    const { ipHash, userAgent } = await visitorFingerprint();
    const { data: created, error } = await supabase.rpc("submit_challenge", {
      _full_name: data.fullName,
      _email: data.email,
      _company: data.company,
      _website_url: data.websiteUrl,
      _industry: data.industry,
      _current_problems: data.currentProblems,
      _desired_improvements: data.desiredImprovements,
      _reference_sites: data.referenceSites,
      _additional_info: data.additionalInfo,
      _consent: data.consent,
      _ip_hash: ipHash,
      _user_agent: userAgent,
      _attribution: data.attribution,
    });
    if (error || !created || typeof created !== "object" || Array.isArray(created)) {
      console.error("[challenge]", error?.message);
      return {
        ok: false,
        error: publicError(
          error?.message,
          "We couldn’t save your request. Please try again in a moment.",
        ),
      };
    }
    const record = created as { id: string; reference: string; upload_token: string };
    const { getEmailConfig, sendEmail } = await import("./server/email.server");
    const config = await getEmailConfig();
    let emailed = false;
    if (config.configured) {
      const [adminStatus] = await Promise.all([
        config.adminTo
          ? sendEmail({
              to: config.adminTo,
              replyTo: data.email,
              subject: `24-hour challenge request ${record.reference} — ${data.company}`,
              text: `${data.fullName} <${data.email}>\n${data.company} · ${data.industry}\n${data.websiteUrl}\n\nProblems:\n${data.currentProblems}\n\nImprovements:\n${data.desiredImprovements}\n\nReview: ${siteUrl()}/admin/challenge/${record.id}`,
            })
          : Promise.resolve("not_configured" as const),
        sendEmail({
          to: data.email,
          subject: `We received your 24-hour challenge request (${record.reference})`,
          text: `Hi ${data.fullName},\n\nThanks for sending ${data.websiteUrl}. We review every request personally and will confirm by email whether we can take it on.\n\nThe 24 hours start only once your request is accepted and the brief is complete.\n\nReference: ${record.reference}\n\nBuildCraft`,
        }),
      ]);
      emailed = adminStatus === "sent";
    }
    return {
      ok: true,
      stored: true,
      emailed,
      reference: record.reference,
      uploadToken: record.upload_token,
    };
  });
