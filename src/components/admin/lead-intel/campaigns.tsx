import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Pause, Play, Plus, ShieldCheck, Sparkles, X } from "lucide-react";
import { liCampaignAction, liCreateCampaign } from "@/lib/lead-intel.functions";
import { db, friendlyError } from "../session";
import {
  Badge,
  Confirm,
  EmptyState,
  ErrorNote,
  PageHeader,
  Sheet,
  SkeletonRows,
  Spinner,
  fmtDate,
} from "../ui";
import { RunWorkerButton, ScoreBadge, Switch, useWorkerPump } from "./shared";

const STATUS_TONE: Record<string, "lime" | "info" | "warn" | "muted" | "danger" | "neutral"> = {
  draft: "muted",
  scheduled: "info",
  active: "lime",
  paused: "warn",
  completed: "neutral",
  cancelled: "muted",
};

export function CreateCampaignSheet({
  open,
  onOpenChange,
  businessIds = [],
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  businessIds?: string[];
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [auto, setAuto] = useState(businessIds.length === 0);
  const [minScore, setMinScore] = useState(75);
  const [limit, setLimit] = useState(20);
  const [daily, setDaily] = useState(20);
  const [hourly, setHourly] = useState(6);
  const [interval, setIntervalS] = useState(180);
  const [followups, setFollowups] = useState(true);
  const [days, setDays] = useState("3, 5, 7");
  const [mailDrafts, setMailDrafts] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setAuto(businessIds.length === 0);
      setName(
        `Outreach ${new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}`,
      );
    }
  }, [open, businessIds.length]);
  const create = async () => {
    setBusy(true);
    const r = await liCreateCampaign({
      data: {
        name,
        business_ids: auto ? [] : businessIds,
        ...(auto ? { auto: { min_score: minScore, limit } } : {}),
        daily_limit: daily,
        hourly_limit: hourly,
        min_interval_seconds: interval,
        followups_enabled: followups,
        followup_days: days
          .split(",")
          .map((d) => Number(d.trim()))
          .filter((d) => d > 0)
          .slice(0, 3),
        create_mail_drafts: mailDrafts,
        notes: "",
      },
    }).catch((e: unknown) => ({ ok: false as const, error: String(e) }));
    setBusy(false);
    if (!r.ok) return void toast.error(r.error);
    toast.success(
      `Campaign created with ${r.added} lead(s). Personalised drafts are being generated.${r.skipped.length ? ` Skipped ${r.skipped.length}.` : ""}`,
    );
    onOpenChange(false);
    void qc.invalidateQueries({ queryKey: ["li"] });
    void navigate({ to: "/admin/lead-intel/campaigns/$id", params: { id: r.id } });
  };
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="New campaign"
      description="Campaigns start in draft-only mode: emails are generated and saved as drafts (also in your mailbox Drafts folder), never sent until you approve sending."
      footer={
        <>
          <button
            type="button"
            className="ad-btn ad-btn-primary"
            onClick={() => void create()}
            disabled={busy || !name.trim()}
          >
            {busy && <Spinner />} Create campaign
          </button>
          <button type="button" className="ad-btn" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
        </>
      }
    >
      <div className="ad-field">
        <label htmlFor="c-name">Name</label>
        <input id="c-name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      {businessIds.length > 0 && (
        <div className="ad-segmented li-mb" role="radiogroup" aria-label="Lead selection">
          <button type="button" aria-selected={!auto} onClick={() => setAuto(false)}>
            {businessIds.length} selected lead(s)
          </button>
          <button type="button" aria-selected={auto} onClick={() => setAuto(true)}>
            Automatic selection
          </button>
        </div>
      )}
      {auto && (
        <div className="ad-form-grid">
          <div className="ad-field">
            <label htmlFor="c-min">Minimum score</label>
            <input
              id="c-min"
              type="number"
              min={0}
              max={100}
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
            />
          </div>
          <div className="ad-field">
            <label htmlFor="c-lim">Maximum leads</label>
            <input
              id="c-lim"
              type="number"
              min={1}
              max={500}
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
            />
          </div>
          <p className="ad-hint ad-span-full">
            Picks qualified, not-yet-contacted leads with a verified email, highest score first.
            Suppressed addresses are skipped.
          </p>
        </div>
      )}
      <h3 className="ad-subhead">Sending limits (used only after you approve sending)</h3>
      <div className="ad-form-grid">
        <div className="ad-field">
          <label htmlFor="c-d">Per day</label>
          <input
            id="c-d"
            type="number"
            min={1}
            max={2000}
            value={daily}
            onChange={(e) => setDaily(Number(e.target.value))}
          />
        </div>
        <div className="ad-field">
          <label htmlFor="c-h">Per hour</label>
          <input
            id="c-h"
            type="number"
            min={1}
            max={500}
            value={hourly}
            onChange={(e) => setHourly(Number(e.target.value))}
          />
        </div>
        <div className="ad-field">
          <label htmlFor="c-i">Seconds between emails</label>
          <input
            id="c-i"
            type="number"
            min={30}
            value={interval}
            onChange={(e) => setIntervalS(Number(e.target.value))}
          />
        </div>
      </div>
      <p className="ad-hint">
        The global limits in Settings also apply; the lower value wins. your mail provider's own
        sending limits are never bypassed.
      </p>
      <h3 className="ad-subhead">Follow-ups</h3>
      <Switch
        checked={followups}
        onChange={setFollowups}
        label="Prepare follow-ups (as drafts) when there is no reply"
      />
      {followups && (
        <div className="ad-field li-mt">
          <label htmlFor="c-days">Days after the previous email</label>
          <input id="c-days" value={days} onChange={(e) => setDays(e.target.value)} />
          <p className="ad-hint">
            Follow-ups stop automatically on reply, unsubscribe, bounce or “not interested”.
          </p>
        </div>
      )}
      <Switch
        checked={mailDrafts}
        onChange={setMailDrafts}
        label="Also save drafts in the mailbox (Drafts folder)"
      />
    </Sheet>
  );
}

