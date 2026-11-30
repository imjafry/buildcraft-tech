/**
 * Background job worker. Jobs live in li_jobs and are claimed with leases (FOR UPDATE SKIP
 * LOCKED), so overlapping cron calls never run the same job twice. Each run processes jobs
 * until its time budget is spent; long work is split into small idempotent jobs.
 */
import type { Database } from "@/lib/supabase/database.types";
import { asJson, getSetting, serviceDb, type ServiceClient } from "./db.server";
import {
  enqueue,
  handleLeadAudit,
  handleLeadInspect,
  handleLeadScore,
  handleSearchFetch,
  handleSearchPlan,
  maybeCompleteSearch,
  type JobRow,
  type PipelineDeps,
} from "./pipeline.server";
import {
  campaignTick,
  followupsTick,
  generateInitialEmail,
  generateWhatsAppProposal,
  sendMessage,
  saveMailDraft,
  syncAllInboxes,
  type OutreachDeps,
} from "./outreach.server";

type Tables = Database["public"]["Tables"];

export interface WorkerDeps extends PipelineDeps, OutreachDeps {
  db: ServiceClient;
}

type Handler = (deps: WorkerDeps, job: JobRow) => Promise<unknown>;

const p = (job: JobRow) => (job.payload ?? {}) as Record<string, unknown>;

export const HANDLERS: Record<string, Handler> = {
  "search.plan": handleSearchPlan,
  "search.fetch": handleSearchFetch,
  "lead.inspect": handleLeadInspect,
  "lead.audit": handleLeadAudit,
  "lead.score": handleLeadScore,
  "outreach.generate": async (deps, job) => {
    const msg = await generateInitialEmail(deps, job.business_id!, {
      campaignId: job.campaign_id,
      campaignLeadId: (p(job)["campaign_lead_id"] as string) ?? null,
    });
    if (p(job)["campaign_lead_id"])
      await deps.db
        .from("li_campaign_leads")
        .update({ status: "drafted" })
        .eq("id", p(job)["campaign_lead_id"] as string)
        .eq("status", "pending");
    if (
      p(job)["mail_draft"] &&
      msg.status === "draft" &&
      (msg.validation as { ok?: boolean })?.ok !== false
    ) {
      try {
        await saveMailDraft(deps, msg.id);
      } catch (error) {
        return { message_id: msg.id, mail_draft: `skipped: ${(error as Error).message}` };
      }
    }
    return { message_id: msg.id };
  },
  "whatsapp.generate": async (deps, job) => ({
    proposal: (await generateWhatsAppProposal(deps, job.business_id!)).id,
  }),
  "mail.draft": async (deps, job) => ({
    draft_id: await saveMailDraft(deps, p(job)["message_id"] as string),
  }),
  "message.send": async (deps, job) =>
    sendMessage(deps, p(job)["message_id"] as string, { manual: Boolean(p(job)["manual"]) }),
  "campaign.tick": async (deps, job) => campaignTick(deps, job.campaign_id!),
  "followups.tick": async (deps) => followupsTick(deps),
  "replies.sync": async (deps) => syncAllInboxes(deps),
  "workflow.run": async (deps, job) => runWorkflow(deps, job.workflow_id!),
};

