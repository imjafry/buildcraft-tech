/**
 * Outreach: AI-personalised drafts, mailbox drafts (IMAP), compliant sending (SMTP), follow-ups,
 * inbox reply/bounce detection and suppression. A message is recorded as "sent" only after the
 * SMTP server accepts it (250 reply to DATA)
 * a message id for it.
 */
import { countryByCode, isEuropean } from "../constants";
import {
  assembleEmail,
  assembleFollowup,
  assembleWhatsApp,
  DEFAULT_IDENTITY,
  DEFAULT_PRICING,
  validateEmail,
  type Identity,
  type Pricing,
} from "../compose";
import type { Database } from "@/lib/supabase/database.types";
import { aiEmail, aiFollowup, aiWhatsApp } from "./ai.server";
import { signToken } from "./crypto.server";
import {
  asJson,
  getRouting,
  getSetting,
  leadEvent,
  runnerStore,
  type ServiceClient,
} from "./db.server";
import { mailAccount, transportFor, type MailAccountRow } from "./mail/mailbox.server";
import {
  bounceInfo,
  buildMessage,
  decodeWords,
  isAutoReply,
  isBounce,
  messageIds,
  newMessageId,
  parseAddress,
  parseMessage,
} from "./mail/mime";
import { ProviderError } from "./providers/http.server";
import { factsFor } from "./pipeline.server";

type Tables = Database["public"]["Tables"];
type Message = Tables["li_messages"]["Row"];

export interface SendingSettings {
  automatic_sending_enabled: boolean;
  daily_limit: number;
  hourly_limit: number;
  min_interval_seconds: number;
  max_attempts: number;
}
export const DEFAULT_SENDING: SendingSettings = {
  automatic_sending_enabled: false,
  daily_limit: 20,
  hourly_limit: 6,
  min_interval_seconds: 180,
  max_attempts: 3,
};

export interface OutreachDeps {
  db: ServiceClient;
  fetchImpl?: typeof fetch;
  now?: () => Date;
}

function env(name: string) {
  return (typeof process !== "undefined" ? process.env[name] : undefined)?.trim() || "";
}

export const siteOrigin = () => (env("SITE_URL") || "https://buildcraft.tech").replace(/\/+$/, "");

export async function unsubscribeUrl(email: string) {
  const t = await signToken("unsubscribe", { e: email.toLowerCase() });
  return `${siteOrigin()}/unsubscribe?t=${encodeURIComponent(t)}`;
}

async function identityAndPricing(db: ServiceClient) {
  const [id, pricing] = await Promise.all([
    getSetting<Identity>(db, "identity", DEFAULT_IDENTITY),
    getSetting<Pricing>(db, "pricing", DEFAULT_PRICING),
  ]);
  return { id, pricing };
}

const bandFor = (pricing: Pricing, cc: string) => (isEuropean(cc) ? pricing.europe : pricing.other);

