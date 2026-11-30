import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Play, RotateCcw, X } from "lucide-react";
import { liJobAction, liWorkflowRun } from "@/lib/lead-intel.functions";
import { COUNTRIES, INDUSTRIES } from "@/lib/lead-intel/constants";
import type { Database } from "@/lib/supabase/database.types";
import { db, friendlyError } from "../session";
import {
  Badge,
  EmptyState,
  ErrorNote,
  PageHeader,
  Pagination,
  Sheet,
  SkeletonRows,
  fmtDate,
} from "../ui";
import { ChipSelect, RunWorkerButton, Switch, useLiStatus } from "./shared";

type Workflow = Database["public"]["Tables"]["li_workflows"]["Row"];

function WorkflowCard({ wf, onChange }: { wf: Workflow; onChange: () => void }) {
  const cfg = (wf.config ?? {}) as Record<string, unknown>;
  const [draft, setDraft] = useState({ interval: wf.interval_minutes, cfg });
  useEffect(
    () =>
      setDraft({
        interval: wf.interval_minutes,
        cfg: (wf.config ?? {}) as Record<string, unknown>,
      }),
    [wf],
  );
  const update = async (patch: Database["public"]["Tables"]["li_workflows"]["Update"]) => {
    const { error } = await db().from("li_workflows").update(patch).eq("id", wf.id);
    if (error) return void toast.error(friendlyError(error));
    onChange();
  };
  const list = (k: string) => (Array.isArray(draft.cfg[k]) ? (draft.cfg[k] as string[]) : []);
  const setCfg = (k: string, v: unknown) => setDraft({ ...draft, cfg: { ...draft.cfg, [k]: v } });
  const dirty =
    draft.interval !== wf.interval_minutes ||
    JSON.stringify(draft.cfg) !== JSON.stringify(wf.config);
  return (
    <section className="ad-card">
      <div className="ad-card-head">
        <div>
          <h2>{wf.name}</h2>
          <p className="ad-small ad-muted">{wf.description}</p>
        </div>
        <Badge tone={wf.enabled && !wf.paused ? "lime" : wf.paused ? "warn" : "muted"}>
          {wf.enabled ? (wf.paused ? "paused" : "enabled") : "disabled"}
        </Badge>
      </div>
      <div className="ad-row li-mb">
        <Switch
          checked={wf.enabled}
          onChange={(v) =>
            void update({ enabled: v, ...(v ? { next_run_at: new Date().toISOString() } : {}) })
          }
          label="Enabled"
        />
        <Switch
          checked={wf.paused}
          onChange={(v) => void update({ paused: v })}
          label="Paused"
          disabled={!wf.enabled}
        />
        <span className="ad-spacer" />
        <button
          type="button"
          className="ad-btn ad-btn-sm"
          onClick={async () => {
            const r = await liWorkflowRun({ data: { id: wf.id as "discovery" } });
            if (!r.ok) return void toast.error(r.error);
            toast.success("Queued. It runs on the next worker pass.");
            onChange();
          }}
        >
          <Play aria-hidden="true" /> Run now
        </button>
      </div>
      <div className="ad-field">
        <label htmlFor={`int-${wf.id}`}>Run every (minutes)</label>
        <input
          id={`int-${wf.id}`}
          type="number"
          min={5}
          max={43200}
          value={draft.interval}
          onChange={(e) => setDraft({ ...draft, interval: Number(e.target.value) })}
        />
      </div>
      {wf.id === "discovery" && (
        <>
          <div className="ad-field">
            <span className="ad-label">Countries</span>
            <ChipSelect
              label="Countries"
              options={COUNTRIES.filter((c) => c.europe).map((c) => ({
                value: c.code,
                label: c.code,
              }))}
              value={list("countries")}
              onChange={(v) => setCfg("countries", v)}
            />
          </div>
          <div className="ad-field">
            <span className="ad-label">Industries</span>
            <ChipSelect
              label="Industries"
              options={INDUSTRIES.map((i) => ({ value: i.id, label: i.label }))}
              value={list("industries")}
              onChange={(v) => setCfg("industries", v)}
            />
          </div>
          <div className="ad-field">
            <label htmlFor="wf-cities">
              Cities (CC:City, comma-separated; empty = main cities)
            </label>
            <input
              id="wf-cities"
              value={list("cities").join(", ")}
              onChange={(e) =>
                setCfg(
                  "cities",
                  e.target.value
                    .split(",")
                    .map((c) => c.trim())
                    .filter((c) => /^[A-Z]{2}:.+/.test(c)),
                )
              }
              placeholder="PT:Lisbon, ES:Valencia"
            />
          </div>
        </>
      )}
      {wf.id !== "approved_outreach" && (
        <div className="ad-form-grid">
          <div className="ad-field">
            <label htmlFor={`max-${wf.id}`}>Maximum leads per run</label>
            <input
              id={`max-${wf.id}`}
              type="number"
              min={1}
              max={500}
              value={Number(draft.cfg["max_leads"] ?? 20)}
              onChange={(e) => setCfg("max_leads", Number(e.target.value))}
            />
          </div>
          {wf.id === "outreach_prep" && (
            <div className="ad-field">
              <label htmlFor="wf-min">Minimum score</label>
              <input
                id="wf-min"
                type="number"
                min={0}
                max={100}
                value={Number(draft.cfg["min_score"] ?? 75)}
                onChange={(e) => setCfg("min_score", Number(e.target.value))}
              />
            </div>
          )}
        </div>
      )}
      {wf.id === "outreach_prep" && (
        <Switch
          checked={draft.cfg["create_mail_drafts"] !== false}
          onChange={(v) => setCfg("create_mail_drafts", v)}
          label="Save drafts to the mailbox"
        />
      )}
      {wf.id === "approved_outreach" && (
        <p className="ad-small ad-muted">
          Sends only approved messages in campaigns you approved for sending, and only when
          automatic sending is on.
        </p>
      )}
      <div className="ad-form-foot">
        <button
          type="button"
          className="ad-btn ad-btn-primary ad-btn-sm"
          disabled={!dirty}
          onClick={() =>
            void update({ interval_minutes: draft.interval, config: draft.cfg as never })
          }
        >
          Save
        </button>
        <span className="ad-small ad-muted">
          Last run {fmtDate(wf.last_run_at, true)}
          {wf.last_status ? ` (${wf.last_status})` : ""} · next{" "}
          {wf.enabled && !wf.paused ? fmtDate(wf.next_run_at, true) : "—"}
        </span>
      </div>
      {wf.last_error && <p className="ad-field-error">{wf.last_error}</p>}
    </section>
  );
}

