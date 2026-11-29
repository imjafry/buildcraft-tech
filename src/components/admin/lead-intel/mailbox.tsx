import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Inbox, Mail, RefreshCw } from "lucide-react";
import { liMailAction, liMailRead, liMailSave, liStatus } from "@/lib/lead-intel.functions";
import type { Database } from "@/lib/supabase/database.types";
import { db, friendlyError } from "../session";
import {
  Badge,
  Confirm,
  EmptyState,
  ErrorNote,
  PageHeader,
  Pagination,
  Sheet,
  SkeletonRows,
  Spinner,
  fmtDate,
} from "../ui";
import { Switch, useLiStatus } from "./shared";

type Account = Database["public"]["Tables"]["li_mail_accounts"]["Row"];
type InboxRow = Database["public"]["Tables"]["li_inbox_messages"]["Row"];

interface FormState {
  email: string;
  display_name: string;
  username: string;
  password: string;
  imap_host: string;
  imap_port: 993 | 143;
  imap_security: "tls" | "starttls";
  smtp_host: string;
  smtp_port: 465 | 587 | 2525;
  smtp_security: "tls" | "starttls";
  is_default: boolean;
}

const EMPTY: FormState = {
  email: "studio@buildcraft.tech",
  display_name: "Jafry | BuildCraft",
  username: "studio@buildcraft.tech",
  password: "",
  imap_host: "",
  imap_port: 993,
  imap_security: "tls",
  smtp_host: "",
  smtp_port: 465,
  smtp_security: "tls",
  is_default: true,
};

interface EnvMailbox {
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
}

