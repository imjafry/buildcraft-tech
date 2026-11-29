/** Admin operations behind the server functions (kept here so they stay server-only). */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { countryByCode, industryById } from "../constants";
import {
  EXPORT_A_HEADERS,
  EXPORT_B_HEADERS,
  exportARows,
  exportBRows,
  toCsv,
  toXlsx,
  type ExportLead,
} from "../export";
import { runnerStore, type ServiceClient } from "./db.server";
import { discoveryTest, DISCOVERY_PROVIDERS } from "./providers/discovery.server";
import { LLM_PROVIDERS, llmTest } from "./providers/llm.server";
import { runPagespeed } from "./providers/pagespeed.server";
import { zenrowsTest } from "./providers/zenrows.server";
import { ProviderError, redact } from "./providers/http.server";
import { enqueue } from "./pipeline.server";
import { stopFollowups } from "./outreach.server";

async function runTest(
  providerId: string,
  secret: string | null,
  settings: Record<string, unknown>,
) {
  if (LLM_PROVIDERS.has(providerId)) {
    if (!secret) throw new ProviderError("auth", "An API key is required.");
    return llmTest(providerId, secret, settings);
  }
  if (DISCOVERY_PROVIDERS.has(providerId)) return discoveryTest(providerId, secret, settings);
  if (providerId === "pagespeed") {
    const r = await runPagespeed("https://example.com/", secret, settings);
    return `Connected. Measured example.com: performance ${r.scores["performance"] ?? "n/a"}/100.`;
  }
  if (providerId === "zenrows") {
    if (!secret) throw new ProviderError("auth", "An API key is required.");
    return zenrowsTest(secret, settings);
  }
  throw new ProviderError("unsupported", "This provider has no supported API to test.");
}

export async function testKey(db: ServiceClient, keyId: string) {
  const store = runnerStore(db);
  const { data: key } = await db.from("li_api_keys").select("*").eq("id", keyId).maybeSingle();
  if (!key) throw new Error("Key not found.");
  const { data: provider } = await db
    .from("li_providers")
    .select("settings")
    .eq("id", key.provider_id)
    .maybeSingle();
  const secret = await store.secret(keyId);
  if (!secret) throw new Error("No key material is stored for this key. Enter the key again.");
  const settings = {
    ...((provider?.settings ?? {}) as Record<string, unknown>),
    ...((key.settings ?? {}) as Record<string, unknown>),
  };
  const started = Date.now();
  try {
    const message = await runTest(key.provider_id, secret, settings);
    await db
      .from("li_api_keys")
      .update({
        status: "ok",
        last_tested_at: new Date().toISOString(),
        last_error: "",
        rate_limited_until: null,
      })
      .eq("id", keyId);
    await db
      .from("li_providers")
      .update({
        health_status: "healthy",
        health_checked_at: new Date().toISOString(),
        last_error: "",
      })
      .eq("id", key.provider_id);
    await store.recordUsage({
      provider_id: key.provider_id,
      key_id: keyId,
      task: "connection_test",
      outcome: "success",
      http_status: 200,
      latency_ms: Date.now() - started,
      units: 0,
      estimated_cost: 0,
      error: "",
    });
    return message;
  } catch (error) {
    const pe = error instanceof ProviderError ? error : null;
    const msg = redact((error as Error).message, [secret]);
    await db
      .from("li_api_keys")
      .update({
        status: pe?.kind === "rate_limited" ? "rate_limited" : "error",
        last_tested_at: new Date().toISOString(),
        last_error: msg,
        ...(pe?.kind === "rate_limited"
          ? { rate_limited_until: new Date(Date.now() + (pe.retryAfterMs ?? 60_000)).toISOString() }
          : {}),
      })
      .eq("id", keyId);
    await store.recordUsage({
      provider_id: key.provider_id,
      key_id: keyId,
      task: "connection_test",
      outcome: pe?.kind === "rate_limited" ? "rate_limited" : "error",
      http_status: pe?.status ?? null,
      latency_ms: Date.now() - started,
      units: 0,
      estimated_cost: 0,
      error: msg,
    });
    throw new Error(msg);
  }
}

export async function testKeyless(db: ServiceClient, providerId: string) {
  if (!["openstreetmap", "pagespeed"].includes(providerId))
    throw new Error("This provider needs an API key; add one and test it.");
  const { data: provider } = await db
    .from("li_providers")
    .select("settings")
    .eq("id", providerId)
    .maybeSingle();
  try {
    const message = await runTest(
      providerId,
      null,
      (provider?.settings ?? {}) as Record<string, unknown>,
    );
    await db
      .from("li_providers")
      .update({
        health_status: "healthy",
        health_checked_at: new Date().toISOString(),
        last_error: "",
      })
      .eq("id", providerId);
    return message;
  } catch (error) {
    await db
      .from("li_providers")
      .update({
        health_status: "down",
        health_checked_at: new Date().toISOString(),
        last_error: (error as Error).message.slice(0, 300),
      })
      .eq("id", providerId);
    throw error;
  }
}