export function AutomationPage() {
  const qc = useQueryClient();
  const status = useLiStatus();
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);
  const [logJob, setLogJob] = useState<string | null>(null);
  const wfs = useQuery({
    queryKey: ["li", "workflows"],
    queryFn: async () => {
      const { data, error } = await db().from("li_workflows").select("*").order("id");
      if (error) throw new Error(friendlyError(error));
      return data;
    },
  });
  const jobs = useQuery({
    queryKey: ["li", "jobs", statusFilter, page],
    refetchInterval: 5000,
    queryFn: async () => {
      let q = db()
        .from("li_jobs")
        .select(
          "id,type,status,attempts,max_attempts,run_after,created_at,finished_at,last_error,business_id,search_id",
          { count: "exact" },
        );
      if (statusFilter) q = q.eq("status", statusFilter);
      const { data, error, count } = await q
        .order("created_at", { ascending: false })
        .range(page * 30, page * 30 + 29);
      if (error) throw new Error(friendlyError(error));
      return { rows: data ?? [], total: count ?? 0 };
    },
  });
  const logs = useQuery({
    queryKey: ["li", "joblogs", logJob],
    enabled: Boolean(logJob),
    queryFn: async () =>
      (await db().from("li_job_logs").select("*").eq("job_id", logJob!).order("created_at")).data ??
      [],
  });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["li"] });
  const jobAction = async (id: string, action: "retry" | "cancel") => {
    const r = await liJobAction({ data: { id, action } });
    if (!r.ok) return void toast.error(r.error);
    refresh();
  };
  const st = status.data?.ok ? status.data : null;
  return (
    <>
      <PageHeader
        title="Automation"
        description="Recurring workflows and the background job queue."
        actions={<RunWorkerButton />}
      />
      {st && !st.cronSecret && (
        <p className="ad-callout li-mb">
          No <code>CRON_SECRET</code> is set, so jobs only run while an admin page with processing
          is open or when you click “Process queue now”. To run unattended, set{" "}
          <code>CRON_SECRET</code> and call <code>POST /api/lead-intel/worker</code> every minute
          (see docs/LEAD-INTELLIGENCE.md).
        </p>
      )}
      {wfs.isLoading ? (
        <SkeletonRows rows={3} />
      ) : wfs.error ? (
        <ErrorNote error={(wfs.error as Error).message} />
      ) : (
        <div className="li-wf-grid">
          {wfs.data?.map((wf) => (
            <WorkflowCard key={wf.id} wf={wf} onChange={refresh} />
          ))}
        </div>
      )}
      <section className="ad-card li-mt" aria-labelledby="li-jobs">
        <div className="ad-card-head">
          <h2 id="li-jobs">Job queue and execution history</h2>
          <select
            aria-label="Job status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All</option>
            {["queued", "running", "succeeded", "failed", "cancelled"].map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        {jobs.isLoading ? (
          <SkeletonRows rows={5} />
        ) : jobs.data?.rows.length ? (
          <>
            <div className="ad-table-wrap">
              <table className="ad-table">
                <thead>
                  <tr>
                    <th>Job</th>
                    <th>Status</th>
                    <th>Attempts</th>
                    <th>Created</th>
                    <th>Finished / next try</th>
                    <th>Error</th>
                    <th className="ad-col-actions">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.data.rows.map((j) => (
                    <tr key={j.id}>
                      <td>
                        <button type="button" className="ad-link" onClick={() => setLogJob(j.id)}>
                          <strong>{j.type}</strong>
                          <small>{j.id.slice(0, 8)}</small>
                        </button>
                      </td>
                      <td>
                        <Badge
                          tone={
                            j.status === "succeeded"
                              ? "lime"
                              : j.status === "failed"
                                ? "danger"
                                : j.status === "running"
                                  ? "info"
                                  : "muted"
                          }
                        >
                          {j.status}
                        </Badge>
                      </td>
                      <td>
                        {j.attempts}/{j.max_attempts}
                      </td>
                      <td>{fmtDate(j.created_at, true)}</td>
                      <td>
                        {j.status === "queued"
                          ? fmtDate(j.run_after, true)
                          : fmtDate(j.finished_at, true)}
                      </td>
                      <td>
                        <span className="ad-clamp" title={j.last_error}>
                          {j.last_error}
                        </span>
                      </td>
                      <td>
                        <div className="ad-row-actions">
                          {["failed", "cancelled"].includes(j.status) && (
                            <button
                              type="button"
                              className="ad-icon"
                              aria-label="Retry"
                              onClick={() => void jobAction(j.id, "retry")}
                            >
                              <RotateCcw />
                            </button>
                          )}
                          {["queued", "running"].includes(j.status) && (
                            <button
                              type="button"
                              className="ad-icon ad-icon-danger"
                              aria-label="Cancel"
                              onClick={() => void jobAction(j.id, "cancel")}
                            >
                              <X />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} pageSize={30} total={jobs.data.total} onPage={setPage} />
          </>
        ) : (
          <EmptyState title="No jobs" />
        )}
      </section>
      <Sheet open={Boolean(logJob)} onOpenChange={(o) => !o && setLogJob(null)} title="Job log">
        {logs.data?.length ? (
          <ol className="ad-timeline">
            {logs.data.map((l) => (
              <li key={l.id}>
                <strong className={l.level === "error" ? "ad-warn-text" : undefined}>
                  {l.level}
                </strong>
                <p>{l.message}</p>
                {Object.keys((l.data ?? {}) as object).length > 0 && (
                  <pre className="ad-code">{JSON.stringify(l.data, null, 2).slice(0, 3000)}</pre>
                )}
                <small>{fmtDate(l.created_at, true)}</small>
              </li>
            ))}
          </ol>
        ) : (
          <p className="ad-muted">No log entries.</p>
        )}
      </Sheet>
    </>
  );
}