export function CampaignsPage() {
  const [open, setOpen] = useState(false);
  const q = useQuery({
    queryKey: ["li", "campaigns"],
    refetchInterval: 10_000,
    queryFn: async () => {
      const s = db();
      const [c, cl, m] = await Promise.all([
        s.from("li_campaigns").select("*").order("created_at", { ascending: false }).limit(100),
        s.from("li_campaign_leads").select("campaign_id,status"),
        s.from("li_messages").select("campaign_id,status,kind").not("campaign_id", "is", null),
      ]);
      if (c.error) throw new Error(friendlyError(c.error));
      return (c.data ?? []).map((x) => {
        const leads = (cl.data ?? []).filter((l) => l.campaign_id === x.id);
        const msgs = (m.data ?? []).filter((y) => y.campaign_id === x.id);
        return {
          ...x,
          leads: leads.length,
          replied: leads.filter((l) => l.status === "replied").length,
          drafts: msgs.filter((y) => y.status === "draft").length,
          approved: msgs.filter((y) => y.status === "approved").length,
          sent: msgs.filter((y) => y.status === "sent").length,
          failed: msgs.filter((y) => y.status === "failed").length,
        };
      });
    },
  });
  return (
    <>
      <PageHeader
        title="Campaigns"
        description="Group leads, review every personalised email, then approve sending. Nothing is sent from a draft-only campaign."
        actions={
          <button type="button" className="ad-btn ad-btn-primary" onClick={() => setOpen(true)}>
            <Plus aria-hidden="true" /> New campaign
          </button>
        }
      />
      {q.isLoading ? (
        <SkeletonRows rows={5} />
      ) : q.error ? (
        <ErrorNote error={(q.error as Error).message} />
      ) : q.data?.length ? (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Status</th>
                <th>Mode</th>
                <th>Leads</th>
                <th>Drafts</th>
                <th>Approved</th>
                <th>Sent</th>
                <th>Failed</th>
                <th>Replies</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link
                      to="/admin/lead-intel/campaigns/$id"
                      params={{ id: c.id }}
                      className="ad-link"
                    >
                      <strong>{c.name}</strong>
                    </Link>
                  </td>
                  <td>
                    <Badge tone={STATUS_TONE[c.status] ?? "neutral"}>{c.status}</Badge>
                  </td>
                  <td>
                    <Badge tone={c.mode === "send" ? "warn" : "muted"}>
                      {c.mode === "send" ? "Sending approved" : "Draft-only"}
                    </Badge>
                  </td>
                  <td>{c.leads}</td>
                  <td>{c.drafts}</td>
                  <td>{c.approved}</td>
                  <td>{c.sent}</td>
                  <td>{c.failed}</td>
                  <td>{c.replied}</td>
                  <td>{fmtDate(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No campaigns yet"
          body="Create one from qualified leads."
          action={
            <button type="button" className="ad-btn ad-btn-primary" onClick={() => setOpen(true)}>
              New campaign
            </button>
          }
        />
      )}
      <CreateCampaignSheet open={open} onOpenChange={setOpen} />
    </>
  );
}

export function CampaignDetailPage({ id }: { id: string }) {
  const qc = useQueryClient();
  const [when, setWhen] = useState("");
  const q = useQuery({
    queryKey: ["li", "campaign", id],
    refetchInterval: 8000,
    queryFn: async () => {
      const s = db();
      const [c, cl, m, settings] = await Promise.all([
        s.from("li_campaigns").select("*").eq("id", id).maybeSingle(),
        s.from("li_campaign_leads").select("*").eq("campaign_id", id).order("created_at"),
        s
          .from("li_messages")
          .select(
            "id,business_id,kind,status,subject,validation,sent_at,error,scheduled_for,draft_uid",
          )
          .eq("campaign_id", id),
        s.from("li_settings").select("value").eq("key", "sending").maybeSingle(),
      ]);
      if (c.error) throw new Error(friendlyError(c.error));
      const bids = (cl.data ?? []).map((x) => x.business_id);
      const { data: biz } = bids.length
        ? await s.from("li_businesses").select("id,name,city,score,outreach_status").in("id", bids)
        : { data: [] };
      return {
        c: c.data,
        leads: cl.data ?? [],
        messages: m.data ?? [],
        biz: biz ?? [],
        autoSend: Boolean(
          ((settings.data?.value ?? {}) as { automatic_sending_enabled?: boolean })
            .automatic_sending_enabled,
        ),
      };
    },
  });
  const generating = (q.data?.leads ?? []).some((l) => l.status === "pending");
  useWorkerPump(generating || q.data?.c?.status === "active");
  if (q.isLoading) return <SkeletonRows rows={6} />;
  if (q.error) return <ErrorNote error={(q.error as Error).message} />;
  const c = q.data?.c;
  if (!c) return <EmptyState title="Campaign not found" />;
  const act = async (
    action:
      | "approve_sending"
      | "revoke_sending"
      | "activate"
      | "pause"
      | "resume"
      | "cancel"
      | "schedule"
      | "approve_all"
      | "generate_missing",
  ) => {
    const r = await liCampaignAction({
      data: {
        id,
        action,
        ...(action === "schedule" && when ? { scheduled_at: new Date(when).toISOString() } : {}),
      },
    });
    if (!r.ok) return void toast.error(r.error);
    toast.success(r.message);
    void qc.invalidateQueries({ queryKey: ["li"] });
  };
  const msgs = q.data!.messages;
  const count = (s: string) => msgs.filter((m) => m.status === s).length;
  const done = ["cancelled", "completed"].includes(c.status);
  return (
    <>
      <PageHeader
        back={
          <Link to="/admin/lead-intel/campaigns" className="ad-back">
            <ArrowLeft aria-hidden="true" /> Campaigns
          </Link>
        }
        title={c.name}
        description={
          <>
            <Badge tone={STATUS_TONE[c.status] ?? "neutral"}>{c.status}</Badge>
            <Badge tone={c.mode === "send" ? "warn" : "muted"}>
              {c.mode === "send"
                ? `Sending approved ${fmtDate(c.approved_at, true)}`
                : "Draft-only"}
            </Badge>
            {!q.data!.autoSend && c.mode === "send" && (
              <span className="ad-warn-text ad-small">
                Automatic sending is off in Settings — nothing will be sent.
              </span>
            )}
          </>
        }
        actions={
          !done && (
            <>
              <RunWorkerButton label="Process now" />
              {c.status === "active" ? (
                <button type="button" className="ad-btn" onClick={() => void act("pause")}>
                  <Pause aria-hidden="true" /> Pause
                </button>
              ) : (
                <button
                  type="button"
                  className="ad-btn"
                  onClick={() => void act(c.status === "paused" ? "resume" : "activate")}
                >
                  <Play aria-hidden="true" /> {c.status === "paused" ? "Resume" : "Activate"}
                </button>
              )}
              {c.mode === "send" ? (
                <button type="button" className="ad-btn" onClick={() => void act("revoke_sending")}>
                  Back to draft-only
                </button>
              ) : (
                <Confirm
                  trigger={
                    <button type="button" className="ad-btn ad-btn-primary">
                      <ShieldCheck aria-hidden="true" /> Approve sending
                    </button>
                  }
                  title="Approve this campaign for sending?"
                  body={`Approved messages will be sent from your mailbox to real businesses, at most ${c.daily_limit}/day and ${c.hourly_limit}/hour with ${c.min_interval_seconds}s between emails. Each send re-checks suppression, verification and your country lawful-basis rules. Automatic sending must also be on in Settings.`}
                  confirmLabel="Approve sending"
                  tone="primary"
                  onConfirm={() => act("approve_sending")}
                />
              )}
              <Confirm
                trigger={
                  <button type="button" className="ad-btn ad-btn-danger">
                    <X aria-hidden="true" /> Cancel
                  </button>
                }
                title="Cancel this campaign?"
                body="Pending drafts and scheduled follow-ups are cancelled. Emails already sent are not affected. This cannot be undone."
                confirmLabel="Cancel campaign"
                onConfirm={() => act("cancel")}
              />
            </>
          )
        }
      />
      <div className="ad-kpis">
        <div className="ad-kpi">
          <span>Leads</span>
          <strong>{q.data!.leads.length}</strong>
          <small>
            {q.data!.leads.filter((l) => l.status === "pending").length} waiting for a draft
          </small>
        </div>
        <div className="ad-kpi">
          <span>Drafts</span>
          <strong>{count("draft")}</strong>
          <small>
            {msgs.filter((m) => (m.validation as { ok?: boolean })?.ok === false).length} need fixes
          </small>
        </div>
        <div className="ad-kpi">
          <span>Approved</span>
          <strong>{count("approved")}</strong>
          <small>Waiting to send</small>
        </div>
        <div className="ad-kpi">
          <span>Sent</span>
          <strong>{count("sent")}</strong>
          <small>Accepted by the mail server</small>
        </div>
        <div className="ad-kpi">
          <span>Failed</span>
          <strong>{count("failed")}</strong>
          <small>See errors below</small>
        </div>
        <div className="ad-kpi">
          <span>Replies</span>
          <strong>{q.data!.leads.filter((l) => l.status === "replied").length}</strong>
          <small>Detected in the inbox</small>
        </div>
      </div>
      {!done && (
        <div className="ad-toolbar">
          <button type="button" className="ad-btn" onClick={() => void act("approve_all")}>
            Approve all valid drafts
          </button>
          <button type="button" className="ad-btn" onClick={() => void act("generate_missing")}>
            <Sparkles aria-hidden="true" /> Generate missing drafts
          </button>
          <span className="ad-spacer" />
          <input
            type="datetime-local"
            aria-label="Start time"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
          />
          <button
            type="button"
            className="ad-btn"
            disabled={!when}
            onClick={() => void act("schedule")}
          >
            Schedule start
          </button>
        </div>
      )}
      <p className="ad-small ad-muted li-mb">
        Limits: {c.daily_limit}/day · {c.hourly_limit}/hour · {c.min_interval_seconds}s apart ·
        follow-ups{" "}
        {c.followups_enabled
          ? `after ${c.followup_days.join(", ")} days (${c.followups_auto_send ? "auto-send" : "drafts"})`
          : "off"}
        {c.scheduled_at ? ` · starts ${fmtDate(c.scheduled_at, true)}` : ""}
      </p>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th>Lead</th>
              <th>Score</th>
              <th>Recipient</th>
              <th>Campaign status</th>
              <th>Messages</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {q.data!.leads.map((l) => {
              const b = q.data!.biz.find((x) => x.id === l.business_id);
              const lm = msgs.filter((m) => m.business_id === l.business_id);
              return (
                <tr key={l.id}>
                  <td>
                    <Link
                      to="/admin/lead-intel/leads/$id"
                      params={{ id: l.business_id }}
                      className="ad-link"
                    >
                      <strong>{b?.name ?? "Lead"}</strong>
                      <small>{b?.city}</small>
                    </Link>
                  </td>
                  <td>
                    <ScoreBadge score={b?.score} />
                  </td>
                  <td>{l.to_email}</td>
                  <td>
                    <Badge
                      tone={
                        l.status === "sent"
                          ? "lime"
                          : l.status === "replied"
                            ? "info"
                            : ["failed", "bounced"].includes(l.status)
                              ? "danger"
                              : "muted"
                      }
                    >
                      {l.status}
                    </Badge>
                  </td>
                  <td>
                    {lm.length ? (
                      lm.map((m) => (
                        <span key={m.id} className="li-inline">
                          <Badge
                            tone={
                              m.status === "sent"
                                ? "lime"
                                : m.status === "approved"
                                  ? "info"
                                  : m.status === "failed"
                                    ? "danger"
                                    : (m.validation as { ok?: boolean })?.ok === false
                                      ? "warn"
                                      : "muted"
                            }
                          >
                            {m.kind.replace("_", " ")}: {m.status}
                            {(m.validation as { ok?: boolean })?.ok === false ? " (fix)" : ""}
                          </Badge>
                        </span>
                      ))
                    ) : (
                      <span className="ad-muted">—</span>
                    )}
                  </td>
                  <td>
                    <small>
                      {l.stopped_reason || lm.find((m) => m.error)?.error?.slice(0, 120) || ""}
                    </small>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