// --------------------------------------------------------------- workflows
export async function runWorkflow(deps: WorkerDeps, workflowId: string) {
  const { db } = deps;
  const { data: wf } = await db.from("li_workflows").select("*").eq("id", workflowId).maybeSingle();
  if (!wf) throw new Error("Workflow not found.");
  const cfg = (wf.config ?? {}) as Record<string, unknown>;
  const list = (k: string) => (Array.isArray(cfg[k]) ? (cfg[k] as string[]) : []);
  let result: Record<string, unknown> = {};
  if (workflowId === "discovery") {
    const defaults = await getSetting(db, "discovery_defaults", {
      public_email_required: true,
      independent_only: true,
    } as Record<string, unknown>);
    const { data: search, error } = await db
      .from("li_searches")
      .insert({
        name: `Automated discovery ${new Date().toISOString().slice(0, 10)}`,
        countries: list("countries"),
        cities: list("cities"),
        industries: list("industries"),
        target_count: Math.min(500, Math.max(1, Number(cfg["max_leads"] ?? 20))),
        filters: asJson({
          independent_only: defaults["independent_only"] !== false,
          public_email_required: defaults["public_email_required"] !== false,
          website_problems: list("website_problems"),
          ...(typeof cfg["min_score"] === "number" ? { min_score: cfg["min_score"] } : {}),
        }),
        workflow_id: "discovery",
      })
      .select("id")
      .single();
    if (error || !search) throw new Error(error?.message ?? "Could not create the search.");
    await enqueue(db, [
      {
        type: "search.plan",
        search_id: search.id,
        workflow_id: "discovery",
        idempotency_key: `plan:${search.id}`,
        priority: 40,
      },
    ]);
    result = { search_id: search.id };
  } else if (workflowId === "outreach_prep") {
    const minScore = Number(cfg["min_score"] ?? 75);
    const max = Math.min(200, Number(cfg["max_leads"] ?? 20));
    const { data: leads } = await db
      .from("li_businesses")
      .select("id,primary_email,whatsapp_status")
      .eq("lead_status", "qualified")
      .eq("email_status", "verified")
      .in("outreach_status", ["none"])
      .gte("score", minScore)
      .order("score", { ascending: false })
      .limit(max);
    const emails = (leads ?? []).map((l) => l.primary_email.toLowerCase());
    const { data: sup } = emails.length
      ? await db.from("li_suppression").select("email").in("email", emails)
      : { data: [] };
    const suppressed = new Set((sup ?? []).map((s) => s.email));
    const eligible = (leads ?? []).filter((l) => !suppressed.has(l.primary_email.toLowerCase()));
    if (!eligible.length)
      return { leads: 0, note: "No new qualified leads above the score threshold." };
    const { data: campaign, error } = await db
      .from("li_campaigns")
      .insert({
        name: `Outreach prep ${new Date().toISOString().slice(0, 16).replace("T", " ")}`,
        mode: "draft_only",
        status: "draft",
        notes: "Created by the outreach preparation workflow. Review and approve before sending.",
      })
      .select("id")
      .single();
    if (error || !campaign) throw new Error(error?.message ?? "Could not create the campaign.");
    const { data: cls } = await db
      .from("li_campaign_leads")
      .insert(
        eligible.map((l) => ({
          campaign_id: campaign.id,
          business_id: l.id,
          to_email: l.primary_email,
        })),
      )
      .select("id,business_id");
    await enqueue(db, [
      ...(cls ?? []).map((cl) => ({
        type: "outreach.generate",
        business_id: cl.business_id,
        campaign_id: campaign.id,
        payload: { campaign_lead_id: cl.id, mail_draft: cfg["create_mail_drafts"] !== false },
        idempotency_key: `gen:${campaign.id}:${cl.business_id}`,
        priority: 90,
      })),
      ...eligible
        .filter((l) => l.whatsapp_status === "verified")
        .map((l) => ({
          type: "whatsapp.generate",
          business_id: l.id,
          idempotency_key: `wa:${l.id}`,
          priority: 95,
        })),
    ]);
    result = { campaign_id: campaign.id, leads: eligible.length };
  } else if (workflowId === "approved_outreach") {
    const { data: campaigns } = await db
      .from("li_campaigns")
      .select("id")
      .in("status", ["active", "scheduled"])
      .eq("mode", "send");
    const bucket = Math.floor(Date.now() / 60_000);
    await enqueue(db, [
      ...(campaigns ?? []).map((c) => ({
        type: "campaign.tick",
        campaign_id: c.id,
        idempotency_key: `ctick:${c.id}:${bucket}`,
        priority: 20,
      })),
      { type: "replies.sync", idempotency_key: `rs:wf:${bucket}`, priority: 25 },
      { type: "followups.tick", idempotency_key: `fu:wf:${bucket}`, priority: 30 },
    ]);
    result = { campaigns: campaigns?.length ?? 0 };
  }
  await db
    .from("li_workflows")
    .update({ last_run_at: new Date().toISOString(), last_status: "ok", last_error: "" })
    .eq("id", workflowId);
  return result;
}

/** Enqueues due recurring work. Idempotency keys make concurrent schedulers harmless. */
export async function schedule(db: ServiceClient, now = new Date()) {
  const minute = Math.floor(now.getTime() / 60_000);
  const jobs: Parameters<typeof enqueue>[1] = [];
  const { data: wfs } = await db
    .from("li_workflows")
    .select("*")
    .eq("enabled", true)
    .eq("paused", false);
  for (const wf of wfs ?? []) {
    if (wf.next_run_at && Date.parse(wf.next_run_at) > now.getTime()) continue;
    jobs.push({
      type: "workflow.run",
      workflow_id: wf.id,
      idempotency_key: `wf:${wf.id}:${minute}`,
      priority: 30,
    });
    await db
      .from("li_workflows")
      .update({ next_run_at: new Date(now.getTime() + wf.interval_minutes * 60_000).toISOString() })
      .eq("id", wf.id);
  }
  const { data: campaigns } = await db
    .from("li_campaigns")
    .select("id")
    .in("status", ["active", "scheduled"])
    .eq("mode", "send");
  for (const c of campaigns ?? [])
    jobs.push({
      type: "campaign.tick",
      campaign_id: c.id,
      idempotency_key: `ctick:${c.id}:${minute}`,
      priority: 20,
    });
  const { count: conns } = await db
    .from("li_mail_accounts")
    .select("id", { count: "exact", head: true })
    .eq("status", "connected");
  if (conns) {
    jobs.push({
      type: "followups.tick",
      idempotency_key: `fu:${Math.floor(minute / 5)}`,
      priority: 30,
    });
    jobs.push({
      type: "replies.sync",
      idempotency_key: `rs:${Math.floor(minute / 10)}`,
      priority: 25,
    });
  }
  return enqueue(db, jobs);
}

