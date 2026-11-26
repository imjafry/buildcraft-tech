import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  FileText,
  Mail,
  Pause,
  Play,
  Plus,
  Search,
  Send,
  X,
} from "lucide-react";
import type { Row } from "@/lib/supabase/database.types";
import { challengeStatuses, type ChallengeStatus } from "@/lib/challenge";
import { sendChallengeEmail } from "@/lib/admin.functions";
import { db, friendlyError } from "./session";
import {
  Badge,
  EmptyState,
  ErrorNote,
  PageHeader,
  Pagination,
  Sheet,
  SkeletonRows,
  Spinner,
  fmtDate,
} from "./ui";
import { ChallengeClock, useServerClock } from "./challenge-clock";

type Submission = Row<"challenge_submissions">;
const tone: Record<string, "neutral" | "lime" | "warn" | "danger" | "info" | "muted"> = {
  new: "info",
  reviewing: "neutral",
  needs_info: "warn",
  rejected: "muted",
  in_progress: "lime",
  paused: "warn",
  completed: "info",
  delivered: "lime",
  closed: "muted",
};
export const StatusBadge = ({ status }: { status: string }) => (
  <Badge tone={tone[status] ?? "neutral"}>
    {challengeStatuses[status as ChallengeStatus] ?? status}
  </Badge>
);

const tabs: { value: string; label: string; statuses?: string[] }[] = [
  {
    value: "open",
    label: "Open",
    statuses: ["new", "reviewing", "needs_info", "in_progress", "paused", "completed"],
  },
  { value: "new", label: "New", statuses: ["new"] },
  { value: "active", label: "Timer running", statuses: ["in_progress", "paused"] },
  { value: "needs_info", label: "Needs info", statuses: ["needs_info"] },
  { value: "done", label: "Delivered", statuses: ["delivered", "closed"] },
  { value: "rejected", label: "Declined", statuses: ["rejected"] },
  { value: "all", label: "All" },
];

