import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { getEmailStatus } from "@/lib/admin.functions";
import { db, friendlyError } from "./session";
import {
  Badge,
  Confirm,
  ErrorNote,
  PageHeader,
  Pagination,
  SkeletonRows,
  Spinner,
  fmtDate,
} from "./ui";

export function SettingsPage() {
  const qc = useQueryClient();
  const me = useQuery({
    queryKey: ["me"],
    queryFn: async () => (await db().auth.getUser()).data.user,
  });
  const profile = useQuery({
    queryKey: ["profiles", "me", me.data?.id],
    enabled: Boolean(me.data),
    queryFn: async () =>
      (await db().from("profiles").select("*").eq("id", me.data!.id).maybeSingle()).data,
  });
  const email = useQuery({ queryKey: ["email-status"], queryFn: () => getEmailStatus() });
  const admins = useQuery({
    queryKey: ["user_roles"],
    queryFn: async () => {
      const [roles, profiles] = await Promise.all([
        db().from("user_roles").select("*"),
        db().from("profiles").select("id,email,full_name"),
      ]);
      if (roles.error) throw new Error(friendlyError(roles.error));
      return (roles.data ?? []).map((r) => ({
        ...r,
        profile: profiles.data?.find((p) => p.id === r.user_id),
      }));
    },
  });
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [newAdmin, setNewAdmin] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => setName(profile.data?.full_name ?? ""), [profile.data?.full_name]);

  const saveName = async () => {
    if (!me.data) return;
    setBusy("name");
    const { error } = await db()
      .from("profiles")
      .update({ full_name: name.trim() })
      .eq("id", me.data.id);
    setBusy(null);
    if (error) return void toast.error(friendlyError(error));
    toast.success("Profile saved");
    void qc.invalidateQueries({ queryKey: ["profiles"] });
  };
  const changePassword = async () => {
    if (password.length < 10) return void toast.error("Use at least 10 characters.");
    setBusy("password");
    const { error } = await db().auth.updateUser({ password });
    setBusy(null);
    if (error) return void toast.error(friendlyError(error));
    setPassword("");
    toast.success("Password changed");
  };
  const grant = async () => {
    const target = newAdmin.trim().toLowerCase();
    if (!target) return;
    setBusy("grant");
    const { data: p } = await db()
      .from("profiles")
      .select("id")
      .ilike("email", target)
      .maybeSingle();
    if (!p) {
      setBusy(null);
      return void toast.error(
        "No account with that email. Invite the user from the Supabase dashboard (Authentication → Users) first.",
      );
    }
    const { error } = await db().from("user_roles").insert({ user_id: p.id, role: "admin" });
    setBusy(null);
    if (error) return void toast.error(friendlyError(error));
    setNewAdmin("");
    toast.success("Admin access granted");
    void qc.invalidateQueries({ queryKey: ["user_roles"] });
  };

  return (
    <>
      <PageHeader
        title="Settings"
        description={
          <>
            Studio identity, contact details and social links are edited under{" "}
            <Link to="/admin/content" className="ad-link">
              Content → Studio &amp; contact
            </Link>
            .
          </>
        }
      />
      <div className="ad-settings">
        <section className="ad-card">
          <h2>Your profile</h2>
          <dl className="ad-dl">
            <div>
              <dt>Email</dt>
              <dd>{me.data?.email ?? "…"}</dd>
            </div>
          </dl>
          <form
            className="ad-inline"
            onSubmit={(e) => {
              e.preventDefault();
              void saveName();
            }}
          >
            <div className="ad-field">
              <label htmlFor="s-name">Display name</label>
              <input
                id="s-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
              />
            </div>
            <button type="submit" className="ad-btn" disabled={busy === "name"}>
              {busy === "name" ? <Spinner /> : <Check />} Save
            </button>
          </form>
          <form
            className="ad-inline"
            onSubmit={(e) => {
              e.preventDefault();
              void changePassword();
            }}
          >
            <div className="ad-field">
              <label htmlFor="s-pass">New password</label>
              <input
                id="s-pass"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="ad-btn" disabled={busy === "password"}>
              {busy === "password" ? <Spinner /> : <Check />} Change password
            </button>
          </form>
        </section>
        <section className="ad-card">
          <h2>Email delivery</h2>
          {email.isLoading ? (
            <Spinner />
          ) : email.data?.ok ? (
            <>
              <p>
                {email.data.configured ? (
                  <Badge tone="lime">Configured</Badge>
                ) : (
                  <Badge tone="warn">Not configured</Badge>
                )}
              </p>
              <dl className="ad-dl">
                <div>
                  <dt>Sender</dt>
                  <dd>{email.data.from || "—"}</dd>
                </div>
                <div>
                  <dt>Admin notifications to</dt>
                  <dd>{email.data.adminTo || "—"}</dd>
                </div>
                <div>
                  <dt>Site URL in emails</dt>
                  <dd>{email.data.siteUrl}</dd>
                </div>
              </dl>
              {!email.data.configured && (
                <p className="ad-muted">
                  Automatic emails (new-request alerts, challenge updates) are off. Set{" "}
                  <code>RESEND_API_KEY</code>, <code>EMAIL_FROM</code> and{" "}
                  <code>ADMIN_NOTIFICATION_EMAIL</code> as Supabase secrets. Until then, contact-form
                  notifications still arrive through Web3Forms and you can copy challenge emails
                  from each request.
                </p>
              )}
            </>
          ) : (
            <ErrorNote
              error={
                email.data && !email.data.ok ? email.data.error : "Could not check email settings."
              }
            />
          )}
        </section>
        <section className="ad-card ad-span-2">
          <h2>
            <ShieldCheck aria-hidden="true" /> Administrators
          </h2>
          <p className="ad-muted">
            Only accounts listed here can open the admin. There is no public sign-up: create the
            account in Supabase (Authentication → Users → Invite), then grant access below.
          </p>
          {admins.isLoading ? (
            <SkeletonRows rows={2} />
          ) : admins.error ? (
            <ErrorNote error={(admins.error as Error).message} />
          ) : (
            <ul className="ad-list">
              {(admins.data ?? []).map((a) => (
                <li key={a.id}>
                  <span>
                    <strong>{a.profile?.full_name || a.profile?.email || a.user_id}</strong>
                    <small>{a.profile?.email}</small>
                  </span>
                  {a.user_id === me.data?.id ? (
                    <Badge tone="info">You</Badge>
                  ) : (
                    <Confirm
                      trigger={
                        <button type="button" className="ad-btn ad-btn-sm ad-btn-danger">
                          <Trash2 /> Remove access
                        </button>
                      }
                      title="Remove admin access?"
                      body="This account will no longer be able to open the admin."
                      confirmLabel="Remove access"
                      onConfirm={async () => {
                        const { error } = await db().from("user_roles").delete().eq("id", a.id);
                        if (error) toast.error(friendlyError(error));
                        void qc.invalidateQueries({ queryKey: ["user_roles"] });
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
          <form
            className="ad-inline"
            onSubmit={(e) => {
              e.preventDefault();
              void grant();
            }}
          >
            <div className="ad-field">
              <label htmlFor="s-admin">Grant admin access to an existing account</label>
              <input
                id="s-admin"
                type="email"
                placeholder="name@company.com"
                value={newAdmin}
                onChange={(e) => setNewAdmin(e.target.value)}
              />
            </div>
            <button type="submit" className="ad-btn" disabled={busy === "grant"}>
              {busy === "grant" ? <Spinner /> : <UserPlus />} Grant access
            </button>
          </form>
        </section>
      </div>
    </>
  );
}

const tables = [
  "portfolio_projects",
  "challenge_submissions",
  "site_content",
  "services",
  "process_stages",
  "faqs",
  "reviews",
  "leads",
  "clients",
  "projects",
  "invoices",
  "payments",
  "tasks",
  "media_assets",
  "seo_metadata",
  "redirects",
  "user_roles",
];

export function ActivityPage() {
  const [table, setTable] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const pageSize = 30;
  useEffect(() => setPage(0), [table]);
  const profiles = useQuery({
    queryKey: ["profiles"],
    queryFn: async () => (await db().from("profiles").select("id,email,full_name")).data ?? [],
  });
  const { data, isLoading, error } = useQuery({
    queryKey: ["audit_logs", table, page],
    queryFn: async () => {
      let q = db()
        .from("audit_logs")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false });
      if (table) q = q.eq("table_name", table);
      const {
        data: rows,
        error: e,
        count,
      } = await q.range(page * pageSize, page * pageSize + pageSize - 1);
      if (e) throw new Error(friendlyError(e));
      return { rows: rows ?? [], count: count ?? 0 };
    },
  });
  return (
    <>
      <PageHeader
        title="Activity log"
        description="Every create, update and delete, recorded by the database. Entries can’t be edited."
      />
      <div className="ad-toolbar">
        <label className="ad-filter">
          <span className="sr-only">Record type</span>
          <select value={table} onChange={(e) => setTable(e.target.value)}>
            <option value="">All records</option>
            {tables.map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </label>
      </div>
      {isLoading ? (
        <SkeletonRows />
      ) : error ? (
        <ErrorNote error={(error as Error).message} />
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>Action</th>
                <th>Record</th>
                <th>Changes</th>
              </tr>
            </thead>
            <tbody>
              {data?.rows.map((r) => {
                const who = profiles.data?.find((p) => p.id === r.actor_id);
                return (
                  <tr key={r.id}>
                    <td>{fmtDate(r.created_at, true)}</td>
                    <td>
                      {who
                        ? who.full_name || who.email
                        : r.actor_id
                          ? "Admin"
                          : "Website visitor / system"}
                    </td>
                    <td>
                      <Badge
                        tone={
                          r.action === "delete"
                            ? "danger"
                            : r.action === "insert"
                              ? "lime"
                              : "neutral"
                        }
                      >
                        {r.action}
                      </Badge>
                    </td>
                    <td>
                      {r.table_name.replace(/_/g, " ")}
                      <small className="mono">{String(r.record_id ?? "").slice(0, 8)}</small>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="ad-link"
                        aria-expanded={open === r.id}
                        onClick={() => setOpen(open === r.id ? null : r.id)}
                      >
                        {Object.keys(r.changes as object).length} fields
                      </button>
                      {open === r.id && (
                        <pre className="ad-code">{JSON.stringify(r.changes, null, 2)}</pre>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={pageSize} total={data?.count ?? 0} onPage={setPage} />
    </>
  );
}