// --------------------------------------------------------------- campaigns
export async function createCampaign(
  db: ServiceClient,
  data: {
    name: string;
    business_ids: string[];
    auto?: { min_score: number; limit: number } | undefined;
    daily_limit: number;
    hourly_limit: number;
    min_interval_seconds: number;
    followups_enabled: boolean;
    followup_days: number[];
    create_mail_drafts: boolean;
    notes: string;
  },
  userId: string | null,
) {
  let ids = data.business_ids;
  if (!ids.length && data.auto) {
    const { data: rows } = await db
      .from("li_businesses")
      .select("id")
      .eq("lead_status", "qualified")
      .eq("email_status", "verified")
      .eq("outreach_status", "none")
      .gte("score", data.auto.min_score)
      .order("score", { ascending: false })
      .limit(data.auto.limit);
    ids = (rows ?? []).map((r) => r.id);
  }
  if (!ids.length)
    throw new Error(
      "No leads selected. Choose leads, or lower the minimum score for automatic selection.",
    );
  const { data: leads } = await db
    .from("li_businesses")
    .select("id,name,primary_email,email_status,outreach_status")
    .in("id", ids);
  const emails = (leads ?? []).map((l) => l.primary_email.toLowerCase()).filter(Boolean);
  const { data: sup } = emails.length
    ? await db.from("li_suppression").select("email").in("email", emails)
    : { data: [] };
  const suppressed = new Set((sup ?? []).map((s) => s.email));
  const skipped: string[] = [];
  const eligible = (leads ?? []).filter((l) => {
    if (l.email_status !== "verified" || !l.primary_email)
      return (skipped.push(`${l.name}: no verified email`), false);
    if (suppressed.has(l.primary_email.toLowerCase()))
      return (skipped.push(`${l.name}: suppressed`), false);
    if (["unsubscribed", "bounced", "not_interested", "converted"].includes(l.outreach_status))
      return (skipped.push(`${l.name}: ${l.outreach_status}`), false);
    return true;
  });
  if (!eligible.length)
    throw new Error(
      `None of the selected leads can be contacted. ${skipped.slice(0, 5).join("; ")}`,
    );
  const { data: c, error } = await db
    .from("li_campaigns")
    .insert({
      name: data.name,
      daily_limit: data.daily_limit,
      hourly_limit: data.hourly_limit,
      min_interval_seconds: data.min_interval_seconds,
      followups_enabled: data.followups_enabled,
      followup_days: data.followup_days,
      notes: data.notes,
      selection: {
        business_ids: eligible.map((l) => l.id),
        auto: data.auto ?? null,
        create_mail_drafts: data.create_mail_drafts,
      },
      created_by: userId,
    })
    .select("id")
    .single();
  if (error || !c) throw new Error(error?.message ?? "Could not create the campaign.");
  const { data: cls, error: e2 } = await db
    .from("li_campaign_leads")
    .upsert(
      eligible.map((l) => ({ campaign_id: c.id, business_id: l.id, to_email: l.primary_email })),
      { onConflict: "campaign_id,business_id", ignoreDuplicates: true },
    )
    .select("id,business_id");
  if (e2) throw new Error(e2.message);
  await enqueue(
    db,
    (cls ?? []).map((cl) => ({
      type: "outreach.generate",
      business_id: cl.business_id,
      campaign_id: c.id,
      payload: { campaign_lead_id: cl.id, mail_draft: data.create_mail_drafts },
      idempotency_key: `gen:${c.id}:${cl.business_id}`,
      priority: 85,
    })),
  );
  return { id: c.id, added: cls?.length ?? 0, skipped };
}