function AccountForm({
  account,
  onDone,
  env = null,
}: {
  account: Account | null;
  onDone: () => void;
  /** When set, the form shows these server-configured values read-only. */
  env?: EnvMailbox | null;
}) {
  const locked = Boolean(env);
  const [f, setF] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    setResult(null);
    setF(
      env
        ? {
            email: env.email,
            display_name: env.display_name,
            username: env.username,
            password: "",
            imap_host: env.imap_host,
            imap_port: env.imap_port as 993 | 143,
            imap_security: env.imap_security as "tls" | "starttls",
            smtp_host: env.smtp_host,
            smtp_port: env.smtp_port as 465 | 587 | 2525,
            smtp_security: env.smtp_security as "tls" | "starttls",
            is_default: account?.is_default ?? true,
          }
        : account
          ? {
              email: account.email,
              display_name: account.display_name,
              username: account.username,
              password: "",
              imap_host: account.imap_host,
              imap_port: account.imap_port as 993 | 143,
              imap_security: account.imap_security as "tls" | "starttls",
              smtp_host: account.smtp_host,
              smtp_port: account.smtp_port as 465 | 587 | 2525,
              smtp_security: account.smtp_security as "tls" | "starttls",
              is_default: account.is_default,
            }
          : EMPTY,
    );
  }, [account, env]);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    setBusy(true);
    setResult(null);
    const { password, ...rest } = f;
    const r = await liMailSave({
      data: { ...rest, ...(account ? { id: account.id } : {}), ...(password ? { password } : {}) },
    }).catch((e: unknown) => ({ ok: false as const, error: String(e) }));
    setBusy(false);
    set("password", "");
    if (!r.ok) return setResult({ ok: false, text: r.error });
    setResult({ ok: r.connected, text: r.message });
    if (r.connected) toast.success("Mailbox connected.");
    onDone();
  };
  return (
    <>
      <div className="ad-form-grid">
        <div className="ad-field">
          <label htmlFor="m-email">Email address</label>
          <input
            id="m-email"
            readOnly={locked}
            type="email"
            value={f.email}
            onChange={(e) => set("email", e.target.value)}
          />
        </div>
        <div className="ad-field">
          <label htmlFor="m-name">Sender name</label>
          <input
            id="m-name"
            readOnly={locked}
            value={f.display_name}
            onChange={(e) => set("display_name", e.target.value)}
            placeholder="Jafry | BuildCraft"
          />
        </div>
        <div className="ad-field">
          <label htmlFor="m-user">Username</label>
          <input
            id="m-user"
            readOnly={locked}
            value={f.username}
            onChange={(e) => set("username", e.target.value)}
            autoComplete="off"
          />
          <p className="ad-hint">Usually the full email address.</p>
        </div>
        <div className="ad-field">
          <label htmlFor="m-pass">
            Password
            {locked
              ? env?.hasPassword
                ? " (leave empty to keep)"
                : ""
              : account
                ? " (leave empty to keep)"
                : ""}
          </label>
          <input
            id="m-pass"
            type="password"
            value={f.password}
            onChange={(e) => set("password", e.target.value)}
            autoComplete="new-password"
            placeholder={
              locked && env?.hasPassword ? "•••••••• (saved encrypted)" : "Mailbox password"
            }
            aria-describedby="m-pass-hint"
          />
          <p className="ad-hint" id="m-pass-hint">
            {locked
              ? "Stored encrypted in this project so every environment can use it. Never shown again."
              : "Stored encrypted. Never shown again."}
          </p>
        </div>
      </div>
      <h3 className="ad-subhead">Incoming (IMAP)</h3>
      <div className="ad-form-grid">
        <div className="ad-field">
          <label htmlFor="m-ih">IMAP server</label>
          <input
            id="m-ih"
            readOnly={locked}
            value={f.imap_host}
            onChange={(e) => set("imap_host", e.target.value.trim())}
            placeholder="From Amelu's mail-client settings"
          />
        </div>
        <div className="ad-field">
          <label htmlFor="m-ip">Port and security</label>
          <select
            id="m-ip"
            disabled={locked}
            value={`${f.imap_port}-${f.imap_security}`}
            onChange={(e) => {
              const [p, sec] = e.target.value.split("-");
              setF((x) => ({
                ...x,
                imap_port: Number(p) as 993 | 143,
                imap_security: sec as "tls" | "starttls",
              }));
            }}
          >
            <option value="993-tls">993 · SSL/TLS (recommended)</option>
            <option value="143-starttls">143 · STARTTLS</option>
          </select>
        </div>
      </div>
      <h3 className="ad-subhead">Outgoing (SMTP)</h3>
      <div className="ad-form-grid">
        <div className="ad-field">
          <label htmlFor="m-sh">SMTP server</label>
          <input
            id="m-sh"
            readOnly={locked}
            value={f.smtp_host}
            onChange={(e) => set("smtp_host", e.target.value.trim())}
            placeholder="From Amelu's mail-client settings"
          />
        </div>
        <div className="ad-field">
          <label htmlFor="m-sp">Port and security</label>
          <select
            id="m-sp"
            disabled={locked}
            value={`${f.smtp_port}-${f.smtp_security}`}
            onChange={(e) => {
              const [p, sec] = e.target.value.split("-");
              setF((x) => ({
                ...x,
                smtp_port: Number(p) as 465 | 587 | 2525,
                smtp_security: sec as "tls" | "starttls",
              }));
            }}
          >
            <option value="465-tls">465 · SSL/TLS (recommended)</option>
            <option value="587-starttls">587 · STARTTLS</option>
            <option value="2525-starttls">2525 · STARTTLS</option>
          </select>
        </div>
      </div>
      {!locked && (
        <Switch
          checked={f.is_default}
          onChange={(v) => set("is_default", v)}
          label="Use this mailbox for sending"
        />
      )}
      {result && (
        <p className={result.ok ? "ad-ok-text li-mt" : "ad-error li-mt"} role="status">
          {result.text}
        </p>
      )}
      {locked && (
        <p className="ad-small ad-muted li-mt">
          Hosts and address come from server settings. Save the password here so every environment
          using this project can send and sync.
        </p>
      )}
      <div className="ad-form-foot">
        <button
          type="button"
          className="ad-btn ad-btn-primary"
          disabled={
            busy ||
            !f.email ||
            !f.imap_host ||
            !f.smtp_host ||
            (locked ? !f.password : !account && !f.password)
          }
          onClick={() => void save()}
        >
          {busy && <Spinner />}{" "}
          {locked ? "Save password and test" : account ? "Save and test" : "Connect and test"}
        </button>
        <span className="ad-small ad-muted">
          Logs in to IMAP and SMTP and finds your Sent and Drafts folders. Nothing is sent.
        </span>
      </div>
    </>
  );
}

