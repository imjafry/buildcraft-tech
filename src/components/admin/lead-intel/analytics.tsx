import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { WEBSITE_STATUS_LABEL, countryByCode, industryById } from "@/lib/lead-intel/constants";
import { db, friendlyError } from "../session";
import { EmptyState, ErrorNote, PageHeader, SkeletonRows, fmtMoney } from "../ui";
import { pct } from "./shared";

const RANGES = [
  { id: "7", label: "7 days" },
  { id: "30", label: "30 days" },
  { id: "90", label: "90 days" },
  { id: "all", label: "All time" },
];

function count<T>(rows: T[], key: (r: T) => string) {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1);
  return [...m.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

function Chart({ data, label }: { data: { name: string; value: number }[]; label: string }) {
  if (!data.length) return <p className="ad-muted">No data in this period.</p>;
  return (
    <div
      className="li-chart"
      role="img"
      aria-label={`${label}: ${data.map((d) => `${d.name} ${d.value}`).join(", ")}`}
    >
      <ResponsiveContainer width="100%" height={Math.max(160, data.length * 30)}>
        <BarChart
          data={data.slice(0, 12)}
          layout="vertical"
          margin={{ left: 8, right: 24, top: 4, bottom: 4 }}
        >
          <CartesianGrid horizontal={false} stroke="var(--border-soft)" />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fill: "var(--faint)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={150}
            tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "var(--raised)" }}
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              color: "var(--foreground)",
            }}
          />
          <Bar
            dataKey="value"
            name="Leads"
            fill="var(--primary)"
            radius={[0, 4, 4, 0]}
            barSize={16}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AnalyticsPage() {
  const [range, setRange] = useState("30");
  const since =
    range === "all" ? null : new Date(Date.now() - Number(range) * 86_400_000).toISOString();
  const q = useQuery({
    queryKey: ["li", "analytics", range],
    queryFn: async () => {
      const s = db();
      let b = s
        .from("li_businesses")
        .select(
          "country_code,industry,website_status,score,email_status,whatsapp_status,lead_status,outreach_status,created_at",
        )
        .limit(10000);
      let m = s.from("li_messages").select("status,kind,sent_at,created_at").limit(10000);
      let u = s
        .from("li_provider_usage")
        .select("provider_id,key_id,outcome,estimated_cost,units,latency_ms,created_at")
        .limit(20000);
      if (since) {
        b = b.gte("created_at", since);
        m = m.gte("created_at", since);
        u = u.gte("created_at", since);
      }
      const [bb, mm, uu, keys, wa] = await Promise.all([
        b,
        m,
        u,
        s.from("li_api_keys").select("id,label,provider_id"),
        s.from("li_whatsapp_proposals").select("status,contacted_at"),
      ]);
      const err = [bb, mm, uu].find((r) => r.error)?.error;
      if (err) throw new Error(friendlyError(err));
      return {
        biz: bb.data ?? [],
        msgs: mm.data ?? [],
        usage: uu.data ?? [],
        keys: keys.data ?? [],
        wa: wa.data ?? [],
      };
    },
  });
  const a = useMemo(() => {
    if (!q.data) return null;
    const { biz, msgs, usage, keys } = q.data;
    const scored = biz.filter((x) => x.score !== null);
    const verified = biz.filter((x) => ["verified", "qualified"].includes(x.lead_status));
    const providers = new Map<
      string,
      { calls: number; ok: number; rate: number; cost: number; latency: number }
    >();
    const perKey = new Map<string, { calls: number; ok: number; errors: number; cost: number }>();
    for (const r of usage) {
      const p = providers.get(r.provider_id) ?? { calls: 0, ok: 0, rate: 0, cost: 0, latency: 0 };
      p.calls++;
      if (r.outcome === "success") p.ok++;
      if (r.outcome === "rate_limited") p.rate++;
      p.cost += Number(r.estimated_cost);
      p.latency += r.latency_ms ?? 0;
      providers.set(r.provider_id, p);
      const k = r.key_id ?? `${r.provider_id}:keyless`;
      const kk = perKey.get(k) ?? { calls: 0, ok: 0, errors: 0, cost: 0 };
      kk.calls++;
      if (r.outcome === "success") kk.ok++;
      else kk.errors++;
      kk.cost += Number(r.estimated_cost);
      perKey.set(k, kk);
    }
    const sent = msgs.filter((x) => x.status === "sent");
    return {
      total: biz.length,
      byCountry: count(biz, (x) => countryByCode(x.country_code)?.name ?? x.country_code),
      byIndustry: count(biz, (x) => industryById(x.industry)?.label ?? x.industry),
      byProblem: count(
        biz.filter((x) => x.website_status !== "unknown"),
        (x) => WEBSITE_STATUS_LABEL[x.website_status] ?? x.website_status,
      ),
      byScore: ["0–59", "60–74", "75–89", "90–100"].map((name, i) => ({
        name,
        value: scored.filter((x) =>
          i === 0
            ? x.score! < 60
            : i === 1
              ? x.score! >= 60 && x.score! < 75
              : i === 2
                ? x.score! >= 75 && x.score! < 90
                : x.score! >= 90,
        ).length,
      })),
      avgScore: scored.length
        ? Math.round(scored.reduce((n, x) => n + x.score!, 0) / scored.length)
        : null,
      verified: verified.length,
      emailRate: pct(biz.filter((x) => x.email_status === "verified").length, biz.length),
      waRate: pct(biz.filter((x) => x.whatsapp_status === "verified").length, biz.length),
      drafted:
        msgs.filter((x) => ["draft", "approved", "scheduled"].includes(x.status)).length +
        sent.length,
      sent: sent.length,
      initialSent: sent.filter((x) => x.kind === "initial").length,
      failed: msgs.filter((x) => x.status === "failed").length,
      replies: biz.filter((x) =>
        ["replied", "interested", "meeting", "converted"].includes(x.outreach_status),
      ).length,
      positive: biz.filter((x) =>
        ["interested", "meeting", "converted"].includes(x.outreach_status),
      ).length,
      meetings: biz.filter((x) => ["meeting", "converted"].includes(x.outreach_status)).length,
      converted: biz.filter((x) => x.outreach_status === "converted").length,
      waManual: q.data.wa.filter((w) => w.status === "contacted_manually").length,
      cost: [...providers.values()].reduce((n, p) => n + p.cost, 0),
      providers: [...providers.entries()].map(([id, p]) => ({ id, ...p })),
      perKey: [...perKey.entries()].map(([id, k]) => ({
        id,
        label:
          keys.find((x) => x.id === id)?.label ??
          (id.endsWith(":keyless") ? "No key (public API)" : "Deleted key"),
        provider: keys.find((x) => x.id === id)?.provider_id ?? id.split(":")[0],
        ...k,
      })),
    };
  }, [q.data]);
  return (
    <>
      <PageHeader
        title="Lead analytics"
        description="Counted from recorded data. A draft is not counted as sent; an opened WhatsApp link is not counted as delivered. Costs are estimates from the per-request prices you configured."
        actions={
          <div className="ad-segmented" role="tablist" aria-label="Date range">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                role="tab"
                aria-selected={range === r.id}
                onClick={() => setRange(r.id)}
              >
                {r.label}
              </button>
            ))}
          </div>
        }
      />
      {q.isLoading ? (
        <SkeletonRows rows={6} />
      ) : q.error ? (
        <ErrorNote error={(q.error as Error).message} />
      ) : !a?.total && !a?.sent ? (
        <EmptyState
          title="No data in this period"
          body="Run a discovery to start collecting leads."
        />
      ) : (
        a && (
          <>
            <div className="ad-kpis">
              <div className="ad-kpi">
                <span>Leads discovered</span>
                <strong>{a.total}</strong>
                <small>
                  {a.verified} verified · average score {a.avgScore ?? "—"}
                </small>
              </div>
              <div className="ad-kpi">
                <span>Verification success</span>
                <strong>{pct(a.verified, a.total)}</strong>
                <small>
                  Email {a.emailRate} · WhatsApp {a.waRate}
                </small>
              </div>
              <div className="ad-kpi">
                <span>Emails drafted</span>
                <strong>{a.drafted}</strong>
                <small>Includes ones later sent</small>
              </div>
              <div className="ad-kpi">
                <span>Emails sent</span>
                <strong>{a.sent}</strong>
                <small>
                  {a.initialSent} first contacts · {a.failed} delivery failures
                </small>
              </div>
              <div className="ad-kpi">
                <span>Replies</span>
                <strong>{a.replies}</strong>
                <small>
                  {pct(a.replies, a.initialSent)} of first contacts · {a.positive} positive
                </small>
              </div>
              <div className="ad-kpi">
                <span>Meetings / converted</span>
                <strong>
                  {a.meetings} / {a.converted}
                </strong>
                <small>As marked by you</small>
              </div>
              <div className="ad-kpi">
                <span>WhatsApp sent manually</span>
                <strong>{a.waManual}</strong>
                <small>Marked by you</small>
              </div>
              <div className="ad-kpi">
                <span>Estimated provider cost</span>
                <strong>{fmtMoney(a.cost)}</strong>
                <small>Estimate — check provider invoices</small>
              </div>
            </div>
            <div className="ad-dash-grid">
              <section className="ad-card">
                <h2>Leads by country</h2>
                <Chart data={a.byCountry} label="Leads by country" />
              </section>
              <section className="ad-card">
                <h2>Leads by industry</h2>
                <Chart data={a.byIndustry} label="Leads by industry" />
              </section>
              <section className="ad-card">
                <h2>Website problems</h2>
                <Chart data={a.byProblem} label="Website problem distribution" />
              </section>
              <section className="ad-card">
                <h2>Lead score distribution</h2>
                <Chart data={a.byScore} label="Lead score distribution" />
              </section>
              <section className="ad-card ad-span-2">
                <h2>AI provider and API key usage</h2>
                {a.providers.length ? (
                  <div className="ad-table-wrap">
                    <table className="ad-table">
                      <thead>
                        <tr>
                          <th>Provider</th>
                          <th>Key</th>
                          <th>Calls</th>
                          <th>Success</th>
                          <th>Errors</th>
                          <th>Estimated cost</th>
                        </tr>
                      </thead>
                      <tbody>
                        {a.perKey.map((k) => (
                          <tr key={k.id}>
                            <td>{k.provider}</td>
                            <td>{k.label}</td>
                            <td>{k.calls}</td>
                            <td>{pct(k.ok, k.calls)}</td>
                            <td>{k.errors}</td>
                            <td>{fmtMoney(k.cost)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="ad-muted">No provider calls in this period.</p>
                )}
                {a.providers.some((p) => p.rate) && (
                  <p className="ad-small ad-warn-text li-mt">
                    Rate limits hit:{" "}
                    {a.providers
                      .filter((p) => p.rate)
                      .map((p) => `${p.id} (${p.rate})`)
                      .join(", ")}
                    .
                  </p>
                )}
              </section>
            </div>
          </>
        )
      )}
    </>
  );
}
