/**
 * Admin server functions for AI Lead Intelligence. Every function re-verifies the bearer token
 * and the admin role (requireAdmin). Secrets are handled only here and in *.server.ts modules;
 * responses never contain key material.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

type Fail = { ok: false; error: string };
type Ok<T> = { ok: true } & T;

async function guard() {
  const { requireAdmin, AuthError } = await import("./server/admin-auth.server");
  try {
    return { admin: await requireAdmin() };
  } catch (error) {
    return { error: error instanceof AuthError ? error.message : "Could not verify your session." };
  }
}

async function svc() {
  const { serviceDb } = await import("./lead-intel/server/db.server");
  return serviceDb();
}

const fail = (error: unknown): Fail => ({
  ok: false,
  error: error instanceof Error ? error.message.slice(0, 600) : String(error).slice(0, 600),
});

function env(name: string) {
  return (typeof process !== "undefined" ? process.env[name] : undefined)?.trim() || "";
}

// --------------------------------------------------------------- status
export const liStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<
    | Ok<{
        encryption: boolean;
        serviceRole: boolean;
        cronSecret: boolean;
        siteUrl: string;
        envMailbox: {
          email: string;
          display_name: string;
          username: string;
          imap_host: string;
          imap_port: number;
          imap_security: string;
          smtp_host: string;
          smtp_port: number;
          smtp_security: string;
          hasPassword: boolean;
        } | null;
      }>
    | Fail
  > => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    const { encryptionConfigured } = await import("./lead-intel/server/crypto.server");
    const { serviceConfigured } = await import("./lead-intel/server/db.server");
    return {
      ok: true,
      encryption: encryptionConfigured(),
      serviceRole: serviceConfigured(),
      cronSecret: Boolean(env("CRON_SECRET") || env("LOVABLE_CRON_SECRET")),
      siteUrl: env("SITE_URL") || "https://buildcraft.tech",
      envMailbox: await (async () => {
        const { envMailboxStatus, ensureEnvMailAccount } =
          await import("./lead-intel/server/mail/mailbox.server");
        if (!serviceConfigured()) {
          const { envMailConfig } = await import("./lead-intel/server/mail/mailbox.server");
          return envMailConfig();
        }
        const db = await svc();
        // Ensure the env mailbox row exists, then report password from env OR encrypted DB secret.
        await ensureEnvMailAccount(db).catch(() => null);
        return envMailboxStatus(db);
      })(),
    };
  },
);

// --------------------------------------------------------------- API keys
const keySchema = z.object({
  id: z.string().uuid().optional(),
  provider_id: z.string().min(2).max(40),
  label: z.string().trim().min(1).max(80),
  secret: z.string().trim().max(4000).optional(),
  settings: z.record(z.union([z.string().max(500), z.number(), z.boolean()])).default({}),
  enabled: z.boolean().default(true),
  is_default: z.boolean().default(false),
  priority: z.number().int().min(0).max(1000).default(100),
});

export const liSaveKey = createServerFn({ method: "POST" })
  .validator(keySchema)
  .handler(async ({ data }): Promise<Ok<{ id: string }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const db = await svc();
      const { encryptSecret, keyHint } = await import("./lead-intel/server/crypto.server");
      const { data: provider } = await db
        .from("li_providers")
        .select("id,supported")
        .eq("id", data.provider_id)
        .maybeSingle();
      if (!provider) return { ok: false, error: "Unknown provider." };
      if (!provider.supported)
        return { ok: false, error: "This provider has no supported API integration." };
      if (!data.id && !data.secret) return { ok: false, error: "Enter the API key." };
      if (data.is_default)
        await db
          .from("li_api_keys")
          .update({ is_default: false })
          .eq("provider_id", data.provider_id)
          .neq("id", data.id ?? "00000000-0000-0000-0000-000000000000");
      const base = {
        provider_id: data.provider_id,
        label: data.label,
        settings: data.settings,
        enabled: data.enabled,
        is_default: data.is_default,
        priority: data.priority,
        ...(data.secret
          ? {
              key_hint: keyHint(data.secret),
              status: "untested",
              last_error: "",
              rate_limited_until: null,
            }
          : {}),
      };
      let id = data.id;
      if (id) {
        const { error } = await db
          .from("li_api_keys")
          .update({ ...base, ...(data.secret ? { rotated_at: new Date().toISOString() } : {}) })
          .eq("id", id);
        if (error)
          throw new Error(
            error.code === "23505"
              ? "A key with this name already exists for the provider."
              : error.message,
          );
      } else {
        const { data: row, error } = await db
          .from("li_api_keys")
          .insert({ ...base, created_by: g.admin.userId })
          .select("id")
          .single();
        if (error || !row)
          throw new Error(
            error?.code === "23505"
              ? "A key with this name already exists for the provider."
              : (error?.message ?? "Could not save."),
          );
        id = row.id;
      }
      if (data.secret) {
        const enc = await encryptSecret(data.secret);
        const { error } = await db
          .from("li_api_key_secrets")
          .upsert({ key_id: id, ciphertext: enc.ciphertext, iv: enc.iv });
        if (error) throw new Error(error.message);
      }
      return { ok: true, id };
    } catch (error) {
      return fail(error);
    }
  });

export const liKeyAction = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().uuid(),
      action: z.enum(["delete", "revoke", "test", "clear_rate_limit"]),
    }),
  )
  .handler(async ({ data }): Promise<Ok<{ message: string }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const db = await svc();
      if (data.action === "delete") {
        await db.from("li_api_keys").delete().eq("id", data.id);
        return { ok: true, message: "Key deleted." };
      }
      if (data.action === "revoke") {
        await db.from("li_api_key_secrets").delete().eq("key_id", data.id);
        await db
          .from("li_api_keys")
          .update({
            status: "revoked",
            enabled: false,
            is_default: false,
            revoked_at: new Date().toISOString(),
          })
          .eq("id", data.id);
        return { ok: true, message: "Key revoked. The stored key material was deleted." };
      }
      if (data.action === "clear_rate_limit") {
        await db
          .from("li_api_keys")
          .update({ rate_limited_until: null, status: "untested" })
          .eq("id", data.id);
        return { ok: true, message: "Cool-down cleared." };
      }
      const { testKey } = await import("./lead-intel/server/admin-ops.server");
      return { ok: true, message: await testKey(db, data.id) };
    } catch (error) {
      return fail(error);
    }
  });

export const liTestProvider = createServerFn({ method: "POST" })
  .validator(z.object({ provider_id: z.string().min(2).max(40) }))
  .handler(async ({ data }): Promise<Ok<{ message: string }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const { testKeyless } = await import("./lead-intel/server/admin-ops.server");
      return { ok: true, message: await testKeyless(await svc(), data.provider_id) };
    } catch (error) {
      return fail(error);
    }
  });

// --------------------------------------------------------------- discovery
const searchSchema = z.object({
  name: z.string().trim().max(120).default(""),
  countries: z
    .array(z.string().regex(/^[A-Z]{2}$/))
    .min(1)
    .max(40),
  cities: z
    .array(z.string().regex(/^[A-Z]{2}:.{1,80}$/))
    .max(100)
    .default([]),
  industries: z.array(z.string().min(2).max(40)).min(1).max(20),
  target_count: z.number().int().min(1).max(500),
  filters: z
    .object({
      website_problems: z.array(z.string().max(40)).max(10).default([]),
      independent_only: z.boolean().default(true),
      public_email_required: z.boolean().default(true),
      min_score: z.number().int().min(0).max(100).optional(),
    })
    .default({}),
  exclusions: z.array(z.string().trim().max(200)).max(500).default([]),
});

export const liStartSearch = createServerFn({ method: "POST" })
  .validator(searchSchema)
  .handler(async ({ data }): Promise<Ok<{ id: string }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const db = await svc();
      const { enqueue } = await import("./lead-intel/server/pipeline.server");
      const { data: row, error } = await db
        .from("li_searches")
        .insert({
          ...data,
          filters: data.filters,
          created_by: g.admin.userId,
          name: data.name || `${data.industries.join(", ")} · ${data.countries.join(", ")}`,
        })
        .select("id")
        .single();
      if (error || !row) throw new Error(error?.message ?? "Could not create the search.");
      await enqueue(db, [
        { type: "search.plan", search_id: row.id, idempotency_key: `plan:${row.id}`, priority: 40 },
      ]);
      return { ok: true, id: row.id };
    } catch (error) {
      return fail(error);
    }
  });

export const liCancelSearch = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data }): Promise<Ok<{ cancelled: number }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const db = await svc();
      await db
        .from("li_searches")
        .update({ status: "cancelled", finished_at: new Date().toISOString() })
        .eq("id", data.id)
        .in("status", ["queued", "running"]);
      const { data: jobs } = await db
        .from("li_jobs")
        .update({ status: "cancelled", finished_at: new Date().toISOString() })
        .eq("search_id", data.id)
        .eq("status", "queued")
        .select("id");
      return { ok: true, cancelled: jobs?.length ?? 0 };
    } catch (error) {
      return fail(error);
    }
  });

// --------------------------------------------------------------- worker
export const liRunWorker = createServerFn({ method: "POST" })
  .validator(z.object({ budgetMs: z.number().int().min(2000).max(55_000).default(20_000) }))
  .handler(async ({ data }) => {
    const g = await guard();
    if ("error" in g) return { ok: false as const, error: g.error ?? "" };
    try {
      const { runWorker } = await import("./lead-intel/server/worker.server");
      const report = await runWorker({
        budgetMs: data.budgetMs,
        workerId: `admin-${g.admin.userId.slice(0, 8)}`,
      });
      return { ok: true as const, report };
    } catch (error) {
      return fail(error);
    }
  });

export const liJobAction = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().uuid(), action: z.enum(["retry", "cancel"]) }))
  .handler(async ({ data }): Promise<Ok<object> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const db = await svc();
      const { data: job } = await db
        .from("li_jobs")
        .select("status,max_attempts,attempts")
        .eq("id", data.id)
        .maybeSingle();
      if (!job) return { ok: false, error: "Job not found." };
      if (data.action === "cancel") {
        if (!["queued", "running"].includes(job.status))
          return { ok: false, error: `The job is ${job.status}.` };
        await db
          .from("li_jobs")
          .update({ status: "cancelled", finished_at: new Date().toISOString() })
          .eq("id", data.id);
      } else {
        if (!["failed", "cancelled"].includes(job.status))
          return { ok: false, error: "Only failed or cancelled jobs can be retried." };
        await db
          .from("li_jobs")
          .update({
            status: "queued",
            run_after: new Date().toISOString(),
            max_attempts: job.attempts + 2,
            last_error: "",
            finished_at: null,
          })
          .eq("id", data.id);
      }
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

export const liWorkflowRun = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.enum(["discovery", "outreach_prep", "approved_outreach"]) }))
  .handler(async ({ data }): Promise<Ok<object> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const { enqueue } = await import("./lead-intel/server/pipeline.server");
      await enqueue(await svc(), [
        {
          type: "workflow.run",
          workflow_id: data.id,
          idempotency_key: `wf:${data.id}:manual:${Date.now()}`,
          priority: 10,
        },
      ]);
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

// --------------------------------------------------------------- leads
export const liReprocessLead = createServerFn({ method: "POST" })
  .validator(
    z.object({
      ids: z.array(z.string().uuid()).min(1).max(200),
      step: z.enum(["inspect", "audit", "score"]),
    }),
  )
  .handler(async ({ data }): Promise<Ok<{ queued: number }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const db = await svc();
      const { enqueue } = await import("./lead-intel/server/pipeline.server");
      const stamp = Date.now();
      const queued = await enqueue(
        db,
        data.ids.map((id) => ({
          type: `lead.${data.step}`,
          business_id: id,
          payload: data.step === "audit" ? { reinspect: true } : {},
          idempotency_key: `manual:${data.step}:${id}:${stamp}`,
          priority: 45,
        })),
      );
      if (data.step === "inspect")
        await db
          .from("li_businesses")
          .update({ lead_status: "verifying" })
          .in("id", data.ids)
          .in("lead_status", ["discovered", "rejected", "verified"]);
      return { ok: true, queued };
    } catch (error) {
      return fail(error);
    }
  });

export const liLeadOutcome = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().uuid(),
      outcome: z.enum([
        "interested",
        "meeting",
        "not_interested",
        "converted",
        "replied",
        "contacted",
        "none",
      ]),
      addToCrm: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }): Promise<Ok<{ crmLeadId: string | null }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const db = await svc();
      const { data: b } = await db
        .from("li_businesses")
        .select("*")
        .eq("id", data.id)
        .maybeSingle();
      if (!b) return { ok: false, error: "Lead not found." };
      await db.from("li_businesses").update({ outreach_status: data.outcome }).eq("id", b.id);
      const { leadEvent } = await import("./lead-intel/server/db.server");
      await leadEvent(
        db,
        b.id,
        "outcome",
        `Marked ${data.outcome.replace("_", " ")}.`,
        {},
        g.admin.userId,
      );
      if (
        ["not_interested", "replied", "interested", "meeting", "converted"].includes(data.outcome)
      ) {
        const { stopFollowups, suppress } = await import("./lead-intel/server/outreach.server");
        const { data: cls } = await db
          .from("li_campaign_leads")
          .select("id")
          .eq("business_id", b.id);
        for (const cl of cls ?? []) {
          await stopFollowups(db, cl.id, `Marked ${data.outcome}`);
          if (data.outcome === "not_interested")
            await db.from("li_campaign_leads").update({ status: "not_interested" }).eq("id", cl.id);
        }
        if (data.outcome === "not_interested" && b.primary_email)
          await suppress(db, b.primary_email, "not_interested", "admin");
      }
      let crmLeadId: string | null = b.crm_lead_id;
      if (data.addToCrm && !crmLeadId) {
        // Uses the admin's own RLS client so the existing CRM audit trail records the actor.
        const { data: lead, error } = await g.admin.supabase
          .from("leads")
          .insert({
            name: b.contact_person || b.name,
            email: b.primary_email || "unknown@invalid",
            company: b.name,
            source: "AI Lead Intelligence",
            stage: data.outcome === "converted" ? "Won" : "Contacted",
            notes: [
              b.opportunity_summary,
              b.website_url && `Website: ${b.website_url}`,
              `${b.city}, ${b.country_code}`,
            ]
              .filter(Boolean)
              .join("\n"),
            tags: ["lead-intelligence", b.industry].filter(Boolean),
          })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        crmLeadId = lead.id;
        await db.from("li_businesses").update({ crm_lead_id: crmLeadId }).eq("id", b.id);
      }
      return { ok: true, crmLeadId };
    } catch (error) {
      return fail(error);
    }
  });

// --------------------------------------------------------------- messages
export const liGenerateEmail = createServerFn({ method: "POST" })
  .validator(
    z.object({
      business_id: z.string().uuid(),
      campaign_id: z.string().uuid().optional(),
      force: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }): Promise<Ok<{ id: string }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const db = await svc();
      const { generateInitialEmail } = await import("./lead-intel/server/outreach.server");
      let campaignLeadId: string | null = null;
      if (data.campaign_id) {
        const { data: cl } = await db
          .from("li_campaign_leads")
          .select("id")
          .eq("campaign_id", data.campaign_id)
          .eq("business_id", data.business_id)
          .maybeSingle();
        campaignLeadId = cl?.id ?? null;
      }
      const msg = await generateInitialEmail({ db }, data.business_id, {
        campaignId: data.campaign_id ?? null,
        campaignLeadId,
        force: data.force,
      });
      return { ok: true, id: msg.id };
    } catch (error) {
      return fail(error);
    }
  });

export const liSaveMessage = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().uuid(),
      subject: z.string().trim().min(1).max(200),
      body: z.string().min(1).max(12_000),
      syncMailbox: z.boolean().default(true),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<
      | Ok<{ validation: { ok: boolean; errors: string[]; warnings: string[] }; mailbox: string }>
      | Fail
    > => {
      const g = await guard();
      if ("error" in g) return { ok: false, error: g.error ?? "" };
      try {
        const db = await svc();
        const { data: msg } = await db
          .from("li_messages")
          .select("*")
          .eq("id", data.id)
          .maybeSingle();
        if (!msg) return { ok: false, error: "Message not found." };
        if (["sent", "sending", "cancelled"].includes(msg.status))
          return { ok: false, error: `The message is ${msg.status} and cannot be edited.` };
        const { data: b } = await db
          .from("li_businesses")
          .select("name,website_status,country_code")
          .eq("id", msg.business_id)
          .single();
        const { validateEmail, DEFAULT_IDENTITY, DEFAULT_PRICING } =
          await import("./lead-intel/compose");
        const { getSetting } = await import("./lead-intel/server/db.server");
        const { isEuropean } = await import("./lead-intel/constants");
        const id = await getSetting(db, "identity", DEFAULT_IDENTITY);
        const pricing = await getSetting(db, "pricing", DEFAULT_PRICING);
        const validation = validateEmail(
          { subject: data.subject, body: data.body, kind: msg.kind },
          {
            id,
            band: isEuropean(b?.country_code ?? "") ? pricing.europe : pricing.other,
            websiteStatus: b?.website_status ?? "unknown",
            businessName: b?.name ?? "",
          },
        );
        await db
          .from("li_messages")
          .update({
            subject: data.subject,
            body: data.body,
            edited_by_admin: true,
            validation: validation as never,
            status: msg.status === "approved" && !validation.ok ? "draft" : msg.status,
          })
          .eq("id", msg.id);
        let mailbox = "";
        if (data.syncMailbox && msg.draft_uid) {
          const { saveMailDraft } = await import("./lead-intel/server/outreach.server");
          try {
            await saveMailDraft({ db }, msg.id);
            mailbox = "Mailbox draft updated.";
          } catch (error) {
            mailbox = `Mailbox draft not updated: ${(error as Error).message}`;
          }
        }
        return { ok: true, validation, mailbox };
      } catch (error) {
        return fail(error);
      }
    },
  );

export const liMessageAction = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().uuid(),
      action: z.enum([
        "approve",
        "unapprove",
        "mail_draft",
        "send_now",
        "send_test",
        "cancel",
        "schedule",
      ]),
      scheduled_for: z.string().datetime().optional(),
    }),
  )
  .handler(async ({ data }): Promise<Ok<{ message: string }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const db = await svc();
      const out = await import("./lead-intel/server/outreach.server");
      const { data: msg } = await db
        .from("li_messages")
        .select("*")
        .eq("id", data.id)
        .maybeSingle();
      if (!msg) return { ok: false, error: "Message not found." };
      switch (data.action) {
        case "approve": {
          if ((msg.validation as { ok?: boolean })?.ok === false)
            return { ok: false, error: "Fix the content check errors before approving." };
          await db
            .from("li_messages")
            .update({ status: "approved" })
            .eq("id", msg.id)
            .in("status", ["draft", "failed"]);
          if (msg.campaign_lead_id)
            await db
              .from("li_campaign_leads")
              .update({ status: "approved" })
              .eq("id", msg.campaign_lead_id)
              .in("status", ["pending", "drafted"]);
          return { ok: true, message: "Approved." };
        }
        case "unapprove":
          await db
            .from("li_messages")
            .update({ status: "draft", scheduled_for: null })
            .eq("id", msg.id)
            .in("status", ["approved", "scheduled"]);
          return { ok: true, message: "Moved back to draft." };
        case "cancel":
          await db
            .from("li_messages")
            .update({ status: "cancelled" })
            .eq("id", msg.id)
            .in("status", ["draft", "approved", "scheduled", "failed"]);
          return { ok: true, message: "Cancelled." };
        case "schedule": {
          if (!data.scheduled_for) return { ok: false, error: "Choose a time." };
          if ((msg.validation as { ok?: boolean })?.ok === false)
            return { ok: false, error: "Fix the content check errors first." };
          await db
            .from("li_messages")
            .update({ status: "approved", scheduled_for: data.scheduled_for })
            .eq("id", msg.id)
            .in("status", ["draft", "approved", "failed"]);
          return {
            ok: true,
            message: `Scheduled for ${new Date(data.scheduled_for).toLocaleString()} (sent by an active, approved campaign within its limits).`,
          };
        }
        case "mail_draft": {
          await out.saveMailDraft({ db }, msg.id);
          return { ok: true, message: "Draft saved to your mailbox's Drafts folder." };
        }
        case "send_test": {
          const r = await out.sendTestEmail({ db }, msg.id);
          return {
            ok: true,
            message: `Test email sent to ${r.to}. Server: ${r.response.slice(0, 80)}`,
          };
        }
        case "send_now": {
          const r = await out.sendMessage({ db }, msg.id, { manual: true });
          if (r.status === "sent")
            return { ok: true, message: `Sent. Message-ID ${r.messageId ?? ""}.` };
          return { ok: false, error: r.reasons.join(" ") || `Not sent (${r.status}).` };
        }
      }
    } catch (error) {
      return fail(error);
    }
  });

export const liGenerateWhatsApp = createServerFn({ method: "POST" })
  .validator(z.object({ business_id: z.string().uuid() }))
  .handler(async ({ data }): Promise<Ok<{ id: string }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const { generateWhatsAppProposal } = await import("./lead-intel/server/outreach.server");
      const p = await generateWhatsAppProposal({ db: await svc() }, data.business_id);
      return { ok: true, id: p.id };
    } catch (error) {
      return fail(error);
    }
  });

export const liSuppress = createServerFn({ method: "POST" })
  .validator(
    z.object({
      email: z.string().trim().toLowerCase().email().max(254),
      reason: z.enum(["unsubscribed", "bounced", "complaint", "not_interested", "manual"]),
    }),
  )
  .handler(async ({ data }): Promise<Ok<object> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const { suppress } = await import("./lead-intel/server/outreach.server");
      await suppress(await svc(), data.email, data.reason, "admin");
      return { ok: true };
    } catch (error) {
      return fail(error);
    }
  });

// --------------------------------------------------------------- campaigns
const campaignSchema = z.object({
  name: z.string().trim().min(1).max(120),
  business_ids: z.array(z.string().uuid()).max(500).default([]),
  auto: z
    .object({
      min_score: z.number().int().min(0).max(100),
      limit: z.number().int().min(1).max(500),
    })
    .optional(),
  daily_limit: z.number().int().min(1).max(2000).default(20),
  hourly_limit: z.number().int().min(1).max(500).default(6),
  min_interval_seconds: z.number().int().min(30).max(86_400).default(180),
  followups_enabled: z.boolean().default(true),
  followup_days: z.array(z.number().int().min(1).max(60)).max(3).default([3, 5, 7]),
  create_mail_drafts: z.boolean().default(true),
  notes: z.string().max(2000).default(""),
});

export const liCreateCampaign = createServerFn({ method: "POST" })
  .validator(campaignSchema)
  .handler(
    async ({ data }): Promise<Ok<{ id: string; added: number; skipped: string[] }> | Fail> => {
      const g = await guard();
      if ("error" in g) return { ok: false, error: g.error ?? "" };
      try {
        const db = await svc();
        const { createCampaign } = await import("./lead-intel/server/admin-ops.server");
        return { ok: true, ...(await createCampaign(db, data, g.admin.userId)) };
      } catch (error) {
        return fail(error);
      }
    },
  );

export const liCampaignAction = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().uuid(),
      action: z.enum([
        "approve_sending",
        "revoke_sending",
        "activate",
        "pause",
        "resume",
        "cancel",
        "schedule",
        "approve_all",
        "generate_missing",
      ]),
      scheduled_at: z.string().datetime().optional(),
    }),
  )
  .handler(async ({ data }): Promise<Ok<{ message: string }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const { campaignAction } = await import("./lead-intel/server/admin-ops.server");
      return { ok: true, message: await campaignAction(await svc(), data, g.admin.userId) };
    } catch (error) {
      return fail(error);
    }
  });

// --------------------------------------------------------------- mailbox (IMAP/SMTP)
const hostRe = /^[a-z0-9.-]+\.[a-z]{2,}$/i;
const mailSchema = z.object({
  id: z.string().uuid().optional(),
  email: z.string().trim().toLowerCase().email().max(254),
  display_name: z.string().trim().max(120).default(""),
  username: z.string().trim().min(1).max(254),
  password: z.string().max(500).optional(),
  imap_host: z.string().trim().toLowerCase().regex(hostRe, "Enter the IMAP server hostname"),
  imap_port: z.union([z.literal(993), z.literal(143)]),
  imap_security: z.enum(["tls", "starttls"]),
  smtp_host: z.string().trim().toLowerCase().regex(hostRe, "Enter the SMTP server hostname"),
  smtp_port: z.union([z.literal(465), z.literal(587), z.literal(2525)]),
  smtp_security: z.enum(["tls", "starttls"]),
  is_default: z.boolean().default(true),
});

/** Creates or updates a mailbox account, stores the password encrypted, then tests the connection. */
export const liMailSave = createServerFn({ method: "POST" })
  .validator(mailSchema)
  .handler(
    async ({ data }): Promise<Ok<{ id: string; message: string; connected: boolean }> | Fail> => {
      const g = await guard();
      if ("error" in g) return { ok: false, error: g.error ?? "" };
      try {
        const db = await svc();
        const { encryptSecret } = await import("./lead-intel/server/crypto.server");
        const { assertSafeMailHost } = await import("./lead-intel/server/mail/socket.server");
        await assertSafeMailHost(data.imap_host, data.imap_port);
        await assertSafeMailHost(data.smtp_host, data.smtp_port);
        const { envMailConfig, ensureEnvMailAccount } =
          await import("./lead-intel/server/mail/mailbox.server");
        const envCfg = envMailConfig();
        // Env-managed mailbox: hosts stay in LEAD_INTEL_MAIL_*; password is stored encrypted in
        // this Supabase project so every server pointing at it (local or hosted) can use it.
        if (envCfg?.email === data.email) {
          if (!data.password)
            return {
              ok: false,
              error: "Enter the mailbox password. It is stored encrypted in this project.",
            };
          const acct = await ensureEnvMailAccount(db);
          if (!acct) return { ok: false, error: "Could not create the env mailbox row." };
          const e = await encryptSecret(data.password);
          const { error } = await db
            .from("li_mail_secrets")
            .upsert({ account_id: acct.id, ciphertext: e.ciphertext, iv: e.iv });
          if (error) throw new Error(error.message);
          const { testMailAccount } = await import("./lead-intel/server/admin-ops.server");
          const t = await testMailAccount(db, acct.id);
          return { ok: true, id: acct.id, message: t.message, connected: t.ok };
        }
        if (!data.id && !data.password) return { ok: false, error: "Enter the mailbox password." };
        const { password, id, ...fields } = data;
        if (fields.is_default)
          await db
            .from("li_mail_accounts")
            .update({ is_default: false })
            .neq("id", id ?? "00000000-0000-0000-0000-000000000000");
        const row = {
          ...fields,
          status: "untested",
          last_error: "",
          sent_folder: "",
          drafts_folder: "",
        };
        let accountId = id;
        if (accountId) {
          const { error } = await db.from("li_mail_accounts").update(row).eq("id", accountId);
          if (error)
            throw new Error(
              error.code === "23505" ? "This email address is already connected." : error.message,
            );
        } else {
          const { data: created, error } = await db
            .from("li_mail_accounts")
            .insert({ ...row, created_by: g.admin.userId })
            .select("id")
            .single();
          if (error || !created)
            throw new Error(
              error?.code === "23505"
                ? "This email address is already connected."
                : (error?.message ?? "Could not save."),
            );
          accountId = created.id;
        }
        if (password) {
          const e = await encryptSecret(password);
          const { error } = await db
            .from("li_mail_secrets")
            .upsert({ account_id: accountId, ciphertext: e.ciphertext, iv: e.iv });
          if (error) throw new Error(error.message);
        }
        const { testMailAccount } = await import("./lead-intel/server/admin-ops.server");
        const t = await testMailAccount(db, accountId!);
        return { ok: true, id: accountId!, message: t.message, connected: t.ok };
      } catch (error) {
        return fail(error);
      }
    },
  );