async function leadContext(db: ServiceClient, businessId: string) {
  const { data: b } = await db.from("li_businesses").select("*").eq("id", businessId).maybeSingle();
  if (!b) throw new Error("Lead not found.");
  const { data: audit } = await db
    .from("li_website_audits")
    .select("*")
    .eq("business_id", businessId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const issues = ((audit?.issues ?? []) as { title: string; evidence: string }[]).map((i) => ({
    title: i.title,
    evidence: i.evidence,
  }));
  const facts = factsFor(b, issues, (audit?.metrics ?? {}) as Record<string, unknown>, "");
  return { b, audit, facts };
}

// --------------------------------------------------------------- generation
export async function generateInitialEmail(
  deps: OutreachDeps,
  businessId: string,
  opts: { campaignId?: string | null; campaignLeadId?: string | null; force?: boolean } = {},
) {
  const { db } = deps;
  const { b, facts } = await leadContext(db, businessId);
  if (!b.primary_email || b.email_status !== "verified")
    throw new Error("This lead has no verified email address.");
  const key = `initial:${opts.campaignId ?? "direct"}:${businessId}`;
  const { data: existing } = await db
    .from("li_messages")
    .select("*")
    .eq("idempotency_key", key)
    .maybeSingle();
  if (
    existing &&
    (["sent", "sending"].includes(existing.status) || (existing.edited_by_admin && !opts.force))
  )
    return existing;
  const order = await getRouting(db, "personalization");
  const gen = await aiEmail(
    {
      store: runnerStore(db),
      order,
      task: "personalization",
      ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
    },
    facts,
  );
  const { id, pricing } = await identityAndPricing(db);
  const band = bandFor(pricing, b.country_code);
  const { subject, body } = assembleEmail(
    gen.parts,
    id,
    band,
    await unsubscribeUrl(b.primary_email),
  );
  const validation = validateEmail(
    { subject, body, kind: "initial" },
    { id, band, websiteStatus: b.website_status, businessName: b.name },
  );
  const row = {
    idempotency_key: key,
    business_id: businessId,
    campaign_id: opts.campaignId ?? null,
    campaign_lead_id: opts.campaignLeadId ?? null,
    kind: "initial" as const,
    to_email: b.primary_email,
    subject,
    body,
    status: "draft" as const,
    ai_provider: gen.model,
    validation: asJson(validation),
    generation_meta: asJson({
      facts_used: {
        website_status: facts.website_status,
        issues: facts.verified_issues.map((i) => i.title),
      },
      generated_at: new Date().toISOString(),
    }),
    edited_by_admin: false,
    error: "",
  };
  const { data, error } = existing
    ? await db.from("li_messages").update(row).eq("id", existing.id).select("*").single()
    : await db.from("li_messages").insert(row).select("*").single();
  if (error || !data) throw new Error(error?.message ?? "Could not save the draft.");
  if (b.outreach_status === "none")
    await db.from("li_businesses").update({ outreach_status: "drafted" }).eq("id", businessId);
  await leadEvent(
    db,
    businessId,
    "email_drafted",
    `Personalised email drafted (${gen.model}).${validation.ok ? "" : ` Validation: ${validation.errors.join(" ")}`}`,
    { message_id: data.id },
  );
  return data;
}

export async function generateWhatsAppProposal(deps: OutreachDeps, businessId: string) {
  const { db } = deps;
  const { b, facts } = await leadContext(db, businessId);
  if (b.whatsapp_status !== "verified" || !b.whatsapp_number)
    throw new Error("This lead has no verified WhatsApp number.");
  const { data: ev } = await db
    .from("li_evidence")
    .select("id")
    .eq("business_id", businessId)
    .eq("claim", "whatsapp")
    .eq("verification_status", "verified")
    .order("confidence", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!ev) throw new Error("No source proves this WhatsApp number; it cannot be used.");
  const order = await getRouting(db, "personalization");
  const gen = await aiWhatsApp(
    {
      store: runnerStore(db),
      order,
      task: "personalization",
      ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
    },
    facts,
  );
  const { id, pricing } = await identityAndPricing(db);
  const message = assembleWhatsApp(gen.parts, id, pricing.europe);
  const { data, error } = await db
    .from("li_whatsapp_proposals")
    .upsert(
      {
        business_id: businessId,
        number: b.whatsapp_number,
        evidence_id: ev.id,
        message,
        ai_provider: gen.model,
      },
      { onConflict: "business_id" },
    )
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  await leadEvent(db, businessId, "whatsapp_drafted", "WhatsApp proposal generated.");
  return data;
}

// --------------------------------------------------------------- eligibility
export interface Eligibility {
  ok: boolean;
  reasons: string[];
}

export async function checkEligibility(
  db: ServiceClient,
  msg: Message,
  opts: { manual: boolean; testSend?: boolean },
): Promise<Eligibility> {
  const reasons: string[] = [];
  const email = msg.to_email.toLowerCase();
  if (opts.testSend) return { ok: true, reasons };
  const [{ data: b }, { data: sup }, { data: prior }] = await Promise.all([
    db.from("li_businesses").select("*").eq("id", msg.business_id).maybeSingle(),
    db.from("li_suppression").select("reason").eq("email", email).maybeSingle(),
    db
      .from("li_messages")
      .select("id")
      .eq("to_email", msg.to_email)
      .eq("kind", msg.kind)
      .eq("status", "sent")
      .neq("id", msg.id)
      .limit(1),
  ]);
  if (!b) return { ok: false, reasons: ["Lead not found."] };
  if (sup) reasons.push(`Address is on the suppression list (${sup.reason}).`);
  if (prior?.length)
    reasons.push(`A ${msg.kind.replace("_", " ")} email was already sent to this address.`);
  const { data: contact } = await db
    .from("li_contacts")
    .select("verification_status")
    .eq("business_id", b.id)
    .eq("kind", "email")
    .eq("normalized", email)
    .maybeSingle();
  if (contact?.verification_status !== "verified")
    reasons.push("The recipient address is not verified.");
  if (["unsubscribed", "bounced", "not_interested", "converted"].includes(b.outreach_status))
    reasons.push(`Lead is marked ${b.outreach_status.replace("_", " ")}.`);
  if (msg.kind !== "initial" && ["replied", "interested", "meeting"].includes(b.outreach_status))
    reasons.push("The prospect has already replied.");
  const { data: rule } = await db
    .from("li_country_rules")
    .select("email_basis,country_name")
    .eq("country_code", b.country_code)
    .maybeSingle();
  const basis =
    rule?.email_basis ??
    (countryByCode(b.country_code)?.europe ? "needs_review" : "legitimate_interest");
  if (basis === "consent_required" || basis === "blocked")
    reasons.push(
      `${rule?.country_name ?? b.country_code}: unsolicited marketing email requires prior consent under your country rules.`,
    );
  if (basis === "needs_review")
    reasons.push(
      `${rule?.country_name ?? b.country_code}: set a lawful basis for this country in Lead intelligence → Settings before sending.`,
    );
  const validation = (msg.validation ?? {}) as { ok?: boolean; errors?: string[] };
  if (validation.ok === false)
    reasons.push(`Content check failed: ${(validation.errors ?? []).join(" ")}`);
  if (!opts.manual) {
    const sending = await getSetting(db, "sending", DEFAULT_SENDING);
    if (!sending.automatic_sending_enabled)
      reasons.push("Automatic sending is turned off (draft-only mode).");
    if (!msg.campaign_id) reasons.push("Automatic sending only runs inside an approved campaign.");
    else {
      const { data: c } = await db
        .from("li_campaigns")
        .select("status,mode,approved_at")
        .eq("id", msg.campaign_id)
        .maybeSingle();
      if (!c || c.mode !== "send" || !c.approved_at)
        reasons.push("The campaign is not approved for sending.");
      if (c && c.status !== "active") reasons.push(`The campaign is ${c.status}.`);
    }
    if (msg.status !== "approved") reasons.push("The message has not been approved.");
  }
  return { ok: reasons.length === 0, reasons };
}

// --------------------------------------------------------------- mailbox drafts and sending
async function rawFor(
  db: ServiceClient,
  msg: Message,
  acct: MailAccountRow,
  opts: { testTo?: string; messageId?: string } = {},
) {
  const { id } = await identityAndPricing(db);
  const meta = (msg.generation_meta ?? {}) as Record<string, string>;
  const messageId = opts.messageId ?? (msg.message_id_header || newMessageId(acct.email));
  const raw = buildMessage({
    from: acct.email,
    fromName: acct.display_name || `${id.founder} | ${id.agency}`,
    to: opts.testTo ?? msg.to_email,
    subject: opts.testTo ? `[Test] ${msg.subject}` : msg.subject,
    body: msg.body,
    messageId,
    ...(meta["in_reply_to"]
      ? { inReplyTo: meta["in_reply_to"], references: meta["references"] || meta["in_reply_to"] }
      : {}),
    ...(opts.testTo
      ? {}
      : { listUnsubscribe: { url: await unsubscribeUrl(msg.to_email), mailto: acct.email } }),
  });
  return { raw, messageId };
}

/** Saves (or replaces) the message in the mailbox Drafts folder over IMAP. */
export async function saveMailDraft(deps: OutreachDeps, messageId: string) {
  const { db } = deps;
  const { data: msg } = await db.from("li_messages").select("*").eq("id", messageId).maybeSingle();
  if (!msg) throw new Error("Message not found.");
  if (["sent", "sending", "cancelled"].includes(msg.status))
    throw new Error(`The message is ${msg.status}.`);
  const { data: sup } = await db
    .from("li_suppression")
    .select("id")
    .eq("email", msg.to_email.toLowerCase())
    .maybeSingle();
  if (sup) throw new Error("The recipient is on the suppression list.");
  const acct = await mailAccount(db, msg.mail_account_id);
  const t = await transportFor(db, acct);
  const { raw, messageId: mid } = await rawFor(db, msg, acct);
  if (msg.draft_uid) await t.deleteDraft(msg.draft_uid).catch(() => {});
  const res = await t.appendDraft(raw);
  await db
    .from("li_messages")
    .update({
      draft_uid: res.uid || "saved",
      message_id_header: mid,
      mail_account_id: acct.id,
      error: "",
    })
    .eq("id", msg.id);
  await leadEvent(
    db,
    msg.business_id,
    "mail_draft",
    `${msg.draft_uid ? "Updated" : "Saved"} draft in ${acct.email} (Drafts folder).`,
    { message_id: msg.id },
  );
  return res.uid || "saved";
}

export async function sendTestEmail(deps: OutreachDeps, messageId: string) {
  const { db } = deps;
  const { data: msg } = await db.from("li_messages").select("*").eq("id", messageId).maybeSingle();
  if (!msg) throw new Error("Message not found.");
  const acct = await mailAccount(db, msg.mail_account_id);
  const t = await transportFor(db, acct);
  const { raw } = await rawFor(db, msg, acct, {
    testTo: acct.email,
    messageId: newMessageId(acct.email),
  });
  const r = await t.send(raw, { from: acct.email, to: [acct.email] });
  return { to: acct.email, response: r.response };
}

export interface SendOutcome {
  status: "sent" | "blocked" | "failed" | "retry";
  reasons: string[];
  messageId?: string;
}

export async function sendMessage(
  deps: OutreachDeps,
  messageId: string,
  opts: { manual: boolean },
): Promise<SendOutcome> {
  const { db } = deps;
  const now = deps.now ?? (() => new Date());
  const { data: msg } = await db.from("li_messages").select("*").eq("id", messageId).maybeSingle();
  if (!msg) return { status: "failed", reasons: ["Message not found."] };
  if (msg.status === "sent") return { status: "blocked", reasons: ["Already sent."] };
  const elig = await checkEligibility(db, msg, { manual: opts.manual });
  if (!elig.ok) {
    await db
      .from("li_messages")
      .update({ error: elig.reasons.join(" ") })
      .eq("id", msg.id);
    return { status: "blocked", reasons: elig.reasons };
  }
  const acct = await mailAccount(db, msg.mail_account_id);
  // Optimistic lock: only one worker may move the message to "sending".
  const { data: locked } = await db
    .from("li_messages")
    .update({ status: "sending", attempts: msg.attempts + 1, mail_account_id: acct.id })
    .eq("id", msg.id)
    .in("status", ["draft", "approved", "scheduled", "failed"])
    .select("id");
  if (!locked?.length)
    return { status: "blocked", reasons: ["Another process is already sending this message."] };
  try {
    const t = await transportFor(db, acct);
    const { raw, messageId: mid } = await rawFor(db, msg, acct);
    const res = await t.send(raw, { from: acct.email, to: [msg.to_email] });
    const sentAt = now().toISOString();
    const meta = (msg.generation_meta ?? {}) as Record<string, string>;
    const root = msg.kind === "initial" ? mid : meta["thread_root"] || meta["in_reply_to"] || mid;
    await db
      .from("li_messages")
      .update({
        status: "sent",
        sent_at: sentAt,
        message_id_header: mid,
        thread_root: root,
        smtp_response: res.response,
        error: "",
      })
      .eq("id", msg.id);
    // Keep the mailbox tidy: remove the draft and keep a copy in Sent (best effort).
    if (msg.draft_uid)
      await t.deleteDraft(msg.draft_uid).then(
        () => db.from("li_messages").update({ draft_uid: "" }).eq("id", msg.id),
        () => undefined,
      );
    await t.appendSent(raw).catch(() => undefined);
    await db
      .from("li_businesses")
      .update({ outreach_status: "contacted" })
      .eq("id", msg.business_id)
      .in("outreach_status", ["none", "drafted"]);
    if (msg.campaign_lead_id) {
      await db
        .from("li_campaign_leads")
        .update({ status: "sent", ...(msg.kind === "initial" ? { thread_root: mid } : {}) })
        .eq("id", msg.campaign_lead_id);
      if (msg.kind === "initial")
        await scheduleFollowups(db, msg.campaign_lead_id, msg.campaign_id, now());
      else await db.from("li_followups").update({ status: "sent" }).eq("message_id", msg.id);
    }
    await leadEvent(
      db,
      msg.business_id,
      "email_sent",
      `Email sent from ${acct.email} (${msg.kind.replace("_", " ")}) to ${msg.to_email}. Server: ${res.response.slice(0, 80)}`,
      { message_id: msg.id },
    );
    return { status: "sent", reasons: [], messageId: mid };
  } catch (error) {
    const pe = error instanceof ProviderError ? error : null;
    const retryable =
      !pe || pe.kind === "rate_limited" || pe.kind === "unavailable" || pe.kind === "timeout";
    const sending = await getSetting(db, "sending", DEFAULT_SENDING);
    const giveUp = !retryable || msg.attempts + 1 >= sending.max_attempts;
    const message = (error as Error).message.slice(0, 400);
    await db
      .from("li_messages")
      .update({
        status: giveUp ? "failed" : msg.status === "draft" ? "draft" : "approved",
        error: message,
        ...(giveUp
          ? {}
          : {
              scheduled_for: new Date(
                now().getTime() + 2 ** (msg.attempts + 1) * 60_000,
              ).toISOString(),
            }),
      })
      .eq("id", msg.id);
    await leadEvent(db, msg.business_id, "email_failed", `Sending failed: ${message}`, {
      message_id: msg.id,
    });
    // Permanent recipient rejection → treat as a bounce.
    if ((error as { recipientRejected?: boolean }).recipientRejected)
      await suppress(db, msg.to_email, "bounced", "smtp_rejected");
    return { status: giveUp ? "failed" : "retry", reasons: [message] };
  }
}

// --------------------------------------------------------------- follow-ups
export async function scheduleFollowups(
  db: ServiceClient,
  campaignLeadId: string,
  campaignId: string | null,
  sentAt: Date,
) {
  const followups = await getSetting(db, "followups", {
    enabled: true,
    days: [3, 5, 7],
    auto_send: false,
  });
  let days = followups.days;
  let enabled = followups.enabled;
  if (campaignId) {
    const { data: c } = await db
      .from("li_campaigns")
      .select("followups_enabled,followup_days")
      .eq("id", campaignId)
      .maybeSingle();
    if (c) {
      enabled = c.followups_enabled;
      days = c.followup_days;
    }
  }
  if (!enabled) return 0;
  let at = sentAt.getTime();
  const rows = days.slice(0, 3).map((d, i) => {
    at += d * 86_400_000;
    return {
      campaign_lead_id: campaignLeadId,
      step: i + 1,
      due_at: new Date(at).toISOString(),
      status: "scheduled" as const,
    };
  });
  if (!rows.length) return 0;
  await db
    .from("li_followups")
    .upsert(rows, { onConflict: "campaign_lead_id,step", ignoreDuplicates: true });
  return rows.length;
}

export async function stopFollowups(db: ServiceClient, campaignLeadId: string, reason: string) {
  const { data } = await db
    .from("li_followups")
    .update({ status: "cancelled", cancelled_reason: reason })
    .eq("campaign_lead_id", campaignLeadId)
    .in("status", ["scheduled", "drafted"])
    .select("message_id");
  const ids = (data ?? []).map((f) => f.message_id).filter((x): x is string => Boolean(x));
  if (ids.length)
    await db
      .from("li_messages")
      .update({ status: "cancelled", error: reason })
      .in("id", ids)
      .in("status", ["draft", "approved", "scheduled"]);
  return data?.length ?? 0;
}

const STOP_STATUSES = new Set([
  "replied",
  "bounced",
  "unsubscribed",
  "not_interested",
  "stopped",
  "failed",
  "completed",
]);

export async function followupsTick(deps: OutreachDeps, limit = 5) {
  const { db } = deps;
  const now = (deps.now ?? (() => new Date()))();
  // Read the inbox first, so nobody who has already replied gets a follow-up.
  await syncAllInboxes(deps).catch(() => undefined);
  const { data: due } = await db
    .from("li_followups")
    .select("*")
    .eq("status", "scheduled")
    .lte("due_at", now.toISOString())
    .order("due_at")
    .limit(limit);
  let drafted = 0;
  let cancelled = 0;
  for (const f of due ?? []) {
    const { data: cl } = await db
      .from("li_campaign_leads")
      .select("*")
      .eq("id", f.campaign_lead_id)
      .maybeSingle();
    if (!cl) continue;
    const { data: b } = await db
      .from("li_businesses")
      .select("outreach_status")
      .eq("id", cl.business_id)
      .maybeSingle();
    const { data: sup } = await db
      .from("li_suppression")
      .select("reason")
      .eq("email", cl.to_email.toLowerCase())
      .maybeSingle();
    const stop =
      STOP_STATUSES.has(cl.status) && cl.status !== "sent"
        ? cl.status
        : sup
          ? sup.reason
          : b &&
              [
                "replied",
                "interested",
                "meeting",
                "not_interested",
                "unsubscribed",
                "bounced",
                "converted",
              ].includes(b.outreach_status)
            ? b.outreach_status
            : "";
    if (stop) {
      cancelled += await stopFollowups(db, cl.id, `Stopped: ${stop}`);
      continue;
    }
    const { data: original } = await db
      .from("li_messages")
      .select("*")
      .eq("campaign_lead_id", cl.id)
      .eq("status", "sent")
      .order("sent_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!original) continue;
    const { data: campaign } = cl.campaign_id
      ? await db
          .from("li_campaigns")
          .select("followups_auto_send")
          .eq("id", cl.campaign_id)
          .maybeSingle()
      : { data: null };
    const { facts } = await leadContext(db, cl.business_id);
    const order = await getRouting(db, "personalization");
    const gen = await aiFollowup(
      {
        store: runnerStore(db),
        order,
        task: "personalization",
        ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
      },
      facts,
      f.step,
      {
        subject: original.subject,
        sentAt: original.sent_at ?? "",
      },
    );
    const { id } = await identityAndPricing(db);
    const body = assembleFollowup(gen.parts, id, await unsubscribeUrl(cl.to_email));
    const subject = /^re:/i.test(original.subject) ? original.subject : `Re: ${original.subject}`;
    const validation = validateEmail(
      { subject, body, kind: `followup_${f.step}` },
      {
        id,
        band: DEFAULT_PRICING.europe,
        websiteStatus: facts.website_status,
        businessName: facts.business_name,
      },
    );
    const rfc = original.message_id_header;
    const root = original.thread_root || original.message_id_header;
    const { data: msg } = await db
      .from("li_messages")
      .upsert(
        {
          idempotency_key: `followup:${cl.id}:${f.step}`,
          business_id: cl.business_id,
          campaign_id: cl.campaign_id,
          campaign_lead_id: cl.id,
          kind: `followup_${f.step}` as "followup_1" | "followup_2" | "followup_3",
          to_email: cl.to_email,
          subject,
          body,
          status: campaign?.followups_auto_send && validation.ok ? "approved" : "draft",
          thread_root: root,
          mail_account_id: original.mail_account_id,
          ai_provider: gen.model,
          validation: asJson(validation),
          generation_meta: asJson({
            in_reply_to: rfc,
            references: root && root !== rfc ? `${root} ${rfc}` : rfc,
            thread_root: root,
            step: f.step,
          }),
        },
        { onConflict: "idempotency_key" },
      )
      .select("id")
      .single();
    if (msg) {
      await db
        .from("li_followups")
        .update({ status: "drafted", message_id: msg.id })
        .eq("id", f.id);
      try {
        await saveMailDraft(deps, msg.id);
      } catch {
        /* The mailbox draft is optional; the draft stays in the admin. */
      }
      drafted++;
      await leadEvent(db, cl.business_id, "followup_drafted", `Follow-up #${f.step} drafted.`, {
        message_id: msg.id,
      });
    }
  }
  return { drafted, cancelled };
}

export interface InboxSyncResult {
  account: string;
  fetched: number;
  replies: number;
  bounces: number;
}

/**
 * Reads new INBOX messages over IMAP and matches them to outreach:
 * - In-Reply-To/References pointing at one of our Message-IDs, or mail from a contacted address → reply
 * - delivery failure reports naming one of our recipients or Message-IDs → bounce (suppressed)
 * - auto-replies (out of office) are recorded but do not stop follow-ups.
 */
export async function syncInbox(
  deps: OutreachDeps,
  acct: MailAccountRow,
  opts: { sinceDays?: number; limit?: number } = {},
): Promise<InboxSyncResult> {
  const { db } = deps;
  const t = await transportFor(db, acct);
  const { uidvalidity, messages } = await t.fetchInbox(
    acct.inbox_uidvalidity,
    acct.inbox_last_uid,
    opts.sinceDays ?? 30,
    opts.limit ?? 150,
  );
  let replies = 0;
  let bounces = 0;
  let maxUid = acct.inbox_uidvalidity === uidvalidity ? acct.inbox_last_uid : 0;
  for (const m of messages) {
    maxUid = Math.max(maxUid, m.uid);
    const h = m.headers;
    const from = parseAddress(h.get("from") ?? "");
    if (from.address === acct.email) continue;
    const refs = [
      ...messageIds(h.get("in-reply-to") ?? ""),
      ...messageIds(h.get("references") ?? ""),
    ];
    let kind: "reply" | "bounce" | "auto_reply" | "other" = "other";
    let sent: Message | null = null;
    if (isBounce(h)) {
      kind = "bounce";
      try {
        const info = bounceInfo(parseMessage(await t.fetchRaw(m.uid)));
        const ids = [...new Set([...refs, ...info.messageIds])];
        if (ids.length) {
          const { data } = await db
            .from("li_messages")
            .select("*")
            .in("message_id_header", ids)
            .eq("status", "sent")
            .limit(1);
          sent = data?.[0] ?? null;
        }
        if (!sent && info.recipients.length) {
          const { data } = await db
            .from("li_messages")
            .select("*")
            .in("to_email", info.recipients)
            .eq("status", "sent")
            .order("sent_at", { ascending: false })
            .limit(1);
          sent = data?.[0] ?? null;
        }
      } catch {
        /* unreadable report: recorded as an unmatched bounce */
      }
    } else {
      if (refs.length) {
        const { data } = await db
          .from("li_messages")
          .select("*")
          .in("message_id_header", refs)
          .eq("status", "sent")
          .limit(1);
        sent = data?.[0] ?? null;
      }
      if (!sent && from.address) {
        const { data } = await db
          .from("li_messages")
          .select("*")
          .eq("to_email", from.address)
          .eq("status", "sent")
          .order("sent_at", { ascending: false })
          .limit(1);
        sent = data?.[0] ?? null;
      }
      if (sent) kind = isAutoReply(h) ? "auto_reply" : "reply";
    }
    const received = m.internalDate
      ? new Date(m.internalDate.replace(/^(\d+)-(\w+)-(\d+)/, "$2 $1 $3"))
      : null;
    const { data: inserted } = await db
      .from("li_inbox_messages")
      .upsert(
        {
          account_id: acct.id,
          folder: "INBOX",
          uidvalidity,
          uid: m.uid,
          message_id_header: (messageIds(h.get("message-id") ?? "")[0] ?? "").slice(0, 300),
          in_reply_to: (h.get("in-reply-to") ?? "").slice(0, 300),
          from_address: from.address.slice(0, 254),
          from_name: from.name.slice(0, 200),
          subject: decodeWords(h.get("subject") ?? "").slice(0, 300),
          received_at:
            received && !Number.isNaN(received.getTime()) ? received.toISOString() : null,
          kind,
          business_id: sent?.business_id ?? null,
          message_ref: sent?.id ?? null,
          seen: m.flags.some((f) => f.toLowerCase() === "\\seen"),
        },
        { onConflict: "account_id,folder,uidvalidity,uid", ignoreDuplicates: true },
      )
      .select("id");
    if (!inserted?.length || !sent) continue; // already processed, or not related to outreach
    if (kind === "bounce") {
      bounces++;
      await suppress(db, sent.to_email, "bounced", "mailbox_bounce");
      if (sent.campaign_lead_id)
        await db
          .from("li_campaign_leads")
          .update({ status: "bounced", stopped_reason: "Delivery failure report received" })
          .eq("id", sent.campaign_lead_id);
      await leadEvent(
        db,
        sent.business_id,
        "bounce",
        `Delivery failure for ${sent.to_email} received in ${acct.email}. Address suppressed.`,
      );
    } else if (kind === "reply") {
      replies++;
      if (sent.campaign_lead_id) {
        await db
          .from("li_campaign_leads")
          .update({ status: "replied", stopped_reason: `Reply from ${from.address}` })
          .eq("id", sent.campaign_lead_id);
        await stopFollowups(db, sent.campaign_lead_id, "Prospect replied");
      }
      await db
        .from("li_businesses")
        .update({ outreach_status: "replied" })
        .eq("id", sent.business_id)
        .in("outreach_status", ["none", "drafted", "contacted"]);
      await leadEvent(
        db,
        sent.business_id,
        "reply",
        `Reply received from ${from.address}: “${decodeWords(h.get("subject") ?? "").slice(0, 120)}”. Follow-ups stopped.`,
      );
    }
  }
  await db
    .from("li_mail_accounts")
    .update({
      inbox_uidvalidity: uidvalidity,
      inbox_last_uid: maxUid,
      last_synced_at: new Date().toISOString(),
      last_error: "",
    })
    .eq("id", acct.id);
  return { account: acct.email, fetched: messages.length, replies, bounces };
}

export async function syncAllInboxes(deps: OutreachDeps) {
  const { data } = await deps.db.from("li_mail_accounts").select("*").eq("status", "connected");
  const out: InboxSyncResult[] = [];
  for (const acct of data ?? []) {
    try {
      out.push(await syncInbox(deps, acct));
    } catch (error) {
      await deps.db
        .from("li_mail_accounts")
        .update({ last_error: `Inbox check failed: ${(error as Error).message.slice(0, 250)}` })
        .eq("id", acct.id);
    }
  }
  return out;
}

// --------------------------------------------------------------- campaigns
export async function campaignTick(deps: OutreachDeps, campaignId: string) {
  const { db } = deps;
  const now = (deps.now ?? (() => new Date()))();
  const { data: c } = await db.from("li_campaigns").select("*").eq("id", campaignId).maybeSingle();
  if (!c) return { sent: 0, note: "Campaign not found" };
  if (c.status === "scheduled" && c.scheduled_at && Date.parse(c.scheduled_at) <= now.getTime()) {
    await db.from("li_campaigns").update({ status: "active" }).eq("id", c.id);
    c.status = "active";
  }
  if (c.status !== "active") return { sent: 0, note: `Campaign is ${c.status}` };
  if (c.mode !== "send" || !c.approved_at) return { sent: 0, note: "Draft-only campaign" };
  const sending = await getSetting(db, "sending", DEFAULT_SENDING);
  if (!sending.automatic_sending_enabled) return { sent: 0, note: "Automatic sending is off" };
  const conn = await mailAccount(db, c.mail_account_id);
  const day = Math.min(c.daily_limit, sending.daily_limit);
  const hour = Math.min(c.hourly_limit, sending.hourly_limit);
  const interval = Math.max(c.min_interval_seconds, sending.min_interval_seconds);
  const [{ data: d }, { data: h }, { data: last }] = await Promise.all([
    db.rpc("li_sent_since", {
      _account: conn.id,
      _since: new Date(now.getTime() - 86_400_000).toISOString(),
    }),
    db.rpc("li_sent_since", {
      _account: conn.id,
      _since: new Date(now.getTime() - 3_600_000).toISOString(),
    }),
    db
      .from("li_messages")
      .select("sent_at")
      .eq("mail_account_id", conn.id)
      .eq("status", "sent")
      .order("sent_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const limits = { day: Number(d ?? 0), hour: Number(h ?? 0) };
  if (limits.day >= day) return { sent: 0, note: `Daily limit reached (${limits.day}/${day})` };
  if (limits.hour >= hour)
    return { sent: 0, note: `Hourly limit reached (${limits.hour}/${hour})` };
  if (last?.sent_at && now.getTime() - Date.parse(last.sent_at) < interval * 1000)
    return { sent: 0, note: "Waiting for the sending interval" };
  const { data: next } = await db
    .from("li_messages")
    .select("id")
    .eq("campaign_id", c.id)
    .eq("status", "approved")
    .or(`scheduled_for.is.null,scheduled_for.lte.${now.toISOString()}`)
    .order("kind")
    .order("created_at")
    .limit(5);
  const blockedReasons: string[] = [];
  for (const m of next ?? []) {
    const r = await sendMessage(deps, m.id, { manual: false });
    if (r.status === "sent") return { sent: 1, note: "Sent one message" };
    if (r.status === "blocked") {
      blockedReasons.push(...r.reasons);
      await db
        .from("li_messages")
        .update({ status: "draft" })
        .eq("id", m.id)
        .eq("status", "approved");
    }
  }
  // Complete only when nothing is left to review, send or follow up.
  const { count } = await db
    .from("li_messages")
    .select("id", { count: "exact", head: true })
    .eq("campaign_id", c.id)
    .in("status", ["draft", "approved", "scheduled", "sending"]);
  const { count: pendingLeads } = await db
    .from("li_campaign_leads")
    .select("id", { count: "exact", head: true })
    .eq("campaign_id", c.id)
    .in("status", ["pending", "drafted", "approved"]);
  const { data: leadIds } = await db.from("li_campaign_leads").select("id").eq("campaign_id", c.id);
  const ids = (leadIds ?? []).map((l) => l.id);
  const { count: pendingFollowups } = ids.length
    ? await db
        .from("li_followups")
        .select("id", { count: "exact", head: true })
        .in("campaign_lead_id", ids)
        .in("status", ["scheduled", "drafted"])
    : { count: 0 };
  if (!count && !pendingLeads && !pendingFollowups)
    await db.from("li_campaigns").update({ status: "completed" }).eq("id", c.id);
  return {
    sent: 0,
    note: next?.length
      ? `Nothing eligible to send: ${[...new Set(blockedReasons)].join(" ")}`
      : "No approved messages waiting",
  };
}

// --------------------------------------------------------------- suppression
export async function suppress(
  db: ServiceClient,
  email: string,
  reason: "unsubscribed" | "bounced" | "complaint" | "not_interested" | "manual",
  source: string,
) {
  const e = email.trim().toLowerCase();
  if (!e.includes("@")) return;
  await db
    .from("li_suppression")
    .upsert({ email: e, reason, source }, { onConflict: "email", ignoreDuplicates: true });
  await db
    .from("li_messages")
    .update({ status: "cancelled", error: `Recipient ${reason}` })
    .eq("to_email", e)
    .in("status", ["draft", "approved", "scheduled"]);
  const { data: cls } = await db
    .from("li_campaign_leads")
    .select("id,business_id")
    .eq("to_email", e);
  for (const cl of cls ?? []) {
    await db
      .from("li_campaign_leads")
      .update({ status: reason === "bounced" ? "bounced" : "unsubscribed", stopped_reason: reason })
      .eq("id", cl.id);
    await stopFollowups(db, cl.id, `Recipient ${reason}`);
  }
  const outreach =
    reason === "bounced"
      ? "bounced"
      : reason === "not_interested"
        ? "not_interested"
        : "unsubscribed";
  const { data: biz } = await db
    .from("li_businesses")
    .update({ outreach_status: outreach })
    .eq("primary_email", e)
    .select("id");
  for (const b of biz ?? [])
    await leadEvent(
      db,
      b.id,
      "suppressed",
      `${e} added to the suppression list (${reason}, ${source}).`,
    );
}