export function ChallengeListPage() {
  const [tab, setTab] = useState("open");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const clock = useServerClock();
  const pageSize = 20;
  useEffect(() => setPage(0), [tab, search]);
  const { data, isLoading, error } = useQuery({
    queryKey: ["challenge_submissions", "list", tab, search, page],
    queryFn: async () => {
      let q = db().from("challenge_submissions").select("*", { count: "exact" });
      const statuses = tabs.find((t) => t.value === tab)?.statuses;
      if (statuses) q = q.in("status", statuses);
      const term = search.replace(/[,()*%]/g, " ").trim();
      if (term)
        q = q.or(
          `company.ilike.*${term}*,email.ilike.*${term}*,website_url.ilike.*${term}*,reference.ilike.*${term}*,full_name.ilike.*${term}*`,
        );
      const {
        data: rows,
        error: e,
        count,
      } = await q
        .order("created_at", { ascending: false })
        .range(page * pageSize, page * pageSize + pageSize - 1);
      if (e) throw new Error(friendlyError(e));
      return { rows: rows ?? [], count: count ?? 0 };
    },
  });
  const profiles = useProfiles();
  return (
    <>
      <PageHeader
        title="24-hour challenge"
        description="Review requests, run the 24-hour timer and deliver private previews. Times use the database clock."
      />
      <div className="ad-toolbar">
        <div className="ad-segmented" role="tablist" aria-label="Status">
          {tabs.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label className="ad-search">
          <Search aria-hidden="true" />
          <span className="sr-only">Search challenges</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Company, email, website or reference"
          />
        </label>
      </div>
      {isLoading ? (
        <SkeletonRows />
      ) : error ? (
        <ErrorNote error={(error as Error).message} />
      ) : !data?.rows.length ? (
        <EmptyState
          title="No requests here"
          body="Submissions from the 24-hour challenge page appear in this list."
        />
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>Request</th>
                <th>Status</th>
                <th>Timer</th>
                <th>Owner</th>
                <th>Follow-up</th>
                <th>Received</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((s) => (
                <tr key={s.id}>
                  <td>
                    <Link to="/admin/challenge/$id" params={{ id: s.id }} className="ad-link">
                      <strong>{s.company}</strong>
                      <small>
                        {s.reference} · {s.website_url.replace(/^https?:\/\//, "")}
                      </small>
                    </Link>
                  </td>
                  <td>
                    <StatusBadge status={s.status} />
                  </td>
                  <td>
                    <ChallengeClock submission={s} clock={clock} compact />
                  </td>
                  <td>{profiles.data?.find((p) => p.id === s.owner_id)?.label ?? "—"}</td>
                  <td>{fmtDate(s.follow_up_at)}</td>
                  <td>{fmtDate(s.created_at, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={pageSize} total={data?.count ?? 0} onPage={setPage} />
    </>
  );
}

function useProfiles() {
  return useQuery({
    queryKey: ["profiles"],
    queryFn: async () => {
      const { data, error } = await db()
        .from("profiles")
        .select("id,email,full_name")
        .order("email");
      if (error) throw error;
      return data.map((p) => ({ id: p.id, label: p.full_name || p.email }));
    },
  });
}

const templates = {
  info_request: (s: Submission, note: string) => ({
    subject: `A few details for your 24-hour redesign (${s.reference})`,
    message: `Hi ${s.full_name.split(" ")[0]},\n\nThanks for your request for ${s.website_url}. Before we start, could you send us:\n\n${note || "- …"}\n\nThe 24 hours begin once we have everything we need.\n\nBuildCraft`,
  }),
  accepted: (s: Submission, _note: string) => ({
    subject: `Your 24-hour redesign has started (${s.reference})`,
    message: `Hi ${s.full_name.split(" ")[0]},\n\nGood news — we’ve accepted your request and the 24-hour redesign of ${s.website_url} has started.\n\nWe’ll send a private preview link as soon as the concept is ready. If we need anything from you, we’ll pause the timer and ask.\n\nBuildCraft`,
  }),
  delivered: (s: Submission, _note: string) => ({
    subject: `Your redesigned website preview is ready (${s.reference})`,
    message: `Hi ${s.full_name.split(" ")[0]},\n\nYour redesigned website concept is ready. You can explore the private preview here:\n\n${s.preview_url || "[preview link]"}\n\n${s.preview_note ? `${s.preview_note}\n\n` : ""}Reply to this email with any thoughts. If you’d like to turn the concept into a production website, we can scope that together.\n\nBuildCraft`,
  }),
  rejected: (s: Submission, note: string) => ({
    subject: `About your 24-hour redesign request (${s.reference})`,
    message: `Hi ${s.full_name.split(" ")[0]},\n\nThank you for sending ${s.website_url}. Unfortunately we can’t take on this request${note || s.rejection_reason ? `: ${note || s.rejection_reason}` : "."}\n\nYou’re welcome to get in touch about a regular project at any time.\n\nBuildCraft`,
  }),
  follow_up: (s: Submission, _note: string) => ({
    subject: `Following up on your redesign preview (${s.reference})`,
    message: `Hi ${s.full_name.split(" ")[0]},\n\nI wanted to check whether you had a chance to look at the preview of your redesigned website. Happy to answer questions or talk about next steps.\n\nBuildCraft`,
  }),
  custom: (s: Submission, _note: string) => ({
    subject: `Your 24-hour redesign (${s.reference})`,
    message: `Hi ${s.full_name.split(" ")[0]},\n\n`,
  }),
};
type TemplateKey = keyof typeof templates;

function EmailSheet({
  submission,
  initial,
  note,
  onClose,
}: {
  submission: Submission;
  initial: TemplateKey;
  note?: string | undefined;
  onClose: () => void;
}) {
  const [template, setTemplate] = useState<TemplateKey>(initial);
  const [draft, setDraft] = useState(() => templates[initial](submission, note ?? ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const qc = useQueryClient();
  useEffect(() => setDraft(templates[template](submission, note ?? "")), [template]);
  const send = async () => {
    setBusy(true);
    setError("");
    const result = await sendChallengeEmail({
      data: { id: submission.id, template, subject: draft.subject, message: draft.message },
    }).catch((e: unknown) => ({ ok: false as const, error: friendlyError(e) }));
    setBusy(false);
    void qc.invalidateQueries({ queryKey: ["challenge_activity", submission.id] });
    if (!result.ok) return setError(result.error);
    toast.success(`Email sent to ${submission.email}`);
    onClose();
  };
  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Email ${submission.full_name}`}
      description={`To ${submission.email}`}
      footer={
        <>
          <button
            type="button"
            className="ad-btn"
            onClick={() => {
              void navigator.clipboard.writeText(`${draft.subject}\n\n${draft.message}`);
              toast.success("Copied to clipboard");
            }}
          >
            Copy text
          </button>
          <a
            className="ad-btn"
            href={`mailto:${submission.email}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.message)}`}
          >
            Open in mail app
          </a>
          <span className="ad-spacer" />
          <button
            type="button"
            className="ad-btn ad-btn-primary"
            onClick={() => void send()}
            disabled={busy}
          >
            {busy ? <Spinner /> : <Send />} Send email
          </button>
        </>
      }
    >
      {error && <ErrorNote error={error} />}
      <div className="ad-field">
        <label htmlFor="tpl">Template</label>
        <select
          id="tpl"
          value={template}
          onChange={(e) => setTemplate(e.target.value as TemplateKey)}
        >
          <option value="info_request">Request information</option>
          <option value="accepted">Accepted — timer started</option>
          <option value="delivered">Preview delivered</option>
          <option value="rejected">Declined</option>
          <option value="follow_up">Follow-up</option>
          <option value="custom">Blank</option>
        </select>
      </div>
      <div className="ad-field">
        <label htmlFor="subj">Subject</label>
        <input
          id="subj"
          value={draft.subject}
          onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
        />
      </div>
      <div className="ad-field">
        <label htmlFor="body">Message</label>
        <textarea
          id="body"
          rows={14}
          value={draft.message}
          onChange={(e) => setDraft({ ...draft, message: e.target.value })}
        />
      </div>
    </Sheet>
  );
}

const actionCopy: Record<
  string,
  {
    label: string;
    needsNote?: string;
    confirm?: string;
    email?: TemplateKey;
    icon?: typeof Play;
    primary?: boolean;
  }
> = {
  review: { label: "Start review" },
  request_info: {
    label: "Request information",
    needsNote: "What do you need from the client?",
    email: "info_request",
    icon: Mail,
  },
  accept: {
    label: "Accept & start 24h timer",
    confirm: "The 24-hour clock starts now, using the server time.",
    email: "accepted",
    icon: Play,
    primary: true,
  },
  pause: {
    label: "Pause — waiting on client",
    needsNote: "What are you waiting for?",
    email: "info_request",
    icon: Pause,
  },
  resume: { label: "Resume timer", icon: Play, primary: true },
  complete: { label: "Mark redesign complete", icon: Check, primary: true },
  deliver: { label: "Deliver preview", email: "delivered", icon: Send, primary: true },
  reject: {
    label: "Decline",
    needsNote: "Reason (shared with the client if you email them)",
    email: "rejected",
    icon: X,
  },
  reopen: { label: "Reopen" },
  close: { label: "Close" },
};
const available: Record<string, string[]> = {
  new: ["review", "accept", "request_info", "reject"],
  reviewing: ["accept", "request_info", "reject"],
  needs_info: ["review", "accept", "reject"],
  in_progress: ["complete", "pause", "reject"],
  paused: ["resume", "complete", "reject"],
  completed: ["deliver", "close"],
  delivered: ["deliver", "close"],
  rejected: ["reopen", "close"],
  closed: ["reopen"],
};

export function ChallengeDetailPage({ id }: { id: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const clock = useServerClock();
  const profiles = useProfiles();
  const sub = useQuery({
    queryKey: ["challenge_submissions", id],
    queryFn: async () => {
      const { data, error } = await db()
        .from("challenge_submissions")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(friendlyError(error));
      return data;
    },
  });
  const activity = useQuery({
    queryKey: ["challenge_activity", id],
    queryFn: async () => {
      const { data, error } = await db()
        .from("challenge_activity")
        .select("*")
        .eq("submission_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const files = useQuery({
    queryKey: ["challenge_attachments", id],
    queryFn: async () => {
      const supabase = db();
      const { data, error } = await supabase
        .from("challenge_attachments")
        .select("*")
        .eq("submission_id", id)
        .order("created_at");
      if (error) throw error;
      return Promise.all(
        data.map(async (f) => ({
          ...f,
          url:
            (
              await supabase.storage
                .from("challenge-attachments")
                .createSignedUrl(f.storage_path, 600)
            ).data?.signedUrl ?? "",
        })),
      );
    },
  });
  const [pending, setPending] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [emailing, setEmailing] = useState<{
    template: TemplateKey;
    note?: string;
    row?: Submission;
  } | null>(null);
  const [form, setFormState] = useState<Partial<Submission>>({});
  const [formDirty, setFormDirty] = useState(false);
  const setForm = (next: Partial<Submission>) => {
    setFormDirty(true);
    setFormState(next);
  };
  const [comment, setComment] = useState("");
  useEffect(() => {
    // Don't overwrite what the admin is typing when the record refreshes after an action.
    if (sub.data && !formDirty)
      setFormState({
        owner_id: sub.data.owner_id,
        preview_url: sub.data.preview_url,
        preview_note: sub.data.preview_note,
        follow_up_at: sub.data.follow_up_at,
        internal_notes: sub.data.internal_notes,
      });
  }, [sub.data?.updated_at, formDirty]);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["challenge_submissions"] });
    void qc.invalidateQueries({ queryKey: ["challenge_activity", id] });
    void qc.invalidateQueries({ queryKey: ["dashboard"] });
  };
  if (sub.isLoading) return <SkeletonRows rows={8} />;
  if (sub.error) return <ErrorNote error={(sub.error as Error).message} />;
  const s = sub.data;
  if (!s)
    return (
      <EmptyState
        title="Challenge not found"
        action={
          <Link to="/admin/challenge" className="ad-btn">
            Back to the list
          </Link>
        }
      />
    );

  const run = async (action: string) => {
    const copy = actionCopy[action]!;
    if (copy.needsNote && !note.trim()) return void toast.error("Add a short note first.");
    if (action === "deliver" && !/^https?:\/\//.test(form.preview_url ?? ""))
      return void toast.error("Add the preview link before delivering.");
    setBusy(true);
    if (action === "deliver") await saveDetails(false);
    const { data, error } = await db().rpc("challenge_transition", {
      _id: s.id,
      _action: action,
      _note: note.trim(),
      _payload:
        action === "deliver"
          ? { preview_url: form.preview_url ?? "", preview_note: form.preview_note ?? "" }
          : {},
    });
    setBusy(false);
    if (error) return void toast.error(friendlyError(error));
    toast.success(copy.label.replace(/ —.*/, "") + " — done");
    const savedNote = note.trim();
    setPending(null);
    setNote("");
    refresh();
    if (copy.email && data)
      setEmailing({ template: copy.email, note: savedNote, row: data as Submission });
  };
  const saveDetails = async (announce = true) => {
    const { error } = await db()
      .from("challenge_submissions")
      .update({
        owner_id: form.owner_id || null,
        preview_url: (form.preview_url ?? "").trim(),
        preview_note: form.preview_note ?? "",
        follow_up_at: form.follow_up_at || null,
        internal_notes: form.internal_notes ?? "",
      })
      .eq("id", s.id);
    if (error) return void toast.error(friendlyError(error));
    setFormDirty(false);
    if (announce) toast.success("Details saved");
    refresh();
  };
  const addComment = async () => {
    if (!comment.trim()) return;
    const { data: u } = await db().auth.getUser();
    const { error } = await db()
      .from("challenge_activity")
      .insert({
        submission_id: s.id,
        actor_id: u.user?.id ?? null,
        kind: "note",
        message: comment.trim(),
      });
    if (error) return void toast.error(friendlyError(error));
    setComment("");
    refresh();
  };
  const createTask = async () => {
    const { data, error } = await db()
      .from("tasks")
      .insert({
        title: `Challenge ${s.reference}: ${s.company}`,
        related: "Challenge",
        challenge_submission_id: s.id,
        priority: "High",
        status: "To do",
        due: s.deadline_at ? s.deadline_at.slice(0, 10) : null,
        assigned_to: form.owner_id || null,
      })
      .select()
      .single();
    if (error || !data) return void toast.error(friendlyError(error));
    toast.success("Task created");
    void navigate({ to: "/admin/tasks", search: { edit: data.id } });
  };
  const actions = available[s.status] ?? [];
  const profileName = (pid: string | null) =>
    profiles.data?.find((p) => p.id === pid)?.label ?? "Someone";

  return (
    <>
      <PageHeader
        back={
          <Link to="/admin/challenge" className="ad-back">
            <ArrowLeft /> All requests
          </Link>
        }
        title={s.company}
        description={
          <>
            <span className="mono">{s.reference}</span> · received {fmtDate(s.created_at, true)} ·{" "}
            <StatusBadge status={s.status} />
          </>
        }
        actions={
          <>
            <button
              type="button"
              className="ad-btn"
              onClick={() => setEmailing({ template: "custom" })}
            >
              <Mail /> Email client
            </button>
            <button type="button" className="ad-btn" onClick={() => void createTask()}>
              <Plus /> Task
            </button>
          </>
        }
      />
      <div className="ad-detail">
        <div className="ad-detail-main">
          <section className="ad-card">
            <h2>Brief</h2>
            <dl className="ad-dl ad-dl-wide">
              <div>
                <dt>Name</dt>
                <dd>{s.full_name}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>
                  <a className="ad-link" href={`mailto:${s.email}`}>
                    {s.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Website</dt>
                <dd>
                  <a
                    className="ad-link"
                    href={s.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {s.website_url} <ExternalLink />
                  </a>
                </dd>
              </div>
              <div>
                <dt>Industry</dt>
                <dd>{s.industry}</dd>
              </div>
              <div>
                <dt>What isn’t working</dt>
                <dd className="ad-pre">{s.current_problems}</dd>
              </div>
              <div>
                <dt>Desired improvements</dt>
                <dd className="ad-pre">{s.desired_improvements}</dd>
              </div>
              <div>
                <dt>Reference sites</dt>
                <dd className="ad-pre">{s.reference_sites || "—"}</dd>
              </div>
              <div>
                <dt>Additional info</dt>
                <dd className="ad-pre">{s.additional_info || "—"}</dd>
              </div>
              <div>
                <dt>Consent</dt>
                <dd>Given {fmtDate(s.consent_at, true)}</dd>
              </div>
              {s.lead_id && (
                <div>
                  <dt>Lead</dt>
                  <dd>
                    <Link className="ad-link" to="/admin/leads" search={{ edit: s.lead_id }}>
                      Open lead
                    </Link>
                  </dd>
                </div>
              )}
            </dl>
          </section>
          <section className="ad-card">
            <h2>Attachments</h2>
            {files.isLoading ? (
              <Spinner />
            ) : files.data?.length ? (
              <ul className="ad-files">
                {files.data.map((f) => (
                  <li key={f.id}>
                    {f.mime_type.startsWith("image/") && f.url ? (
                      <img src={f.url} alt={f.file_name} />
                    ) : (
                      <FileText aria-hidden="true" />
                    )}
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="ad-link">
                      {f.file_name}
                    </a>
                    <small>{(f.size_bytes / 1024 / 1024).toFixed(1)} MB</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ad-muted">No files attached.</p>
            )}
          </section>
          <section className="ad-card">
            <h2>Activity</h2>
            <form
              className="ad-comment"
              onSubmit={(e) => {
                e.preventDefault();
                void addComment();
              }}
            >
              <label htmlFor="comment" className="sr-only">
                Add an internal note
              </label>
              <textarea
                id="comment"
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Add an internal note…"
              />
              <button type="submit" className="ad-btn ad-btn-sm" disabled={!comment.trim()}>
                Add note
              </button>
            </form>
            <ol className="ad-timeline">
              {(activity.data ?? []).map((a) => (
                <li key={a.id} data-kind={a.kind}>
                  <strong>
                    {a.kind === "note"
                      ? `${profileName(a.actor_id)} noted`
                      : a.kind === "email"
                        ? "Email"
                        : (actionCopy[a.kind]?.label.replace(/ —.*/, "") ??
                          (a.kind === "submitted" ? "Submitted" : a.kind))}
                  </strong>
                  {a.message && <p>{a.message}</p>}
                  <small>{fmtDate(a.created_at, true)}</small>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <aside className="ad-detail-side">
          <section className="ad-card ad-timer-card">
            <h2>24-hour timer</h2>
            <ChallengeClock submission={s} clock={clock} />
            <dl className="ad-dl">
              <div>
                <dt>Accepted</dt>
                <dd>{fmtDate(s.accepted_at, true)}</dd>
              </div>
              <div>
                <dt>Deadline</dt>
                <dd>{fmtDate(s.deadline_at, true)}</dd>
              </div>
              <div>
                <dt>Paused total</dt>
                <dd>{Math.round(s.paused_seconds / 60)} min</dd>
              </div>
              {s.completed_at && (
                <div>
                  <dt>Completed</dt>
                  <dd>{fmtDate(s.completed_at, true)}</dd>
                </div>
              )}
              {s.delivered_at && (
                <div>
                  <dt>Delivered</dt>
                  <dd>{fmtDate(s.delivered_at, true)}</dd>
                </div>
              )}
            </dl>
            {s.info_request && ["needs_info", "paused"].includes(s.status) && (
              <p className="ad-callout">Waiting on: {s.info_request}</p>
            )}
            {s.rejection_reason && s.status === "rejected" && (
              <p className="ad-callout">Declined: {s.rejection_reason}</p>
            )}
            <div className="ad-actions-stack">
              {actions.map((a) => {
                const c = actionCopy[a]!;
                const Icon = c.icon;
                return (
                  <button
                    key={a}
                    type="button"
                    className={`ad-btn ${c.primary ? "ad-btn-primary" : ""} ${a === "reject" ? "ad-btn-danger" : ""}`}
                    aria-expanded={pending === a}
                    onClick={() =>
                      c.needsNote || c.confirm ? setPending(pending === a ? null : a) : void run(a)
                    }
                    disabled={busy}
                  >
                    {Icon && <Icon />} {c.label}
                  </button>
                );
              })}
            </div>
            {pending && (
              <div className="ad-inline-form">
                {actionCopy[pending]!.confirm && (
                  <p className="ad-muted">{actionCopy[pending]!.confirm}</p>
                )}
                {actionCopy[pending]!.needsNote && (
                  <div className="ad-field">
                    <label htmlFor="action-note">{actionCopy[pending]!.needsNote}</label>
                    <textarea
                      id="action-note"
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      autoFocus
                    />
                  </div>
                )}
                <div className="ad-row">
                  <button
                    type="button"
                    className="ad-btn ad-btn-primary"
                    onClick={() => void run(pending)}
                    disabled={busy}
                  >
                    {busy ? <Spinner /> : <Check />} Confirm
                  </button>
                  <button
                    type="button"
                    className="ad-btn ad-btn-ghost"
                    onClick={() => setPending(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
          <section className="ad-card">
            <h2>Handling</h2>
            <div className="ad-field">
              <label htmlFor="owner">Owner</label>
              <select
                id="owner"
                value={form.owner_id ?? ""}
                onChange={(e) => setForm({ ...form, owner_id: e.target.value || null })}
              >
                <option value="">Unassigned</option>
                {(profiles.data ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="ad-field">
              <label htmlFor="preview">Private preview link</label>
              <input
                id="preview"
                type="url"
                placeholder="https://…"
                value={form.preview_url ?? ""}
                onChange={(e) => setForm({ ...form, preview_url: e.target.value })}
              />
            </div>
            <div className="ad-field">
              <label htmlFor="preview-note">Note for the client (sent with the preview)</label>
              <textarea
                id="preview-note"
                rows={2}
                value={form.preview_note ?? ""}
                onChange={(e) => setForm({ ...form, preview_note: e.target.value })}
              />
            </div>
            <div className="ad-field">
              <label htmlFor="follow">Follow-up date</label>
              <input
                id="follow"
                type="date"
                value={form.follow_up_at ?? ""}
                onChange={(e) => setForm({ ...form, follow_up_at: e.target.value || null })}
              />
            </div>
            <div className="ad-field">
              <label htmlFor="notes">Internal notes</label>
              <textarea
                id="notes"
                rows={4}
                value={form.internal_notes ?? ""}
                onChange={(e) => setForm({ ...form, internal_notes: e.target.value })}
              />
            </div>
            <button
              type="button"
              className="ad-btn ad-btn-primary"
              onClick={() => void saveDetails()}
            >
              <Check /> Save details
            </button>
          </section>
        </aside>
      </div>
      {emailing && (
        <EmailSheet
          submission={
            emailing.row ?? {
              ...s,
              preview_url: form.preview_url ?? s.preview_url,
              preview_note: form.preview_note ?? s.preview_note,
            }
          }
          initial={emailing.template}
          note={emailing.note}
          onClose={() => setEmailing(null)}
        />
      )}
    </>
  );
}