function ReadSheet({ row, onClose }: { row: InboxRow | null; onClose: () => void }) {
  const q = useQuery({
    queryKey: ["li", "mail-read", row?.id],
    enabled: Boolean(row),
    queryFn: async () => {
      const r = await liMailRead({ data: { id: row!.id } });
      if (!r.ok) throw new Error(r.error);
      return r;
    },
  });
  return (
    <Sheet
      open={Boolean(row)}
      onOpenChange={(o) => !o && onClose()}
      title={row?.subject || "(no subject)"}
      wide
    >
      {q.isLoading ? (
        <SkeletonRows rows={6} cols={1} />
      ) : q.error ? (
        <ErrorNote error={(q.error as Error).message} />
      ) : (
        q.data && (
          <>
            <dl className="ad-dl">
              <div>
                <dt>From</dt>
                <dd>{q.data.from}</dd>
              </div>
              <div>
                <dt>To</dt>
                <dd>{q.data.to}</dd>
              </div>
              <div>
                <dt>Date</dt>
                <dd>{q.data.date}</dd>
              </div>
            </dl>
            {row?.business_id && (
              <p className="li-mb">
                <Link
                  to="/admin/lead-intel/leads/$id"
                  params={{ id: row.business_id }}
                  className="ad-btn ad-btn-sm"
                >
                  Open lead
                </Link>
              </p>
            )}
            <pre className="li-mailtext">{q.data.text}</pre>
            <p className="ad-small ad-muted">
              Shown as plain text; images and attachments are not loaded. Reply from Amelu.
            </p>
          </>
        )
      )}
    </Sheet>
  );
}

