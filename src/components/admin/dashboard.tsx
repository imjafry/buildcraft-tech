import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Timer } from "lucide-react";
import { db, friendlyError } from "./session";
import { Badge, EmptyState, ErrorNote, PageHeader, SkeletonRows, fmtDate, fmtMoney } from "./ui";
import { ChallengeClock, useServerClock } from "./challenge-clock";

function useDashboard() {
  return useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: async () => {
      const s = db();
      const today = new Date().toISOString().slice(0, 10);
      const week = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
      const head = { count: "exact" as const, head: true };
      const [
        leads,
        newLeads,
        active,
        completed,
        payments,
        outstanding,
        subs,
        activeSubs,
        newSubs,
        tasksDue,
        overdue,
        timers,
        recentLeads,
        audit,
      ] = await Promise.all([
        s.from("leads").select("id", head),
        s.from("leads").select("id", head).eq("stage", "New"),
        s.from("projects").select("id", head).eq("status", "Active"),
        s.from("projects").select("id", head).eq("status", "Completed"),
        s.from("payments").select("amount"),
        s.from("invoices").select("amount,status").in("status", ["Sent", "Overdue"]),
        s.from("challenge_submissions").select("id", head),
        s.from("challenge_submissions").select("id", head).in("status", ["in_progress", "paused"]),
        s.from("challenge_submissions").select("id", head).eq("status", "new"),
        s.from("tasks").select("id", head).neq("status", "Done").lte("due", week),
        s.from("tasks").select("id", head).neq("status", "Done").lt("due", today),
        s
          .from("challenge_submissions")
          .select("id,reference,company,status,deadline_at,paused_at,accepted_at")
          .in("status", ["in_progress", "paused"])
          .order("deadline_at")
          .limit(6),
        s
          .from("leads")
          .select("id,name,company,source,stage,created_at")
          .order("created_at", { ascending: false })
          .limit(6),
        s
          .from("audit_logs")
          .select("id,action,table_name,record_id,created_at,changes")
          .order("created_at", { ascending: false })
          .limit(10),
      ]);
      const firstError = [
        leads,
        newLeads,
        active,
        completed,
        payments,
        outstanding,
        subs,
        activeSubs,
        timers,
        recentLeads,
        audit,
      ].find((r) => r.error)?.error;
      if (firstError) throw new Error(friendlyError(firstError));
      return {
        leads: leads.count ?? 0,
        newLeads: newLeads.count ?? 0,
        active: active.count ?? 0,
        completed: completed.count ?? 0,
        revenue: (payments.data ?? []).reduce((sum, p) => sum + Number(p.amount), 0),
        hasPayments: (payments.data ?? []).length > 0,
        outstanding: (outstanding.data ?? []).reduce((sum, i) => sum + Number(i.amount), 0),
        outstandingCount: outstanding.data?.length ?? 0,
        subs: subs.count ?? 0,
        activeSubs: activeSubs.count ?? 0,
        newSubs: newSubs.count ?? 0,
        tasksDue: tasksDue.count ?? 0,
        overdue: overdue.count ?? 0,
        timers: timers.data ?? [],
        recentLeads: recentLeads.data ?? [],
        audit: audit.data ?? [],
      };
    },
  });
}

function Kpi({
  label,
  value,
  note,
  to,
}: {
  label: string;
  value: string | number;
  note?: string;
  to: string;
}) {
  return (
    <Link to={to} className="ad-kpi">
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
      <ArrowUpRight aria-hidden="true" />
    </Link>
  );
}

const tableLabels: Record<string, string> = {
  portfolio_projects: "Portfolio",
  challenge_submissions: "Challenge",
  site_content: "Content",
  seo_metadata: "SEO",
  services: "Service",
  process_stages: "Process",
  faqs: "FAQ",
  reviews: "Testimonial",
  leads: "Lead",
  clients: "Client",
  projects: "Project",
  invoices: "Invoice",
  payments: "Payment",
  tasks: "Task",
  media_assets: "Media",
  redirects: "Redirect",
  portfolio_media: "Project media",
  project_categories: "Category",
  user_roles: "Admin role",
  studio_settings: "Settings",
};

