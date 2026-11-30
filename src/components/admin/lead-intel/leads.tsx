import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDownUp, Download, RefreshCw, Search, Send, Trash2 } from "lucide-react";
import { liExport, liReprocessLead } from "@/lib/lead-intel.functions";
import {
  COUNTRIES,
  INDUSTRIES,
  LEAD_STATUS_LABEL,
  OUTREACH_STATUS_LABEL,
  WEBSITE_STATUS_LABEL,
  countryByCode,
  industryById,
} from "@/lib/lead-intel/constants";
import { db, friendlyError } from "../session";
import {
  Badge,
  Confirm,
  EmptyState,
  ErrorNote,
  PageHeader,
  Pagination,
  SkeletonRows,
  Spinner,
  fmtDate,
} from "../ui";
import { CreateCampaignSheet } from "./campaigns";
import { LEAD_TONE, ScoreBadge, VerifyBadge, WebsiteBadge, downloadBase64 } from "./shared";

const PAGE = 25;
type SortKey = "score" | "name" | "last_activity_at" | "created_at" | "source_confidence";

interface Filters {
  q: string;
  status: string;
  country: string;
  industry: string;
  website: string;
  email: string;
  whatsapp: string;
  outreach: string;
  min: string;
}

const EMPTY: Filters = {
  q: "",
  status: "",
  country: "",
  industry: "",
  website: "",
  email: "",
  whatsapp: "",
  outreach: "",
  min: "",
};

export function useExport() {
  const [busy, setBusy] = useState("");
  const run = async (kind: "qualified" | "whatsapp", format: "csv" | "xlsx", ids?: string[]) => {
    setBusy(`${kind}-${format}`);
    const r = await liExport({ data: { kind, format, ...(ids?.length ? { ids } : {}) } }).catch(
      (e: unknown) => ({ ok: false as const, error: String(e) }),
    );
    setBusy("");
    if (!r.ok) return void toast.error(r.error);
    if (!r.rows)
      return void toast.info(
        kind === "whatsapp"
          ? "No leads with a verified WhatsApp number to export."
          : "No leads to export.",
      );
    downloadBase64(r.filename, r.mime, r.base64);
    toast.success(`Exported ${r.rows} row(s).`);
  };
  return { busy, run };
}