async function log(
  db: ServiceClient,
  jobId: string,
  level: "info" | "warn" | "error",
  message: string,
  data: Record<string, unknown> = {},
) {
  await db
    .from("li_job_logs")
    .insert({ job_id: jobId, level, message: message.slice(0, 2000), data: asJson(data) });
}

export interface WorkerReport {
  processed: number;
  succeeded: number;
  failed: number;
  retried: number;
  scheduled: number;
  remaining: number;
  elapsedMs: number;
}

export async function runWorker(
  opts: {
    budgetMs?: number;
    workerId?: string;
    db?: ServiceClient;
    fetchImpl?: typeof fetch;
    maxJobs?: number;
  } = {},
): Promise<WorkerReport> {
  const db = opts.db ?? serviceDb();
  const started = Date.now();
  const budget = opts.budgetMs ?? 25_000;
  const workerId = opts.workerId ?? `w-${crypto.randomUUID().slice(0, 8)}`;
  const report: WorkerReport = {
    processed: 0,
    succeeded: 0,
    failed: 0,
    retried: 0,
    scheduled: 0,
    remaining: 0,
    elapsedMs: 0,
  };
  report.scheduled = await schedule(db);
  const maxJobs = opts.maxJobs ?? 50;
  while (Date.now() - started < budget && report.processed < maxJobs) {
    // li_claim_jobs is service-role only, so it is not part of the generated client types.
    const claim = db.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: JobRow[] | null; error: { message: string } | null }>;
    const { data: jobs, error } = await claim.call(db, "li_claim_jobs", {
      _worker: workerId,
      _limit: 2,
      _lease_seconds: 300,
    });
    if (error) throw new Error(error.message);
    if (!jobs?.length) break;
    for (const job of jobs) {
      report.processed++;
      const deps: WorkerDeps = {
        db,
        ...(opts.fetchImpl ? { fetchImpl: opts.fetchImpl } : {}),
        log: (level, message, data) => log(db, job.id, level, message, data ?? {}),
      };
      const handler = HANDLERS[job.type];
      try {
        if (!handler) throw new Error(`Unknown job type ${job.type}`);
        await log(db, job.id, "info", `Started (attempt ${job.attempts})`);
        const result = await handler(deps, job);
        await db
          .from("li_jobs")
          .update({
            status: "succeeded",
            result: asJson(result ?? {}),
            finished_at: new Date().toISOString(),
            locked_until: null,
            last_error: "",
          })
          .eq("id", job.id)
          .eq("status", "running");
        await log(db, job.id, "info", "Finished", { result: result ?? {} });
        report.succeeded++;
      } catch (error) {
        const message = (error as Error)?.message?.slice(0, 1000) ?? String(error);
        const retry = job.attempts < job.max_attempts;
        await db
          .from("li_jobs")
          .update(
            retry
              ? {
                  status: "queued",
                  run_after: new Date(Date.now() + 2 ** job.attempts * 30_000).toISOString(),
                  locked_until: null,
                  last_error: message,
                }
              : {
                  status: "failed",
                  finished_at: new Date().toISOString(),
                  locked_until: null,
                  last_error: message,
                },
          )
          .eq("id", job.id)
          .eq("status", "running");
        await log(db, job.id, "error", message);
        if (retry) report.retried++;
        else {
          report.failed++;
          if (job.type === "search.plan" && job.search_id)
            await db
              .from("li_searches")
              .update({ status: "failed", error: message, finished_at: new Date().toISOString() })
              .eq("id", job.search_id);
          if (job.type === "workflow.run" && job.workflow_id)
            await db
              .from("li_workflows")
              .update({ last_status: "failed", last_error: message })
              .eq("id", job.workflow_id);
          if (job.business_id && job.type.startsWith("lead."))
            await db
              .from("li_businesses")
              .update({
                lead_status: "rejected",
                rejection_reasons: [`Processing failed: ${message.slice(0, 200)}`],
              })
              .eq("id", job.business_id)
              .eq("lead_status", "verifying");
        }
      }
      if (job.search_id) await maybeCompleteSearch(db, job.search_id);
      if (Date.now() - started >= budget) break;
    }
  }
  const { count } = await db
    .from("li_jobs")
    .select("id", { count: "exact", head: true })
    .eq("status", "queued")
    .lte("run_after", new Date().toISOString());
  report.remaining = count ?? 0;
  report.elapsedMs = Date.now() - started;
  return report;
}

export type JobInsert = Tables["li_jobs"]["Insert"];