export const liMailAction = createServerFn({ method: "POST" })
  .validator(
    z.object({
      id: z.string().uuid(),
      action: z.enum(["test", "sync", "make_default", "disable", "enable", "delete"]),
    }),
  )
  .handler(async ({ data }): Promise<Ok<{ message: string }> | Fail> => {
    const g = await guard();
    if ("error" in g) return { ok: false, error: g.error ?? "" };
    try {
      const db = await svc();
      const ops = await import("./lead-intel/server/admin-ops.server");
      switch (data.action) {
        case "test": {
          const t = await ops.testMailAccount(db, data.id);
          return t.ok ? { ok: true, message: t.message } : { ok: false, error: t.message };
        }
        case "sync": {
          const { syncInbox } = await import("./lead-intel/server/outreach.server");
          const { mailAccount } = await import("./lead-intel/server/mail/mailbox.server");
          const r = await syncInbox({ db }, await mailAccount(db, data.id));
          return {
            ok: true,
            message: `Checked ${r.account}: ${r.fetched} new message(s), ${r.replies} repl${r.replies === 1 ? "y" : "ies"} from leads, ${r.bounces} bounce(s).`,
          };
        }
        case "make_default":
          await db.from("li_mail_accounts").update({ is_default: false }).neq("id", data.id);
          await db.from("li_mail_accounts").update({ is_default: true }).eq("id", data.id);
          return { ok: true, message: "This mailbox is now used for sending." };
        case "disable":
          await db
            .from("li_mail_accounts")
            .update({ status: "disabled", is_default: false })
            .eq("id", data.id);
          return { ok: true, message: "Mailbox disabled. Nothing is sent or read from it." };
        case "enable":
          await db.from("li_mail_accounts").update({ status: "untested" }).eq("id", data.id);
          return { ok: true, message: "Enabled. Test the connection to start using it." };
        case "delete":
          await db.from("li_mail_accounts").delete().eq("id", data.id);
          return {
            ok: true,
            message:
              "Mailbox removed and its stored password deleted. Emails in the mailbox itself are untouched.",
          };
      }
    } catch (error) {
      return fail(error);
    }
  });