export async function campaignAction(
  db: ServiceClient,
  data: { id: string; action: string; scheduled_at?: string | undefined },
  userId: string | null,
): Promise<string> {
  const { data: c } = await db.from("li_campaigns").select("*").eq("id", data.id).maybeSingle();
  if (!c) throw new Error("Campaign not found.");
  switch (data.action) {
    case "approve_sending":
      await db
        .from("li_campaigns")
        .update({ mode: "send", approved_at: new Date().toISOString(), approved_by: userId })
        .eq("id", c.id);
      return "Campaign approved for sending. Messages still need to be approved individually (or with “Approve all valid”), and automatic sending must be on in Settings.";
    case "revoke_sending":
      await db
        .from("li_campaigns")
        .update({ mode: "draft_only", approved_at: null, approved_by: null })
        .eq("id", c.id);
      return "Back to draft-only mode.";
    case "activate":
    case "resume":
      if (["cancelled", "completed"].includes(c.status))
        throw new Error(`The campaign is ${c.status}.`);
      await db.from("li_campaigns").update({ status: "active" }).eq("id", c.id);
      return c.mode === "send"
        ? "Campaign active. Approved messages will be sent within the limits."
        : "Campaign active in draft-only mode: drafts and follow-up drafts are prepared, nothing is sent.";
    case "pause":
      await db
        .from("li_campaigns")
        .update({ status: "paused" })
        .eq("id", c.id)
        .in("status", ["active", "scheduled"]);
      return "Campaign paused. Nothing will be sent until you resume.";
    case "schedule":
      if (!data.scheduled_at) throw new Error("Choose a start time.");
      await db
        .from("li_campaigns")
        .update({ status: "scheduled", scheduled_at: data.scheduled_at })
        .eq("id", c.id);
      return `Campaign scheduled to start ${new Date(data.scheduled_at).toLocaleString()}.`;
    case "cancel": {
      await db.from("li_campaigns").update({ status: "cancelled" }).eq("id", c.id);
      const { data: msgs } = await db
        .from("li_messages")
        .update({ status: "cancelled", error: "Campaign cancelled" })
        .eq("campaign_id", c.id)
        .in("status", ["draft", "approved", "scheduled"])
        .select("id");
      await db
        .from("li_jobs")
        .update({ status: "cancelled" })
        .eq("campaign_id", c.id)
        .eq("status", "queued");
      const { data: cls } = await db.from("li_campaign_leads").select("id").eq("campaign_id", c.id);
      for (const cl of cls ?? []) await stopFollowups(db, cl.id, "Campaign cancelled");
      await db
        .from("li_campaign_leads")
        .update({ status: "stopped", stopped_reason: "Campaign cancelled" })
        .eq("campaign_id", c.id)
        .in("status", ["pending", "drafted", "approved"]);
      return `Campaign cancelled. ${msgs?.length ?? 0} pending message(s) cancelled. Messages already sent are unaffected.`;
    }
    case "approve_all": {
      const { data: drafts } = await db
        .from("li_messages")
        .select("id,validation,campaign_lead_id")
        .eq("campaign_id", c.id)
        .eq("status", "draft");
      const valid = (drafts ?? []).filter((m) => (m.validation as { ok?: boolean })?.ok !== false);
      if (valid.length) {
        await db
          .from("li_messages")
          .update({ status: "approved" })
          .in(
            "id",
            valid.map((m) => m.id),
          );
        const clIds = valid.map((m) => m.campaign_lead_id).filter((x): x is string => Boolean(x));
        if (clIds.length)
          await db
            .from("li_campaign_leads")
            .update({ status: "approved" })
            .in("id", clIds)
            .in("status", ["pending", "drafted"]);
      }
      return `${valid.length} message(s) approved. ${(drafts?.length ?? 0) - valid.length} need fixes first.`;
    }
    case "generate_missing": {
      const { data: cls } = await db
        .from("li_campaign_leads")
        .select("id,business_id")
        .eq("campaign_id", c.id)
        .eq("status", "pending");
      const n = await enqueue(
        db,
        (cls ?? []).map((cl) => ({
          type: "outreach.generate",
          business_id: cl.business_id,
          campaign_id: c.id,
          payload: { campaign_lead_id: cl.id, mail_draft: true },
          idempotency_key: `gen:${c.id}:${cl.business_id}:${Date.now()}`,
          priority: 85,
        })),
      );
      return `${n} draft(s) queued for generation.`;
    }
  }
  throw new Error("Unknown action.");
}