export function DashboardPage() {
  const { data, isLoading, error } = useDashboard();
  const clock = useServerClock();
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Live figures from the database. Nothing here is estimated."
      />
      {isLoading ? (
        <SkeletonRows rows={4} />
      ) : error ? (
        <ErrorNote error={(error as Error).message} />
      ) : (
        data && (
          <>
            <div className="ad-kpis">
              <Kpi
                label="Total leads"
                value={data.leads}
                note={`${data.newLeads} new`}
                to="/admin/leads"
              />
              <Kpi
                label="Challenge requests"
                value={data.subs}
                note={`${data.newSubs} awaiting review · ${data.activeSubs} active`}
                to="/admin/challenge"
              />
              <Kpi
                label="Active projects"
                value={data.active}
                note={`${data.completed} completed`}
                to="/admin/projects"
              />
              <Kpi
                label="Tasks due this week"
                value={data.tasksDue}
                note={data.overdue ? `${data.overdue} overdue` : "None overdue"}
                to="/admin/tasks"
              />
              <Kpi
                label="Revenue received"
                value={data.hasPayments ? fmtMoney(data.revenue) : "—"}
                note={data.hasPayments ? "From recorded payments" : "No payments recorded"}
                to="/admin/invoices"
              />
              <Kpi
                label="Outstanding invoices"
                value={data.outstandingCount ? fmtMoney(data.outstanding) : "—"}
                note={`${data.outstandingCount} sent or overdue`}
                to="/admin/invoices"
              />
            </div>
            <div className="ad-dash-grid">
              <section className="ad-card" aria-labelledby="timers-title">
                <div className="ad-card-head">
                  <h2 id="timers-title">
                    <Timer aria-hidden="true" /> Active 24-hour challenges
                  </h2>
                  <Link to="/admin/challenge" className="ad-link">
                    All
                  </Link>
                </div>
                {data.timers.length ? (
                  <ul className="ad-timer-list">
                    {data.timers.map((t) => (
                      <li key={t.id}>
                        <Link to="/admin/challenge/$id" params={{ id: t.id }}>
                          <span>
                            <strong>{t.company}</strong>
                            <small>{t.reference}</small>
                          </span>
                          <ChallengeClock submission={t} clock={clock} compact />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    title="No challenges running"
                    body="Accepted challenges show their countdown here."
                  />
                )}
              </section>
              <section className="ad-card" aria-labelledby="recent-leads-title">
                <div className="ad-card-head">
                  <h2 id="recent-leads-title">Latest leads</h2>
                  <Link to="/admin/leads" className="ad-link">
                    All
                  </Link>
                </div>
                {data.recentLeads.length ? (
                  <ul className="ad-list">
                    {data.recentLeads.map((l) => (
                      <li key={l.id}>
                        <Link to="/admin/leads" search={{ edit: l.id }}>
                          <span>
                            <strong>{l.name}</strong>
                            <small>{l.company || l.source}</small>
                          </span>
                          <span>
                            <Badge
                              tone={
                                l.stage === "New" ? "info" : l.stage === "Won" ? "lime" : "neutral"
                              }
                            >
                              {l.stage}
                            </Badge>
                            <small>{fmtDate(l.created_at)}</small>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    title="No leads yet"
                    body="Website inquiries and challenge requests appear here."
                  />
                )}
              </section>
              <section className="ad-card ad-span-2" aria-labelledby="activity-title">
                <div className="ad-card-head">
                  <h2 id="activity-title">Recent activity</h2>
                  <Link to="/admin/activity" className="ad-link">
                    Activity log
                  </Link>
                </div>
                {data.audit.length ? (
                  <ul className="ad-list">
                    {data.audit.map((a) => (
                      <li key={a.id}>
                        <span>
                          <strong>
                            {tableLabels[a.table_name] ?? a.table_name}{" "}
                            {a.action === "insert"
                              ? "created"
                              : a.action === "update"
                                ? "updated"
                                : "deleted"}
                          </strong>
                          <small>
                            {a.action === "update"
                              ? Object.keys(a.changes as object)
                                  .slice(0, 4)
                                  .join(", ")
                              : String(
                                  (a.changes as Record<string, unknown>)["title"] ??
                                    (a.changes as Record<string, unknown>)["name"] ??
                                    (a.changes as Record<string, unknown>)["company"] ??
                                    "",
                                )}
                          </small>
                        </span>
                        <small>{fmtDate(a.created_at, true)}</small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState title="No activity yet" />
                )}
              </section>
            </div>
          </>
        )
      )}
    </>
  );
}