export function MailboxPage() {
  const qc = useQueryClient();
  const status = useLiStatus();
  const [editing, setEditing] = useState<Account | null | "new">(null);
  const [filter, setFilter] = useState<"leads" | "all" | "reply" | "bounce">("leads");
  const [page, setPage] = useState(0);
  const [reading, setReading] = useState<InboxRow | null>(null);
  const [busy, setBusy] = useState("");
  const accounts = useQuery({
    queryKey: ["li", "mail-accounts"],
    queryFn: async () => {
      // Picks up a mailbox configured through LEAD_INTEL_MAIL_* server variables.
      await liStatus().catch(() => null);
      const { data, error } = await db().from("li_mail_accounts").select("*").order("created_at");
      if (error) throw new Error(friendlyError(error));
      return data;
    },
  });
  const sent = useQuery({
    queryKey: ["li", "mail-sent-counts"],
    queryFn: async () => {
      const since = new Date(Date.now() - 86_400_000).toISOString();
      const { data } = await db()
        .from("li_messages")
        .select("mail_account_id,sent_at")
        .eq("status", "sent")
        .gte("sent_at", since);
      return data ?? [];
    },
  });
  const inbox = useQuery({
    queryKey: ["li", "inbox", filter, page],
    refetchInterval: 30_000,
    queryFn: async () => {
      let q = db().from("li_inbox_messages").select("*", { count: "exact" });
      if (filter === "leads") q = q.not("business_id", "is", null);
      if (filter === "reply") q = q.eq("kind", "reply");
      if (filter === "bounce") q = q.eq("kind", "bounce");
      const { data, count, error } = await q
        .order("received_at", { ascending: false, nullsFirst: false })
        .range(page * 25, page * 25 + 24);
      if (error) throw new Error(friendlyError(error));
      const ids = [
        ...new Set((data ?? []).map((r) => r.business_id).filter((x): x is string => Boolean(x))),
      ];
      const { data: biz } = ids.length
        ? await db().from("li_businesses").select("id,name").in("id", ids)
        : { data: [] };
      return {
        rows: data ?? [],
        total: count ?? 0,
        names: new Map((biz ?? []).map((b) => [b.id, b.name])),
      };
    },
  });
  const act = async (
    id: string,
    action: "test" | "sync" | "make_default" | "disable" | "enable" | "delete",
  ) => {
    setBusy(`${id}-${action}`);
    const r = await liMailAction({ data: { id, action } }).catch((e: unknown) => ({
      ok: false as const,
      error: String(e),
    }));
    setBusy("");
    if (!r.ok) toast.error(r.error);
    else toast.success(r.message);
    void qc.invalidateQueries({ queryKey: ["li"] });
  };
  const st = status.data?.ok ? status.data : null;
  const list = accounts.data ?? [];
  return (
    <>
      <PageHeader
        title="Mailbox"
        description="Send outreach from your own mailbox (e.g. studio@buildcraft.tech on Amelu) over SMTP, keep drafts and sent copies in it, and read the inbox over IMAP to detect replies and bounces."
        actions={
          list.length > 0 && (
            <button type="button" className="ad-btn" onClick={() => setEditing("new")}>
              Add mailbox
            </button>
          )
        }
      />
      {st?.envMailbox && (
        <section className="ad-card li-mb" aria-labelledby="m-env">
          <div className="ad-card-head">
            <h2 id="m-env">
              <Mail aria-hidden="true" /> {st.envMailbox.email}
            </h2>
            <Badge tone={st.envMailbox.hasPassword ? "lime" : "warn"}>
              {st.envMailbox.hasPassword ? "configured" : "password missing"}
            </Badge>
          </div>
          <AccountForm
            account={list.find((a) => a.email === st.envMailbox!.email) ?? null}
            env={st.envMailbox}
            onDone={() => void qc.invalidateQueries({ queryKey: ["li"] })}
          />
        </section>
      )}
      {st && !st.encryption && !st.envMailbox?.hasPassword && (
        <p className="ad-error">
          Encryption is not configured on the server yet — the mailbox password cannot be stored
          without it.
        </p>
      )}
      {accounts.isLoading ? (
        <SkeletonRows rows={3} />
      ) : accounts.error ? (
        <ErrorNote error={(accounts.error as Error).message} />
      ) : !list.length && st?.envMailbox ? null : !list.length ? (
        <section className="ad-card" aria-labelledby="m-connect">
          <h2 id="m-connect">
            <Mail aria-hidden="true" /> Connect your mailbox
          </h2>
          <p className="ad-small ad-muted li-mb">
            Enter the IMAP and SMTP settings Amelu gives for mail clients (Thunderbird, Apple Mail,
            Outlook). Use the mailbox password — or an app password if Amelu offers one.
          </p>
          <AccountForm
            account={null}
            onDone={() => void qc.invalidateQueries({ queryKey: ["li"] })}
          />
        </section>
      ) : (
        <div className="li-provider-list">
          {list.map((a) => {
            const day = (sent.data ?? []).filter((s) => s.mail_account_id === a.id).length;
            return (
              <section key={a.id} className="ad-card" aria-labelledby={`acct-${a.id}`}>
                <div className="ad-card-head">
                  <div>
                    <h2 id={`acct-${a.id}`}>
                      <Mail aria-hidden="true" /> {a.email}{" "}
                      {a.is_default && <Badge tone="info">sending</Badge>}
                    </h2>
                    <p className="ad-small ad-muted">
                      IMAP {a.imap_host}:{a.imap_port} · SMTP {a.smtp_host}:{a.smtp_port} · Sent “
                      {a.sent_folder || "?"}” · Drafts “{a.drafts_folder || "?"}”
                    </p>
                    <p className="ad-small ad-muted">
                      Inbox checked {fmtDate(a.last_synced_at, true)} · connection tested{" "}
                      {fmtDate(a.last_checked_at, true)} · {day} sent in the last 24 h
                    </p>
                    {a.last_error && <p className="ad-small ad-warn-text">{a.last_error}</p>}
                  </div>
                  <Badge
                    tone={
                      a.status === "connected" ? "lime" : a.status === "error" ? "danger" : "muted"
                    }
                  >
                    {a.status}
                  </Badge>
                </div>
                <div className="ad-row">
                  <button
                    type="button"
                    className="ad-btn ad-btn-sm"
                    disabled={Boolean(busy) || a.status === "disabled"}
                    onClick={() => void act(a.id, "sync")}
                  >
                    {busy === `${a.id}-sync` ? <Spinner /> : <RefreshCw aria-hidden="true" />} Check
                    inbox now
                  </button>
                  <button
                    type="button"
                    className="ad-btn ad-btn-sm"
                    disabled={Boolean(busy) || a.status === "disabled"}
                    onClick={() => void act(a.id, "test")}
                  >
                    {busy === `${a.id}-test` && <Spinner />} Test connection
                  </button>
                  {a.email !== st?.envMailbox?.email && (
                    <button
                      type="button"
                      className="ad-btn ad-btn-sm ad-btn-ghost"
                      onClick={() => setEditing(a)}
                    >
                      Edit settings
                    </button>
                  )}
                  {!a.is_default && a.status === "connected" && (
                    <button
                      type="button"
                      className="ad-btn ad-btn-sm ad-btn-ghost"
                      onClick={() => void act(a.id, "make_default")}
                    >
                      Use for sending
                    </button>
                  )}
                  {a.status === "disabled" ? (
                    <button
                      type="button"
                      className="ad-btn ad-btn-sm ad-btn-ghost"
                      onClick={() => void act(a.id, "enable")}
                    >
                      Enable
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ad-btn ad-btn-sm ad-btn-ghost"
                      onClick={() => void act(a.id, "disable")}
                    >
                      Disable
                    </button>
                  )}
                  <Confirm
                    trigger={
                      <button type="button" className="ad-btn ad-btn-sm ad-btn-danger">
                        Remove
                      </button>
                    }
                    title={`Remove ${a.email}?`}
                    body="The stored password and the inbox index are deleted here. Your emails stay in the mailbox."
                    confirmLabel="Remove"
                    onConfirm={() => act(a.id, "delete")}
                  />
                </div>
              </section>
            );
          })}
        </div>
      )}
      {list.length > 0 && (
        <section className="ad-card li-mt" aria-labelledby="m-inbox">
          <div className="ad-card-head">
            <h2 id="m-inbox">
              <Inbox aria-hidden="true" /> Inbox
            </h2>
            <div className="ad-segmented" role="tablist" aria-label="Inbox filter">
              {(
                [
                  ["leads", "From leads"],
                  ["reply", "Replies"],
                  ["bounce", "Bounces"],
                  ["all", "All"],
                ] as const
              ).map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={filter === k}
                  onClick={() => {
                    setFilter(k);
                    setPage(0);
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <p className="ad-small ad-muted li-mb">
            The inbox is checked automatically every few minutes while the worker runs (and before
            any follow-up is drafted). Replies stop follow-ups; bounces add the address to the
            suppression list. Out-of-office replies are shown but do not stop follow-ups.
          </p>
          {inbox.isLoading ? (
            <SkeletonRows rows={5} />
          ) : inbox.error ? (
            <ErrorNote error={(inbox.error as Error).message} />
          ) : inbox.data?.rows.length ? (
            <>
              <div className="ad-table-wrap">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th>From</th>
                      <th>Subject</th>
                      <th>Type</th>
                      <th>Lead</th>
                      <th>Received</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inbox.data.rows.map((r) => (
                      <tr key={r.id} data-selected={!r.seen || undefined}>
                        <td>
                          <button type="button" className="ad-link" onClick={() => setReading(r)}>
                            <strong>{r.from_name || r.from_address}</strong>
                            {r.from_name && <small>{r.from_address}</small>}
                          </button>
                        </td>
                        <td>
                          <span className="ad-clamp">{r.subject || "(no subject)"}</span>
                        </td>
                        <td>
                          <Badge
                            tone={
                              r.kind === "reply"
                                ? "lime"
                                : r.kind === "bounce"
                                  ? "danger"
                                  : r.kind === "auto_reply"
                                    ? "warn"
                                    : "muted"
                            }
                          >
                            {r.kind.replace("_", " ")}
                          </Badge>
                        </td>
                        <td>
                          {r.business_id ? (
                            <Link
                              to="/admin/lead-intel/leads/$id"
                              params={{ id: r.business_id }}
                              className="ad-link"
                            >
                              {inbox.data.names.get(r.business_id) ?? "Lead"}
                            </Link>
                          ) : (
                            <span className="ad-muted">—</span>
                          )}
                        </td>
                        <td>{fmtDate(r.received_at, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} pageSize={25} total={inbox.data.total} onPage={setPage} />
            </>
          ) : (
            <EmptyState
              title={filter === "all" ? "No messages read yet" : "Nothing here yet"}
              body="Use “Check inbox now” to read new mail."
            />
          )}
        </section>
      )}
      <Sheet
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={editing === "new" ? "Add mailbox" : "Mailbox settings"}
        wide
      >
        {editing !== null && (
          <AccountForm
            account={editing === "new" ? null : editing}
            onDone={() => void qc.invalidateQueries({ queryKey: ["li"] })}
          />
        )}
      </Sheet>
      <ReadSheet row={reading} onClose={() => setReading(null)} />
    </>
  );
}