// --------------------------------------------------------------- export
export async function buildExport(
  supabase: SupabaseClient<Database>,
  opts: { kind: "qualified" | "whatsapp"; format: "csv" | "xlsx"; ids?: string[] | undefined },
) {
  let q = supabase
    .from("li_businesses")
    .select("*")
    .order("score", { ascending: false })
    .limit(5000);
  if (opts.ids?.length) q = q.in("id", opts.ids);
  else if (opts.kind === "qualified") q = q.eq("lead_status", "qualified");
  else q = q.eq("whatsapp_status", "verified");
  const { data: biz, error } = await q;
  if (error) throw new Error(error.message);
  const ids = (biz ?? []).map((b) => b.id);
  const chunk = <T>(arr: T[], n: number) =>
    Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
  const audits: Database["public"]["Tables"]["li_website_audits"]["Row"][] = [];
  const evidence: Database["public"]["Tables"]["li_evidence"]["Row"][] = [];
  const proposals: Database["public"]["Tables"]["li_whatsapp_proposals"]["Row"][] = [];
  for (const part of chunk(ids, 200)) {
    const [a, e, w] = await Promise.all([
      supabase
        .from("li_website_audits")
        .select("*")
        .in("business_id", part)
        .order("created_at", { ascending: false }),
      supabase
        .from("li_evidence")
        .select("*")
        .in("business_id", part)
        .in("claim", ["existence", "whatsapp"])
        .eq("verification_status", "verified"),
      supabase.from("li_whatsapp_proposals").select("*").in("business_id", part),
    ]);
    audits.push(...(a.data ?? []));
    evidence.push(...(e.data ?? []));
    proposals.push(...(w.data ?? []));
  }
  const leads: ExportLead[] = (biz ?? []).map((b) => {
    const audit = audits.find((a) => a.business_id === b.id);
    const exist = evidence
      .filter((e) => e.business_id === b.id && e.claim === "existence")
      .sort((x, y) => Number(y.confidence) - Number(x.confidence))[0];
    const wa = evidence
      .filter((e) => e.business_id === b.id && e.claim === "whatsapp")
      .sort((x, y) => Number(y.confidence) - Number(x.confidence))[0];
    return {
      name: b.name,
      contact_person: b.contact_person,
      industry: industryById(b.industry)?.label ?? b.industry,
      city: b.city,
      country: countryByCode(b.country_code)?.name ?? b.country_code,
      website_url: b.website_url,
      website_status: b.website_status,
      issues: (
        (audit?.issues ?? []) as { title: string; evidence: string; evidence_url: string }[]
      ).filter((i) => i && i.title),
      source_url: exist?.source_url ?? b.website_url,
      email: b.email_status === "verified" ? b.primary_email : "",
      phone: b.phone,
      whatsapp: b.whatsapp_number,
      whatsapp_verified: b.whatsapp_status === "verified" && Boolean(wa),
      whatsapp_evidence: wa ? `${wa.source_url} — ${wa.summary}` : "",
      address: b.address,
      opportunity_summary: b.opportunity_summary,
      outreach_angle: b.outreach_angle,
      score: b.score,
      lead_status: b.lead_status,
      email_status: b.email_status,
      whatsapp_proposal: proposals.find((p) => p.business_id === b.id)?.message ?? "",
    };
  });
  const headers = opts.kind === "qualified" ? EXPORT_A_HEADERS : EXPORT_B_HEADERS;
  const rows = opts.kind === "qualified" ? exportARows(leads) : exportBRows(leads);
  const stamp = new Date().toISOString().slice(0, 10);
  const base =
    opts.kind === "qualified"
      ? `buildcraft-qualified-leads-${stamp}`
      : `buildcraft-whatsapp-leads-${stamp}`;
  if (opts.format === "csv") {
    const csv = toCsv(headers, rows);
    const bytes = new TextEncoder().encode(csv);
    return {
      filename: `${base}.csv`,
      mime: "text/csv;charset=utf-8",
      base64: toB64(bytes),
      rows: rows.length,
    };
  }
  const bytes = toXlsx(
    opts.kind === "qualified" ? "Qualified leads" : "WhatsApp leads",
    headers,
    rows,
  );
  return {
    filename: `${base}.xlsx`,
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    base64: toB64(bytes),
    rows: rows.length,
  };
}

function toB64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// --------------------------------------------------------------- mailbox
/** Logs in over IMAP and SMTP, discovers the Sent/Drafts folders and records the result. */
export async function testMailAccount(
  db: ServiceClient,
  accountId: string,
): Promise<{ ok: boolean; message: string }> {
  const { mailAccount, transportFor } = await import("./mail/mailbox.server");
  const acct = await mailAccount(db, accountId, false);
  try {
    const t = await transportFor(db, { ...acct, sent_folder: "", drafts_folder: "" });
    const r = await t.test();
    await db
      .from("li_mail_accounts")
      .update({
        status: "connected",
        sent_folder: r.sentFolder,
        drafts_folder: r.draftsFolder,
        last_checked_at: new Date().toISOString(),
        last_error: "",
      })
      .eq("id", acct.id);
    return { ok: true, message: r.message };
  } catch (error) {
    const message = (error as Error).message.slice(0, 400);
    await db
      .from("li_mail_accounts")
      .update({ status: "error", last_checked_at: new Date().toISOString(), last_error: message })
      .eq("id", acct.id);
    return { ok: false, message };
  }
}
