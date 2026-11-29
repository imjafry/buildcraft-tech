import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowUpRight, CheckCircle2, Circle } from "lucide-react";
import { db, friendlyError } from "../session";
import { Badge, EmptyState, ErrorNote, PageHeader, SkeletonRows, fmtDate } from "../ui";
import { RunWorkerButton, useLiStatus } from "./shared";

function useOverview() {
  return useQuery({
    queryKey: ["li", "overview"],
    refetchInterval: 15_000,
    queryFn: async () => {
      const s = db();
      const head = { count: "exact" as const, head: true };
      const B = () => s.from("li_businesses").select("id", head);
      const results = await Promise.all([
        B(),
        B().in("lead_status", ["verified", "qualified"]),
        B().eq("lead_status", "qualified"),
        B().eq("lead_status", "qualified").gte("score", 75),
        B().eq("website_status", "none"),
        B().in("website_status", ["outdated", "free_subdomain", "http_only", "broken"]),
        B().eq("email_status", "verified"),
        B().eq("whatsapp_status", "verified"),
        B().in("outreach_status", [
          "contacted",
          "replied",
          "interested",
          "meeting",
          "not_interested",
          "converted",
        ]),
        B().in("outreach_status", ["replied", "interested", "meeting", "converted"]),
        B().in("outreach_status", ["interested", "meeting", "converted"]),
        B().eq("outreach_status", "converted"),
        s.from("li_jobs").select("id", head).in("status", ["queued", "running"]),
        s.from("li_jobs").select("id", head).eq("status", "failed"),
        s.from("li_searches").select("*").order("created_at", { ascending: false }).limit(6),
        s.from("li_api_keys").select("provider_id,enabled,status"),
        s.from("li_mail_accounts").select("email,status,is_default"),
        s.from("li_settings").select("key,value").in("key", ["sending"]),
        s
          .from("li_country_rules")
          .select("country_code", head)
          .eq("email_basis", "legitimate_interest"),
      ]);
      const err = results.find((r) => r.error)?.error;
      if (err) throw new Error(friendlyError(err));
      const c = (i: number) => results[i]!.count ?? 0;
      return {
        total: c(0),
        verified: c(1),
        qualified: c(2),
        high: c(3),
        noWebsite: c(4),
        outdated: c(5),
        emails: c(6),
        whatsapp: c(7),
        contacted: c(8),
        replies: c(9),
        interested: c(10),
        converted: c(11),
        queue: c(12),
        failedJobs: c(13),
        searches: (results[14]!.data ?? []) as {
          id: string;
          name: string;
          status: string;
          new_count: number;
          qualified_count: number;
          target_count: number;
          created_at: string;
        }[],
        keys: (results[15]!.data ?? []) as {
          provider_id: string;
          enabled: boolean;
          status: string;
        }[],
        mail: (results[16]!.data ?? []) as {
          email: string;
          status: string;
          is_default: boolean;
        }[],
        sending:
          (
            (results[17]!.data ?? [])[0] as
              { value: { automatic_sending_enabled?: boolean } } | undefined
          )?.value ?? {},
        lawfulCountries: c(18),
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
  value: number | string;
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

function Check({
  ok,
  warn,
  children,
  to,
}: {
  ok: boolean;
  warn?: boolean;
  children: React.ReactNode;
  to?: string;
}) {
  const Icon = ok ? CheckCircle2 : warn ? AlertTriangle : Circle;
  return (
    <li className="li-check" data-state={ok ? "ok" : warn ? "warn" : "todo"}>
      <Icon aria-hidden="true" />
      <span>{children}</span>
      {to && !ok && (
        <Link to={to} className="ad-link">
          Set up
        </Link>
      )}
    </li>
  );
}

export function OverviewPage() {
  const { data, isLoading, error } = useOverview();
  const status = useLiStatus();
  const st = status.data?.ok ? status.data : null;
  const hasKey = (ids: string[]) =>
    Boolean(
      data?.keys.some((k) => ids.includes(k.provider_id) && k.enabled && k.status !== "revoked"),
    );
  return (
    <>
      <PageHeader
        title="AI Lead Intelligence"
        description="Find, verify, qualify and contact independent businesses. Every figure below is counted from the database."
        actions={
          <>
            <RunWorkerButton />
            <Link to="/admin/lead-intel/discovery" className="ad-btn ad-btn-primary">
              Start discovery
            </Link>
          </>
        }
      />
      {isLoading ? (
        <SkeletonRows rows={4} />
      ) : error ? (
        <ErrorNote
          error={
            (error as Error).message.includes("li_")
              ? "The lead intelligence tables are missing. Apply the migration supabase/migrations/20261129100000_lead_intelligence.sql to your Supabase project."
              : (error as Error).message
          }
        />
      ) : (
        data && (
          <>
            <div className="ad-kpis">
              <Kpi
                label="Discovered leads"
                value={data.total}
                note={`${data.verified} verified`}
                to="/admin/lead-intel/leads"
              />
              <Kpi
                label="Qualified leads"
                value={data.qualified}
                note={`${data.high} high potential (75+)`}
                to="/admin/lead-intel/leads"
              />
              <Kpi
                label="No website listed"
                value={data.noWebsite}
                note={`${data.outdated} outdated / broken / free subdomain`}
                to="/admin/lead-intel/leads"
              />
              <Kpi
                label="Verified emails"
                value={data.emails}
                note={`${data.whatsapp} verified WhatsApp`}
                to="/admin/lead-intel/leads"
              />
              <Kpi
                label="Contacted"
                value={data.contacted}
                note={`${data.replies} replied · ${data.interested} interested`}
                to="/admin/lead-intel/campaigns"
              />
              <Kpi
                label="Converted clients"
                value={data.converted}
                note="Marked converted by you"
                to="/admin/lead-intel/analytics"
              />
            </div>
            <div className="ad-dash-grid">
              <section className="ad-card" aria-labelledby="li-setup">
                <div className="ad-card-head">
                  <h2 id="li-setup">Setup status</h2>
                </div>
                <ul className="li-checklist">
                  <Check ok={Boolean(st?.encryption)} to="/admin/lead-intel/settings">
                    Encryption key for stored credentials (<code>LEAD_INTEL_ENCRYPTION_KEY</code>)
                  </Check>
                  <Check ok={Boolean(st?.serviceRole)}>
                    Server access for background jobs (<code>SUPABASE_SERVICE_ROLE_KEY</code>)
                  </Check>
                  <Check ok={true}>
                    Discovery: OpenStreetMap works without a key
                    {hasKey(["brightdata", "google_places"])
                      ? "; Bright Data / Google Places key added"
                      : ""}
                  </Check>
                  <Check
                    ok={hasKey(["anthropic", "openai_compatible", "gemini"])}
                    to="/admin/lead-intel/providers"
                  >
                    AI provider key for analysis and personalised emails
                  </Check>
                  <Check
                    ok={data.mail.some((g) => g.status === "connected")}
                    to="/admin/lead-intel/mailbox"
                  >
                    Mailbox connected{" "}
                    {data.mail.find((g) => g.is_default)?.email
                      ? `(${data.mail.find((g) => g.is_default)!.email})`
                      : ""}
                  </Check>
                  <Check ok={Boolean(st?.cronSecret)} warn={!st?.cronSecret}>
                    Scheduled worker (<code>CRON_SECRET</code>) — without it, jobs run only while
                    this admin is open
                  </Check>
                  <Check ok={data.lawfulCountries > 0} warn to="/admin/lead-intel/settings">
                    Email lawful basis set for {data.lawfulCountries} countr
                    {data.lawfulCountries === 1 ? "y" : "ies"}
                  </Check>
                  <li className="li-check" data-state="info">
                    <span>
                      Sending mode:{" "}
                      <Badge tone={data.sending.automatic_sending_enabled ? "warn" : "lime"}>
                        {data.sending.automatic_sending_enabled
                          ? "Automatic sending on"
                          : "Draft-only"}
                      </Badge>
                    </span>
                  </li>
                </ul>
              </section>
              <section className="ad-card" aria-labelledby="li-searches">
                <div className="ad-card-head">
                  <h2 id="li-searches">Recent searches</h2>
                  <Link to="/admin/lead-intel/discovery" className="ad-link">
                    All
                  </Link>
                </div>
                {data.searches.length ? (
                  <ul className="ad-list">
                    {data.searches.map((s) => (
                      <li key={s.id}>
                        <span>
                          <strong>{s.name || "Untitled search"}</strong>
                          <small>{fmtDate(s.created_at, true)}</small>
                        </span>
                        <span>
                          <Badge
                            tone={
                              s.status === "completed"
                                ? "lime"
                                : s.status === "failed"
                                  ? "danger"
                                  : s.status === "running"
                                    ? "info"
                                    : "muted"
                            }
                          >
                            {s.status}
                          </Badge>
                          <small>
                            {s.new_count}/{s.target_count} new · {s.qualified_count} qualified
                          </small>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    title="No searches yet"
                    body="Start a discovery to find independent businesses in your target cities."
                  />
                )}
                <p className="ad-small ad-muted li-mt">
                  Queue: {data.queue} job(s) waiting or running
                  {data.failedJobs ? ` · ${data.failedJobs} failed` : ""}.{" "}
                  <Link to="/admin/lead-intel/automation" className="ad-link">
                    View jobs
                  </Link>
                </p>
              </section>
            </div>
          </>
        )
      )}
    </>
  );
}