/** Reads one inbox message (text only) for the admin inbox view. */
export const liMailRead = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().uuid() }))
  .handler(
    async ({
      data,
    }): Promise<
      Ok<{ from: string; to: string; subject: string; date: string; text: string }> | Fail
    > => {
      const g = await guard();
      if ("error" in g) return { ok: false, error: g.error ?? "" };
      try {
        const db = await svc();
        const { data: row } = await db
          .from("li_inbox_messages")
          .select("*")
          .eq("id", data.id)
          .maybeSingle();
        if (!row) return { ok: false, error: "Message not found." };
        const { mailAccount, transportFor } =
          await import("./lead-intel/server/mail/mailbox.server");
        const { parseMessage, htmlToText, decodeWords } =
          await import("./lead-intel/server/mail/mime");
        const acct = await mailAccount(db, row.account_id, false);
        if (acct.inbox_uidvalidity !== row.uidvalidity)
          return {
            ok: false,
            error:
              "The mailbox was re-indexed; this message can no longer be opened here. Open it in Amelu.",
          };
        const raw = await (await transportFor(db, acct)).fetchRaw(row.uid);
        const p = parseMessage(raw);
        if (!row.seen) await db.from("li_inbox_messages").update({ seen: true }).eq("id", row.id);
        const text = (p.text || htmlToText(p.html) || "(No text content)").slice(0, 50_000);
        return {
          ok: true,
          from: decodeWords(p.headers.get("from") ?? ""),
          to: decodeWords(p.headers.get("to") ?? ""),
          subject: decodeWords(p.headers.get("subject") ?? ""),
          date: p.headers.get("date") ?? "",
          text,
        };
      } catch (error) {
        return fail(error);
      }
    },
  );

// --------------------------------------------------------------- export
export const liExport = createServerFn({ method: "POST" })
  .validator(
    z.object({
      kind: z.enum(["qualified", "whatsapp"]),
      format: z.enum(["csv", "xlsx"]),
      ids: z.array(z.string().uuid()).max(5000).optional(),
    }),
  )
  .handler(
    async ({
      data,
    }): Promise<Ok<{ filename: string; mime: string; base64: string; rows: number }> | Fail> => {
      const g = await guard();
      if ("error" in g) return { ok: false, error: g.error ?? "" };
      try {
        const { buildExport } = await import("./lead-intel/server/admin-ops.server");
        return { ok: true, ...(await buildExport(g.admin.supabase, data)) };
      } catch (error) {
        return fail(error);
      }
    },
  );