export function LeadsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"all" | "duplicates">("all");
  const [f, setF] = useState<Filters>(EMPTY);
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: "score", asc: false });
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [campaignOpen, setCampaignOpen] = useState(false);
  const exp = useExport();
  const set = (k: keyof Filters, v: string) => {
    setF({ ...f, [k]: v });
    setPage(0);
  };

  const list = useQuery({
    queryKey: ["li", "leads", f, sort, page],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let q = db()
        .from("li_businesses")
        .select(
          "id,name,industry,country_code,city,website_url,website_status,score,email_status,whatsapp_status,outreach_status,lead_status,last_activity_at,source_confidence,primary_email,rejection_reasons",
          { count: "exact" },
        );
      if (f.q.trim()) {
        const term = f.q.trim().replace(/[%,()]/g, " ");
        q = q.or(
          `name.ilike.%${term}%,city.ilike.%${term}%,primary_email.ilike.%${term}%,website_domain.ilike.%${term}%`,
        );
      }
      if (f.status) q = q.eq("lead_status", f.status);
      if (f.country) q = q.eq("country_code", f.country);
      if (f.industry) q = q.eq("industry", f.industry);
      if (f.website) q = q.eq("website_status", f.website);
      if (f.email) q = q.eq("email_status", f.email);
      if (f.whatsapp) q = q.eq("whatsapp_status", f.whatsapp);
      if (f.outreach) q = q.eq("outreach_status", f.outreach);
      if (f.min) q = q.gte("score", Number(f.min));
      const { data, count, error } = await q
        .order(sort.key, { ascending: sort.asc, nullsFirst: false })
        .order("id")
        .range(page * PAGE, page * PAGE + PAGE - 1);
      if (error) throw new Error(friendlyError(error));
      return { rows: data ?? [], total: count ?? 0 };
    },
  });
  const rows = list.data?.rows ?? [];
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };
  const ids = [...selected];

  const reprocess = async (step: "inspect" | "audit" | "score") => {
    const r = await liReprocessLead({ data: { ids, step } });
    if (!r.ok) return void toast.error(r.error);
    toast.success(
      `${r.queued} lead(s) queued for ${step === "inspect" ? "re-inspection" : step === "audit" ? "a new audit" : "re-scoring"}.`,
    );
    void qc.invalidateQueries({ queryKey: ["li"] });
  };
  const exclude = async () => {
    const { data: leads } = await db()
      .from("li_businesses")
      .select("id,website_domain,name")
      .in("id", ids);
    const rowsEx = (leads ?? []).map((l) =>
      l.website_domain
        ? { kind: "domain", value: l.website_domain, reason: "Excluded from leads list" }
        : { kind: "name", value: l.name.toLowerCase(), reason: "Excluded from leads list" },
    );
    if (rowsEx.length)
      await db()
        .from("li_exclusions")
        .upsert(rowsEx, { onConflict: "kind,value", ignoreDuplicates: true });
    const { error } = await db()
      .from("li_businesses")
      .update({ lead_status: "excluded" })
      .in("id", ids);
    if (error) return void toast.error(friendlyError(error));
    toast.success(`${ids.length} lead(s) excluded; future searches will skip them.`);
    setSelected(new Set());
    void qc.invalidateQueries({ queryKey: ["li"] });
  };
  const remove = async () => {
    const { error } = await db().from("li_businesses").delete().in("id", ids);
    if (error) return void toast.error(friendlyError(error));
    toast.success(`${ids.length} lead(s) deleted.`);
    setSelected(new Set());
    void qc.invalidateQueries({ queryKey: ["li"] });
  };

  const SortTh = ({ k, children }: { k: SortKey; children: string }) => (
    <th aria-sort={sort.key === k ? (sort.asc ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => setSort({ key: k, asc: sort.key === k ? !sort.asc : k === "name" })}
      >
        {children} <ArrowDownUp aria-hidden="true" />
      </button>
    </th>
  );

  return (
    <>
      <PageHeader
        title="Leads"
        description="Every lead links to the evidence behind it. Qualified leads have a verified public business email."
        actions={
          <>
            <button
              type="button"
              className="ad-btn"
              onClick={() => void exp.run("qualified", "xlsx")}
              disabled={Boolean(exp.busy)}
            >
              {exp.busy === "qualified-xlsx" ? <Spinner /> : <Download aria-hidden="true" />}{" "}
              Qualified (XLSX)
            </button>
            <button
              type="button"
              className="ad-btn"
              onClick={() => void exp.run("qualified", "csv")}
              disabled={Boolean(exp.busy)}
            >
              CSV
            </button>
            <button
              type="button"
              className="ad-btn"
              onClick={() => void exp.run("whatsapp", "xlsx")}
              disabled={Boolean(exp.busy)}
            >
              {exp.busy === "whatsapp-xlsx" ? <Spinner /> : <Download aria-hidden="true" />}{" "}
              WhatsApp (XLSX)
            </button>
            <button
              type="button"
              className="ad-btn"
              onClick={() => void exp.run("whatsapp", "csv")}
              disabled={Boolean(exp.busy)}
            >
              CSV
            </button>
          </>
        }
      />
      <div className="ad-segmented ad-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "all"}
          onClick={() => setTab("all")}
        >
          All leads <small>{list.data?.total ?? ""}</small>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "duplicates"}
          onClick={() => setTab("duplicates")}
        >
          Possible duplicates
        </button>
      </div>
      {tab === "duplicates" ? (
        <Duplicates />
      ) : (
        <>
          <div className="ad-toolbar">
            <label className="ad-search">
              <Search aria-hidden="true" />
              <input
                type="search"
                placeholder="Search name, city, email or domain"
                value={f.q}
                onChange={(e) => set("q", e.target.value)}
                aria-label="Search leads"
              />
            </label>
            <select
              aria-label="Lead status"
              value={f.status}
              onChange={(e) => set("status", e.target.value)}
            >
              <option value="">All statuses</option>
              {Object.entries(LEAD_STATUS_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <select
              aria-label="Country"
              value={f.country}
              onChange={(e) => set("country", e.target.value)}
            >
              <option value="">All countries</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Industry"
              value={f.industry}
              onChange={(e) => set("industry", e.target.value)}
            >
              <option value="">All industries</option>
              {INDUSTRIES.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Website status"
              value={f.website}
              onChange={(e) => set("website", e.target.value)}
            >
              <option value="">Any website</option>
              {Object.entries(WEBSITE_STATUS_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <select
              aria-label="Email"
              value={f.email}
              onChange={(e) => set("email", e.target.value)}
            >
              <option value="">Any email</option>
              <option value="verified">Verified email</option>
              <option value="unverified">Unverified email</option>
              <option value="none">No email</option>
            </select>
            <select
              aria-label="WhatsApp"
              value={f.whatsapp}
              onChange={(e) => set("whatsapp", e.target.value)}
            >
              <option value="">Any WhatsApp</option>
              <option value="verified">Verified WhatsApp</option>
              <option value="phone_only">Phone only</option>
            </select>
            <select
              aria-label="Outreach"
              value={f.outreach}
              onChange={(e) => set("outreach", e.target.value)}
            >
              <option value="">Any outreach</option>
              {Object.entries(OUTREACH_STATUS_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <input
              aria-label="Minimum score"
              type="number"
              min={0}
              max={100}
              placeholder="Min score"
              value={f.min}
              onChange={(e) => set("min", e.target.value)}
              className="li-num"
            />
            {JSON.stringify(f) !== JSON.stringify(EMPTY) && (
              <button
                type="button"
                className="ad-btn ad-btn-ghost ad-btn-sm"
                onClick={() => setF(EMPTY)}
              >
                Clear filters
              </button>
            )}
          </div>
          {selected.size > 0 && (
            <div className="ad-bulk" role="region" aria-label="Bulk actions">
              <span>{selected.size} selected</span>
              <button
                type="button"
                className="ad-btn ad-btn-sm"
                onClick={() => setCampaignOpen(true)}
              >
                <Send aria-hidden="true" /> Add to campaign
              </button>
              <button
                type="button"
                className="ad-btn ad-btn-sm"
                onClick={() => void reprocess("inspect")}
              >
                <RefreshCw aria-hidden="true" /> Re-inspect
              </button>
              <button
                type="button"
                className="ad-btn ad-btn-sm"
                onClick={() => void reprocess("score")}
              >
                Re-score
              </button>
              <button
                type="button"
                className="ad-btn ad-btn-sm"
                onClick={() => void exp.run("qualified", "xlsx", ids)}
              >
                Export XLSX
              </button>
              <button
                type="button"
                className="ad-btn ad-btn-sm"
                onClick={() => void exp.run("qualified", "csv", ids)}
              >
                Export CSV
              </button>
              <Confirm
                trigger={
                  <button type="button" className="ad-btn ad-btn-sm">
                    Exclude
                  </button>
                }
                title={`Exclude ${selected.size} lead(s)?`}
                body="They are marked excluded and their domains or names are added to the exclusion list so future searches skip them."
                confirmLabel="Exclude"
                tone="primary"
                onConfirm={exclude}
              />
              <Confirm
                trigger={
                  <button type="button" className="ad-btn ad-btn-sm ad-btn-danger">
                    <Trash2 aria-hidden="true" /> Delete
                  </button>
                }
                title={`Delete ${selected.size} lead(s)?`}
                body="This permanently deletes the leads with their evidence, audits, drafts and history. Sent-email records for these leads are deleted too."
                onConfirm={remove}
              />
              <button
                type="button"
                className="ad-btn ad-btn-ghost ad-btn-sm"
                onClick={() => setSelected(new Set())}
              >
                Clear
              </button>
            </div>
          )}
          {list.isLoading ? (
            <SkeletonRows rows={8} cols={6} />
          ) : list.error ? (
            <ErrorNote error={(list.error as Error).message} />
          ) : rows.length ? (
            <>
              <div className="ad-table-wrap">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th className="ad-col-check">
                        <input
                          type="checkbox"
                          aria-label="Select all on this page"
                          checked={allOnPage}
                          onChange={() => {
                            const next = new Set(selected);
                            for (const r of rows) {
                              if (allOnPage) next.delete(r.id);
                              else next.add(r.id);
                            }
                            setSelected(next);
                          }}
                        />
                      </th>
                      <SortTh k="name">Business</SortTh>
                      <th>Location</th>
                      <th>Website</th>
                      <SortTh k="score">Score</SortTh>
                      <th>Email</th>
                      <th>WhatsApp</th>
                      <th>Status</th>
                      <th>Outreach</th>
                      <SortTh k="source_confidence">Confidence</SortTh>
                      <SortTh k="last_activity_at">Last activity</SortTh>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} data-selected={selected.has(r.id) || undefined}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select ${r.name}`}
                            checked={selected.has(r.id)}
                            onChange={() => toggle(r.id)}
                          />
                        </td>
                        <td>
                          <Link
                            to="/admin/lead-intel/leads/$id"
                            params={{ id: r.id }}
                            className="ad-link"
                          >
                            <strong>{r.name}</strong>
                            <small>{industryById(r.industry)?.label ?? r.industry}</small>
                          </Link>
                        </td>
                        <td>
                          {r.city}
                          <small>{countryByCode(r.country_code)?.name ?? r.country_code}</small>
                        </td>
                        <td>
                          <WebsiteBadge status={r.website_status} />
                        </td>
                        <td>
                          <ScoreBadge score={r.score} />
                        </td>
                        <td>
                          <VerifyBadge status={r.email_status} kind="email" />
                        </td>
                        <td>
                          <VerifyBadge status={r.whatsapp_status} kind="whatsapp" />
                        </td>
                        <td>
                          <Badge tone={LEAD_TONE[r.lead_status] ?? "neutral"}>
                            {LEAD_STATUS_LABEL[r.lead_status] ?? r.lead_status}
                          </Badge>
                          {r.rejection_reasons.length > 0 && (
                            <small title={r.rejection_reasons.join("; ")}>
                              {r.rejection_reasons[0]}
                            </small>
                          )}
                        </td>
                        <td>{OUTREACH_STATUS_LABEL[r.outreach_status] ?? r.outreach_status}</td>
                        <td>{Math.round(Number(r.source_confidence) * 100)}%</td>
                        <td>{fmtDate(r.last_activity_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={page}
                pageSize={PAGE}
                total={list.data?.total ?? 0}
                onPage={setPage}
              />
            </>
          ) : (
            <EmptyState
              title="No leads match"
              body="Start a discovery, or change the filters."
              action={
                <Link to="/admin/lead-intel/discovery" className="ad-btn ad-btn-primary">
                  Start discovery
                </Link>
              }
            />
          )}
        </>
      )}
      <CreateCampaignSheet open={campaignOpen} onOpenChange={setCampaignOpen} businessIds={ids} />
    </>
  );
}

function Duplicates() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["li", "duplicates"],
    queryFn: async () => {
      const { data, error } = await db()
        .from("li_businesses")
        .select(
          "id,name,normalized_name,city,country_code,website_domain,phone,score,lead_status,created_at",
        )
        .order("created_at")
        .limit(5000);
      if (error) throw new Error(friendlyError(error));
      return data ?? [];
    },
  });
  const groups = useMemo(() => {
    const map = new Map<string, NonNullable<typeof q.data>>();
    for (const b of q.data ?? []) {
      const keys = [
        `n:${b.country_code}:${b.city.toLowerCase()}:${b.normalized_name}`,
        b.phone ? `p:${b.phone.replace(/\D/g, "").slice(-9)}` : "",
      ].filter(Boolean);
      for (const k of keys) map.set(k, [...(map.get(k) ?? []), b]);
    }
    const seen = new Set<string>();
    return [...map.values()]
      .filter((g) => g.length > 1)
      .filter((g) => {
        const sig = g
          .map((b) => b.id)
          .sort()
          .join(",");
        if (seen.has(sig)) return false;
        seen.add(sig);
        return true;
      });
  }, [q.data]);
  if (q.isLoading) return <SkeletonRows rows={4} />;
  if (q.error) return <ErrorNote error={(q.error as Error).message} />;
  if (!groups.length)
    return (
      <EmptyState
        title="No possible duplicates"
        body="Leads are de-duplicated by website domain, phone number, and name + city when they are discovered."
      />
    );
  return (
    <div className="li-dupes">
      {groups.map((g, i) => (
        <section key={i} className="ad-card">
          <h2>{g[0]!.name}</h2>
          <ul className="ad-list">
            {g.map((b) => (
              <li key={b.id}>
                <span>
                  <Link to="/admin/lead-intel/leads/$id" params={{ id: b.id }} className="ad-link">
                    <strong>{b.name}</strong>
                  </Link>
                  <small>
                    {b.city} · {b.website_domain || "no website"} · {b.phone || "no phone"} · added{" "}
                    {fmtDate(b.created_at)}
                  </small>
                </span>
                <span className="ad-row">
                  <ScoreBadge score={b.score} />
                  <Confirm
                    trigger={
                      <button type="button" className="ad-btn ad-btn-sm ad-btn-danger">
                        Remove
                      </button>
                    }
                    title={`Remove “${b.name}”?`}
                    body="Deletes this record and everything attached to it. Keep the most complete record."
                    confirmLabel="Remove"
                    onConfirm={async () => {
                      const { error } = await db().from("li_businesses").delete().eq("id", b.id);
                      if (error) toast.error(friendlyError(error));
                      void qc.invalidateQueries({ queryKey: ["li"] });
                    }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
