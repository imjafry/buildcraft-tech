import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  Copy,
  ExternalLink as ExtIcon,
  Mail,
  MessageCircle,
  Pencil,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  liGenerateEmail,
  liGenerateWhatsApp,
  liLeadOutcome,
  liMessageAction,
  liReprocessLead,
  liSaveMessage,
} from "@/lib/lead-intel.functions";
import {
  DEFAULT_IDENTITY,
  DEFAULT_PRICING,
  validateEmail,
  whatsappLink,
  type Identity,
  type Pricing,
} from "@/lib/lead-intel/compose";
import {
  INDUSTRIES,
  LEAD_STATUS_LABEL,
  OUTREACH_STATUS_LABEL,
  countryByCode,
  industryById,
  isEuropean,
} from "@/lib/lead-intel/constants";
import type { Database } from "@/lib/supabase/database.types";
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
import { ExternalLink, LEAD_TONE, ScoreBadge, VerifyBadge, WebsiteBadge, copyText } from "./shared";

type T = Database["public"]["Tables"];
type Business = T["li_businesses"]["Row"];
type Message = T["li_messages"]["Row"];

interface Issue {
  code: string;
  severity: string;
  title: string;
  evidence: string;
  evidence_url: string;
  impact: string;
  recommendation: string;
}

function useLead(id: string) {
  return useQuery({
    queryKey: ["li", "lead", id],
    refetchInterval: 10_000,
    queryFn: async () => {
      const s = db();
      const [b, contacts, evidence, audits, scores, messages, events, wa, followups, settings] =
        await Promise.all([
          s.from("li_businesses").select("*").eq("id", id).maybeSingle(),
          s
            .from("li_contacts")
            .select("*")
            .eq("business_id", id)
            .order("is_primary", { ascending: false }),
          s
            .from("li_evidence")
            .select("*")
            .eq("business_id", id)
            .order("retrieved_at", { ascending: false }),
          s
            .from("li_website_audits")
            .select("*")
            .eq("business_id", id)
            .order("created_at", { ascending: false })
            .limit(10),
          s
            .from("li_lead_scores")
            .select("*")
            .eq("business_id", id)
            .order("created_at", { ascending: false })
            .limit(1),
          s
            .from("li_messages")
            .select("*")
            .eq("business_id", id)
            .order("created_at", { ascending: false }),
          s
            .from("li_lead_events")
            .select("*")
            .eq("business_id", id)
            .order("created_at", { ascending: false })
            .limit(60),
          s.from("li_whatsapp_proposals").select("*").eq("business_id", id).maybeSingle(),
          s
            .from("li_campaign_leads")
            .select("id,campaign_id,status,stopped_reason")
            .eq("business_id", id),
          s.from("li_settings").select("key,value").in("key", ["identity", "pricing"]),
        ]);
      if (b.error) throw new Error(friendlyError(b.error));
      const clIds = (followups.data ?? []).map((c) => c.id);
      const fu = clIds.length
        ? await s.from("li_followups").select("*").in("campaign_lead_id", clIds).order("step")
        : { data: [] };
      const get = <V,>(k: string, d: V) =>
        ({ ...d, ...((settings.data ?? []).find((x) => x.key === k)?.value as object) }) as V;
      return {
        b: b.data,
        contacts: contacts.data ?? [],
        evidence: evidence.data ?? [],
        audits: audits.data ?? [],
        score: scores.data?.[0] ?? null,
        messages: messages.data ?? [],
        events: events.data ?? [],
        wa: wa.data,
        campaignLeads: followups.data ?? [],
        followups: fu.data ?? [],
        identity: get<Identity>("identity", DEFAULT_IDENTITY),
        pricing: get<Pricing>("pricing", DEFAULT_PRICING),
      };
    },
  });
}

export function LeadDetailPage({ id }: { id: string }) {
  const qc = useQueryClient();
  const { data, isLoading, error } = useLead(id);
  const [editOpen, setEditOpen] = useState(false);
  const [auditIdx, setAuditIdx] = useState(0);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["li"] });
  if (isLoading) return <SkeletonRows rows={8} />;
  if (error) return <ErrorNote error={(error as Error).message} />;
  if (!data?.b)
    return (
      <EmptyState
        title="Lead not found"
        action={
          <Link to="/admin/lead-intel/leads" className="ad-btn">
            Back to leads
          </Link>
        }
      />
    );
  const b = data.b;
  const audit = data.audits[auditIdx] ?? null;
  const issues = ((audit?.issues ?? []) as unknown as Issue[]) ?? [];
  const lh = audit?.lighthouse as {
    scores?: Record<string, number | null>;
    lab?: Record<string, { display: string }>;
    field?: Record<string, { p75: number | null; category: string }> | null;
    final_screenshot?: string | null;
    measured_at?: string;
    strategy?: string;
  } | null;
  const breakdown = (data.score?.breakdown ?? []) as {
    label: string;
    points: number;
    weight: number;
    reason: string;
  }[];

  const reprocess = async (step: "inspect" | "audit" | "score") => {
    const r = await liReprocessLead({ data: { ids: [b.id], step } });
    if (!r.ok) return void toast.error(r.error);
    toast.success("Queued. Results appear here when the job runs.");
    refresh();
  };
  const outcome = async (o: string, addToCrm = false) => {
    const r = await liLeadOutcome({ data: { id: b.id, outcome: o as "interested", addToCrm } });
    if (!r.ok) return void toast.error(r.error);
    toast.success(addToCrm ? "Added to the CRM leads list." : "Outreach status updated.");
    refresh();
  };

  return (
    <>
      <PageHeader
        back={
          <Link to="/admin/lead-intel/leads" className="ad-back">
            <ArrowLeft aria-hidden="true" /> Leads
          </Link>
        }
        title={b.name}
        description={
          <>
            <Badge tone={LEAD_TONE[b.lead_status] ?? "neutral"}>
              {LEAD_STATUS_LABEL[b.lead_status]}
            </Badge>
            <WebsiteBadge status={b.website_status} />
            <span>
              {industryById(b.industry)?.label ?? b.industry} · {b.city},{" "}
              {countryByCode(b.country_code)?.name ?? b.country_code}
            </span>
          </>
        }
        actions={
          <>
            <button type="button" className="ad-btn" onClick={() => void reprocess("inspect")}>
              <RefreshCw aria-hidden="true" /> Re-inspect
            </button>
            <button type="button" className="ad-btn" onClick={() => void reprocess("audit")}>
              Re-audit
            </button>
            <button type="button" className="ad-btn" onClick={() => setEditOpen(true)}>
              <Pencil aria-hidden="true" /> Edit
            </button>
          </>
        }
      />
      {b.rejection_reasons.length > 0 && (
        <p className="ad-callout">
          {b.lead_status === "rejected" ? "Not qualified: " : "Note: "}
          {b.rejection_reasons.join(" · ")}
        </p>
      )}
      <div className="ad-detail li-mt">
        <div className="ad-detail-main">
          <section className="ad-card" aria-labelledby="li-biz">
            <h2 id="li-biz">Business details</h2>
            <dl className="ad-dl ad-dl-wide">
              <div>
                <dt>Contact person</dt>
                <dd>{b.contact_person || <span className="ad-muted">Not published</span>}</dd>
              </div>
              <div>
                <dt>Category</dt>
                <dd>{b.category || "—"}</dd>
              </div>
              <div>
                <dt>Address</dt>
                <dd>{b.address || "—"}</dd>
              </div>
              <div>
                <dt>Website</dt>
                <dd>
                  {b.website_url ? (
                    <ExternalLink href={b.website_url} />
                  ) : (
                    <span className="ad-muted">No website listed</span>
                  )}
                  {b.website_platform && (
                    <small className="ad-muted"> · {b.website_platform}</small>
                  )}
                </dd>
              </div>
              <div>
                <dt>Independence</dt>
                <dd>
                  {b.independence}
                  {b.independence_reason && (
                    <small className="ad-muted"> · {b.independence_reason}</small>
                  )}
                </dd>
              </div>
              <div>
                <dt>Activity</dt>
                <dd>{b.activity_status}</dd>
              </div>
              <div>
                <dt>Social</dt>
                <dd>
                  {Object.entries((b.socials ?? {}) as Record<string, string>).map(([k, v]) => (
                    <span key={k} className="li-inline">
                      <ExternalLink href={v}>
                        {k.replace("listed_website", "listed as website")}
                      </ExternalLink>
                    </span>
                  ))}
                  {!Object.keys((b.socials ?? {}) as object).length && "—"}
                </dd>
              </div>
              <div>
                <dt>Discovered via</dt>
                <dd>
                  {b.source_provider} · {fmtDate(b.created_at, true)}
                </dd>
              </div>
              <div>
                <dt>Source confidence</dt>
                <dd>{Math.round(Number(b.source_confidence) * 100)}%</dd>
              </div>
            </dl>
          </section>

          <section className="ad-card" aria-labelledby="li-audit">
            <div className="ad-card-head">
              <h2 id="li-audit">Website audit</h2>
              {data.audits.length > 1 && (
                <select
                  aria-label="Audit history"
                  value={auditIdx}
                  onChange={(e) => setAuditIdx(Number(e.target.value))}
                >
                  {data.audits.map((a, i) => (
                    <option key={a.id} value={i}>
                      {fmtDate(a.created_at, true)}
                      {a.overall_score !== null ? ` · ${a.overall_score}/100` : ""}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {!audit ? (
              <EmptyState
                title="Not audited yet"
                body="The audit runs automatically after inspection."
              />
            ) : (
              <>
                <div className="li-audit-top">
                  <div className="li-meter">
                    <span>Overall quality</span>
                    <strong>{audit.overall_score ?? "n/a"}</strong>
                    <small>
                      {audit.status === "no_website"
                        ? "Not measurable: no website"
                        : audit.overall_score === null
                          ? "Not measured"
                          : "/100 from measured checks"}
                    </small>
                  </div>
                  {["performance", "accessibility", "seo", "best-practices"].map((k) => (
                    <div className="li-meter" key={k}>
                      <span>Lighthouse {k.replace("-", " ")}</span>
                      <strong>{lh?.scores?.[k] ?? "—"}</strong>
                      <small>
                        {lh
                          ? `Measured ${lh.strategy} · ${fmtDate(lh.measured_at)}`
                          : "Not measured"}
                      </small>
                    </div>
                  ))}
                </div>
                {lh?.lab && (
                  <p className="ad-small ad-muted">
                    Lab (Lighthouse):{" "}
                    {Object.entries(lh.lab)
                      .map(([k, v]) => `${k.replace(/-/g, " ")} ${v.display}`)
                      .join(" · ")}
                    {lh.field
                      ? ` · Field (CrUX p75): ${Object.entries(lh.field)
                          .map(
                            ([k, v]) =>
                              `${k.toLowerCase().replace(/_/g, " ")} ${v.p75 ?? "n/a"} (${v.category})`,
                          )
                          .join(" · ")}`
                      : " · No Chrome UX field data for this site"}
                  </p>
                )}
                {typeof (audit.metrics as Record<string, unknown>)["lighthouse_note"] ===
                  "string" && (
                  <p className="ad-small ad-warn-text">
                    {String((audit.metrics as Record<string, unknown>)["lighthouse_note"])}
                  </p>
                )}
                {lh?.final_screenshot && (
                  <img
                    src={lh.final_screenshot}
                    alt={`Screenshot of ${b.name}'s homepage captured by PageSpeed Insights`}
                    className="li-shot"
                    loading="lazy"
                  />
                )}
                <h3 className="ad-subhead">Issues found ({issues.length})</h3>
                {issues.length ? (
                  <ul className="li-issues">
                    {issues.map((i, n) => (
                      <li key={n} data-sev={i.severity}>
                        <div className="ad-row">
                          <Badge
                            tone={
                              i.severity === "high"
                                ? "danger"
                                : i.severity === "medium"
                                  ? "warn"
                                  : "muted"
                            }
                          >
                            {i.severity}
                          </Badge>
                          <strong>{i.title}</strong>
                        </div>
                        <p>
                          {i.evidence}{" "}
                          {i.evidence_url && (
                            <ExternalLink href={i.evidence_url}>source</ExternalLink>
                          )}
                        </p>
                        <p className="ad-muted ad-small">
                          Impact: {i.impact} Recommendation: {i.recommendation}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="ad-muted">No measurable problems found.</p>
                )}
                {audit.business_impact && (
                  <>
                    <h3 className="ad-subhead">Business impact</h3>
                    <p>{audit.business_impact}</p>
                  </>
                )}
                {audit.recommendations.length > 0 && (
                  <>
                    <h3 className="ad-subhead">Recommended improvements</h3>
                    <ul className="li-bullets">
                      {audit.recommendations.map((r, n) => (
                        <li key={n}>{r}</li>
                      ))}
                    </ul>
                  </>
                )}
                {audit.redesign_direction && (
                  <>
                    <h3 className="ad-subhead">Suggested redesign direction</h3>
                    <p>{audit.redesign_direction}</p>
                  </>
                )}
                <p className="ad-small ad-muted li-mt">
                  Written by:{" "}
                  {audit.ai_provider === "rules"
                    ? "rule-based summary (no AI provider was available)"
                    : audit.ai_provider}
                  . Issues and scores come only from measured checks.
                </p>
              </>
            )}
          </section>

          <section className="ad-card" aria-labelledby="li-score">
            <div className="ad-card-head">
              <h2 id="li-score">Lead score</h2>
              <ScoreBadge score={b.score} />
            </div>
            {data.score ? (
              <>
                <p className="ad-muted li-mb">
                  {data.score.category} · calculated {fmtDate(data.score.created_at, true)}
                </p>
                <ul className="li-breakdown">
                  {breakdown.map((c) => (
                    <li key={c.label}>
                      <div className="ad-row">
                        <strong>{c.label}</strong>
                        <span className="ad-spacer" />
                        <span>
                          {c.points} / {c.weight}
                        </span>
                      </div>
                      <div className="li-progress">
                        <i style={{ width: `${c.weight ? (c.points / c.weight) * 100 : 0}%` }} />
                      </div>
                      <small>{c.reason}</small>
                    </li>
                  ))}
                </ul>
                {data.score.explanation
                  .filter((e) => e.startsWith("Capped"))
                  .map((e) => (
                    <p key={e} className="ad-callout">
                      {e}
                    </p>
                  ))}
              </>
            ) : (
              <EmptyState title="Not scored yet" />
            )}
          </section>

          {(b.opportunity_summary || b.outreach_angle) && (
            <section className="ad-card" aria-labelledby="li-opp">
              <h2 id="li-opp">
                <Sparkles aria-hidden="true" /> Redesign opportunity
              </h2>
              {b.opportunity_summary && <p>{b.opportunity_summary}</p>}
              {b.outreach_angle && (
                <p className="ad-muted li-mt">Outreach angle: {b.outreach_angle}</p>
              )}
            </section>
          )}

          <EmailComposer
            lead={b}
            messages={data.messages}
            identity={data.identity}
            pricing={data.pricing}
            onChange={refresh}
          />

          {b.whatsapp_status === "verified" && (
            <WhatsAppCard
              lead={b}
              proposal={data.wa}
              evidence={data.evidence.filter((e) => e.claim === "whatsapp")}
              onChange={refresh}
            />
          )}

          <section className="ad-card" aria-labelledby="li-ev">
            <h2 id="li-ev">Source evidence ({data.evidence.length})</h2>
            {data.evidence.length ? (
              <div className="ad-table-wrap">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th>Claim</th>
                      <th>Evidence</th>
                      <th>Source</th>
                      <th>Status</th>
                      <th>Confidence</th>
                      <th>Retrieved</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.evidence.map((e) => (
                      <tr key={e.id}>
                        <td>{e.claim.replace("_", " ")}</td>
                        <td>
                          <span className="ad-clamp" title={e.summary}>
                            {e.summary}
                          </span>
                        </td>
                        <td>
                          <ExternalLink href={e.source_url}>
                            {e.source_type.replace("_", " ")}
                          </ExternalLink>
                        </td>
                        <td>
                          <Badge
                            tone={
                              e.verification_status === "verified"
                                ? "lime"
                                : e.verification_status === "rejected"
                                  ? "danger"
                                  : "muted"
                            }
                          >
                            {e.verification_status}
                          </Badge>
                        </td>
                        <td>{Math.round(Number(e.confidence) * 100)}%</td>
                        <td>{fmtDate(e.retrieved_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No evidence recorded" />
            )}
          </section>

          <section className="ad-card" aria-labelledby="li-hist">
            <h2 id="li-hist">Outreach and follow-up history</h2>
            {data.messages.filter((m) => m.status === "sent").length === 0 &&
            data.followups.length === 0 ? (
              <p className="ad-muted">Nothing sent yet. Drafts are not counted as sent.</p>
            ) : (
              <ul className="ad-list">
                {data.messages
                  .filter((m) => ["sent", "failed"].includes(m.status))
                  .map((m) => (
                    <li key={m.id}>
                      <span>
                        <strong>{m.subject}</strong>
                        <small>
                          {m.kind.replace("_", " ")} → {m.to_email}
                          {m.smtp_response ? ` · server: ${m.smtp_response.slice(0, 40)}` : ""}
                        </small>
                      </span>
                      <span>
                        <Badge tone={m.status === "sent" ? "lime" : "danger"}>{m.status}</Badge>
                        <small>{fmtDate(m.sent_at ?? m.updated_at, true)}</small>
                      </span>
                    </li>
                  ))}
                {data.followups.map((f) => (
                  <li key={f.id}>
                    <span>
                      <strong>Follow-up #{f.step}</strong>
                      <small>{f.cancelled_reason || `Due ${fmtDate(f.due_at, true)}`}</small>
                    </span>
                    <Badge
                      tone={
                        f.status === "cancelled" ? "muted" : f.status === "sent" ? "lime" : "info"
                      }
                    >
                      {f.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="ad-card" aria-labelledby="li-tl">
            <h2 id="li-tl">Activity</h2>
            <ol className="ad-timeline">
              {data.events.map((e) => (
                <li key={e.id}>
                  <strong>{e.kind.replace(/_/g, " ")}</strong>
                  <p>{e.message}</p>
                  <small>{fmtDate(e.created_at, true)}</small>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <aside className="ad-detail-side">
          <section className="ad-card" aria-labelledby="li-contacts">
            <h2 id="li-contacts">Contact information</h2>
            <ul className="li-contacts">
              {data.contacts.map((c) => {
                const d = (c.verification_detail ?? {}) as {
                  source_url?: string;
                  check?: { reasons?: string[]; mx?: string[] };
                };
                return (
                  <li key={c.id}>
                    <div className="ad-row">
                      <span className="li-kind">{c.kind}</span>
                      <strong className="li-break">{c.value}</strong>
                      {c.is_primary && <Badge tone="info">primary</Badge>}
                    </div>
                    <div className="ad-row">
                      <VerifyBadge
                        status={c.verification_status === "failed" ? "none" : c.verification_status}
                        kind={c.kind === "whatsapp" ? "whatsapp" : "email"}
                      />
                      {d.source_url && <ExternalLink href={d.source_url}>source</ExternalLink>}
                    </div>
                    {c.kind === "email" && d.check?.reasons?.length ? (
                      <small className="ad-muted">{d.check.reasons.join(", ")}</small>
                    ) : null}
                  </li>
                );
              })}
              {!data.contacts.length && (
                <li className="ad-muted">No public contact details found.</li>
              )}
              {b.phone && b.whatsapp_status !== "verified" && (
                <li className="ad-small ad-muted">Phone only — WhatsApp not verified.</li>
              )}
            </ul>
          </section>
          <section className="ad-card" aria-labelledby="li-status">
            <h2 id="li-status">Outreach status</h2>
            <div className="ad-field">
              <label htmlFor="li-outcome">Status</label>
              <select
                id="li-outcome"
                value={b.outreach_status}
                onChange={(e) => void outcome(e.target.value)}
              >
                {Object.entries(OUTREACH_STATUS_LABEL)
                  .filter(
                    ([v]) =>
                      !["unsubscribed", "bounced", "drafted"].includes(v) ||
                      v === b.outreach_status,
                  )
                  .map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
              </select>
              <p className="ad-hint">
                Marking “Not interested” adds the email to the suppression list and stops
                follow-ups.
              </p>
            </div>
            {b.crm_lead_id ? (
              <Link
                to="/admin/leads"
                search={{ edit: b.crm_lead_id }}
                className="ad-btn ad-btn-block"
              >
                Open in CRM
              </Link>
            ) : (
              <button
                type="button"
                className="ad-btn ad-btn-block"
                onClick={() =>
                  void outcome(
                    b.outreach_status === "none" ? "interested" : b.outreach_status,
                    true,
                  )
                }
              >
                Add to CRM leads
              </button>
            )}
          </section>
          <NotesCard lead={b} onChange={refresh} />
        </aside>
      </div>
      <EditLeadSheet open={editOpen} onOpenChange={setEditOpen} lead={b} onSaved={refresh} />
    </>
  );
}

// --------------------------------------------------------------- email composer
function EmailComposer({
  lead,
  messages,
  identity,
  pricing,
  onChange,
}: {
  lead: Business;
  messages: Message[];
  identity: Identity;
  pricing: Pricing;
  onChange: () => void;
}) {
  const editable = messages.filter((m) => !["cancelled"].includes(m.status));
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = editable.find((m) => m.id === activeId) ?? editable[0] ?? null;
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState("");
  const [when, setWhen] = useState("");
  useEffect(() => {
    setSubject(active?.subject ?? "");
    setBody(active?.body ?? "");
  }, [active?.id, active?.updated_at]); // eslint-disable-line react-hooks/exhaustive-deps
  const band = isEuropean(lead.country_code) ? pricing.europe : pricing.other;
  const live = useMemo(
    () =>
      active
        ? validateEmail(
            { subject, body, kind: active.kind },
            { id: identity, band, websiteStatus: lead.website_status, businessName: lead.name },
          )
        : null,
    [active, subject, body, identity, band, lead.website_status, lead.name],
  );
  const dirty = active && (subject !== active.subject || body !== active.body);
  const locked = active ? ["sent", "sending"].includes(active.status) : false;

  const call = async (
    label: string,
    fn: () => Promise<{ ok: boolean; error?: string; message?: string }>,
  ) => {
    setBusy(label);
    const r: { ok: boolean; error?: string; message?: string } = await fn().catch((e: unknown) => ({
      ok: false,
      error: String(e),
    }));
    setBusy("");
    if (!r.ok) toast.error(r.error ?? "Failed.");
    else if (r.message) toast.success(r.message);
    onChange();
    return r.ok;
  };
  const save = () =>
    call("save", async () => {
      const r = await liSaveMessage({ data: { id: active!.id, subject, body } });
      return r.ok
        ? {
            ok: true,
            message: `Saved.${r.validation.ok ? "" : " Content check: " + r.validation.errors.join(" ")} ${r.mailbox}`,
          }
        : r;
    });
  const action = (
    a: "approve" | "unapprove" | "mail_draft" | "send_now" | "send_test" | "cancel" | "schedule",
  ) =>
    call(a, async () => {
      if (dirty) {
        const s = await liSaveMessage({ data: { id: active!.id, subject, body } });
        if (!s.ok) return s;
      }
      return liMessageAction({
        data: {
          id: active!.id,
          action: a,
          ...(a === "schedule" && when ? { scheduled_for: new Date(when).toISOString() } : {}),
        },
      });
    });

  return (
    <section className="ad-card" aria-labelledby="li-email">
      <div className="ad-card-head">
        <h2 id="li-email">
          <Mail aria-hidden="true" /> Personalised email
        </h2>
        <div className="ad-row">
          {editable.length > 1 && (
            <select
              aria-label="Message"
              value={active?.id ?? ""}
              onChange={(e) => setActiveId(e.target.value)}
            >
              {editable.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.kind.replace("_", " ")} · {m.status}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="ad-btn ad-btn-sm"
            disabled={Boolean(busy) || lead.email_status !== "verified"}
            title={lead.email_status !== "verified" ? "Needs a verified email address" : undefined}
            onClick={() =>
              void call("gen", async () => {
                const r = await liGenerateEmail({ data: { business_id: lead.id, force: true } });
                if (r.ok) setActiveId(r.id);
                return r.ok ? { ok: true, message: "Draft generated." } : r;
              })
            }
          >
            {busy === "gen" ? <Spinner /> : <Sparkles aria-hidden="true" />}{" "}
            {active ? "Regenerate" : "Generate email"}
          </button>
        </div>
      </div>
      {lead.email_status !== "verified" ? (
        <p className="ad-muted">No verified public email — this lead cannot be emailed.</p>
      ) : !active ? (
        <EmptyState
          title="No draft yet"
          body="Generate a personalised email from the verified audit findings. Mandatory content (introduction, links, offer, pricing, opt-out) is added automatically."
        />
      ) : (
        <>
          <div className="ad-row li-mb">
            <Badge
              tone={
                active.status === "sent"
                  ? "lime"
                  : active.status === "approved"
                    ? "info"
                    : active.status === "failed"
                      ? "danger"
                      : "muted"
              }
            >
              {active.status}
            </Badge>
            <span className="ad-small ad-muted">
              To {active.to_email} · {active.ai_provider || "manual"}
              {active.edited_by_admin ? " · edited by you" : ""}
              {active.draft_uid ? " · saved in mailbox Drafts" : ""}
              {active.scheduled_for ? ` · scheduled ${fmtDate(active.scheduled_for, true)}` : ""}
            </span>
          </div>
          <div className="ad-field">
            <label htmlFor="li-subj">Subject</label>
            <input
              id="li-subj"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              disabled={locked}
              maxLength={200}
            />
          </div>
          <div className="ad-field">
            <label htmlFor="li-body">Body</label>
            <textarea
              id="li-body"
              rows={18}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              disabled={locked}
              className="li-mono"
            />
          </div>
          {live && (live.errors.length > 0 || live.warnings.length > 0) && (
            <div className="li-validation" role="status">
              {live.errors.map((e) => (
                <p key={e} className="ad-field-error">
                  ✕ {e}
                </p>
              ))}
              {live.warnings.map((w) => (
                <p key={w} className="ad-warn-text ad-small">
                  ! {w}
                </p>
              ))}
            </div>
          )}
          {live?.ok && !live.warnings.length && (
            <p className="ad-ok-text ad-small li-mb">✓ All mandatory content present.</p>
          )}
          {active.error && <p className="ad-error">{active.error}</p>}
          {!locked && (
            <div className="ad-form-foot">
              <button
                type="button"
                className="ad-btn"
                disabled={!dirty || Boolean(busy)}
                onClick={() => void save()}
              >
                {busy === "save" && <Spinner />} Save draft
              </button>
              <button
                type="button"
                className="ad-btn"
                disabled={Boolean(busy)}
                onClick={() => void action("mail_draft")}
              >
                {busy === "mail_draft" && <Spinner />}{" "}
                {active.draft_uid ? "Update mailbox draft" : "Save to mailbox Drafts"}
              </button>
              <button
                type="button"
                className="ad-btn"
                disabled={Boolean(busy)}
                onClick={() => void action("send_test")}
              >
                {busy === "send_test" && <Spinner />} Send test to me
              </button>
              {active.status === "approved" || active.status === "scheduled" ? (
                <button
                  type="button"
                  className="ad-btn"
                  disabled={Boolean(busy)}
                  onClick={() => void action("unapprove")}
                >
                  Unapprove
                </button>
              ) : (
                <button
                  type="button"
                  className="ad-btn"
                  disabled={Boolean(busy) || !live?.ok}
                  onClick={() => void action("approve")}
                >
                  Approve
                </button>
              )}
              <span className="ad-spacer" />
              <input
                type="datetime-local"
                aria-label="Schedule time"
                value={when}
                onChange={(e) => setWhen(e.target.value)}
              />
              <button
                type="button"
                className="ad-btn"
                disabled={!when || Boolean(busy) || !live?.ok}
                onClick={() => void action("schedule")}
              >
                Schedule
              </button>
              <Confirm
                trigger={
                  <button
                    type="button"
                    className="ad-btn ad-btn-primary"
                    disabled={Boolean(busy) || !live?.ok}
                  >
                    {busy === "send_now" && <Spinner />} Send now
                  </button>
                }
                title={`Send this email to ${active.to_email}?`}
                body="It is sent from your connected mailbox immediately and a copy is saved in its Sent folder. Suppression, verification and your country lawful-basis rules are checked first; it is recorded as sent only if the mail server accepts it."
                confirmLabel="Send email"
                tone="primary"
                onConfirm={async () => void (await action("send_now"))}
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}

// --------------------------------------------------------------- WhatsApp
function WhatsAppCard({
  lead,
  proposal,
  evidence,
  onChange,
}: {
  lead: Business;
  proposal: T["li_whatsapp_proposals"]["Row"] | null;
  evidence: T["li_evidence"]["Row"][];
  onChange: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState(proposal?.message ?? "");
  useEffect(() => setText(proposal?.message ?? ""), [proposal?.message]);
  const gen = async () => {
    setBusy(true);
    const r = await liGenerateWhatsApp({ data: { business_id: lead.id } }).catch((e: unknown) => ({
      ok: false as const,
      error: String(e),
    }));
    setBusy(false);
    if (!r.ok) return void toast.error(r.error);
    onChange();
  };
  const mark = async (status: "link_opened" | "contacted_manually") => {
    if (!proposal) return;
    const patch =
      status === "link_opened"
        ? { status, link_opened_at: new Date().toISOString() }
        : { status, contacted_at: new Date().toISOString() };
    const { error } = await db()
      .from("li_whatsapp_proposals")
      .update({ ...patch, message: text })
      .eq("id", proposal.id);
    if (error) return void toast.error(friendlyError(error));
    if (status === "contacted_manually") {
      await db().from("li_lead_events").insert({
        business_id: lead.id,
        kind: "whatsapp_manual",
        message: "You marked the WhatsApp message as sent manually.",
      });
      if (lead.outreach_status === "none" || lead.outreach_status === "drafted")
        await db().from("li_businesses").update({ outreach_status: "contacted" }).eq("id", lead.id);
    }
    onChange();
  };
  return (
    <section className="ad-card" aria-labelledby="li-wa">
      <div className="ad-card-head">
        <h2 id="li-wa">
          <MessageCircle aria-hidden="true" /> WhatsApp proposal
        </h2>
        <button
          type="button"
          className="ad-btn ad-btn-sm"
          onClick={() => void gen()}
          disabled={busy}
        >
          {busy ? <Spinner /> : <Sparkles aria-hidden="true" />}{" "}
          {proposal ? "Regenerate" : "Generate"}
        </button>
      </div>
      <p className="ad-small">
        Verified number <strong>{lead.whatsapp_number}</strong> —{" "}
        {evidence.map((e) => (
          <ExternalLink key={e.id} href={e.source_url}>
            {e.summary.slice(0, 80)}
          </ExternalLink>
        ))}
      </p>
      {proposal ? (
        <>
          <textarea
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="WhatsApp message"
            className="li-mono li-mt"
          />
          <div className="ad-form-foot">
            <button type="button" className="ad-btn" onClick={() => void copyText(text)}>
              <Copy aria-hidden="true" /> Copy
            </button>
            <a
              className="ad-btn"
              href={whatsappLink(proposal.number, text)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void mark("link_opened")}
            >
              <ExtIcon aria-hidden="true" /> Open in WhatsApp
            </a>
            <button
              type="button"
              className="ad-btn"
              onClick={() => void mark("contacted_manually")}
            >
              I sent it
            </button>
            <span className="ad-small ad-muted">
              Status: {proposal.status.replace("_", " ")}. Opening the link does not mean the
              message was sent.
            </span>
          </div>
        </>
      ) : (
        <p className="ad-muted">Generate a short proposal you can copy or open in WhatsApp.</p>
      )}
    </section>
  );
}

// --------------------------------------------------------------- notes & edit
function NotesCard({ lead, onChange }: { lead: Business; onChange: () => void }) {
  const [notes, setNotes] = useState(lead.notes);
  const [tags, setTags] = useState(lead.tags.join(", "));
  useEffect(() => {
    setNotes(lead.notes);
    setTags(lead.tags.join(", "));
  }, [lead.notes, lead.tags]);
  const save = async () => {
    const { error } = await db()
      .from("li_businesses")
      .update({
        notes,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      })
      .eq("id", lead.id);
    if (error) return void toast.error(friendlyError(error));
    toast.success("Notes saved.");
    onChange();
  };
  return (
    <section className="ad-card" aria-labelledby="li-notes">
      <h2 id="li-notes">Notes</h2>
      <div className="ad-field">
        <label htmlFor="li-n">Internal notes</label>
        <textarea id="li-n" rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div className="ad-field">
        <label htmlFor="li-t">Tags</label>
        <input
          id="li-t"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="comma-separated"
        />
      </div>
      <button
        type="button"
        className="ad-btn ad-btn-block"
        onClick={() => void save()}
        disabled={notes === lead.notes && tags === lead.tags.join(", ")}
      >
        Save notes
      </button>
    </section>
  );
}

function EditLeadSheet({
  open,
  onOpenChange,
  lead,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  lead: Business;
  onSaved: () => void;
}) {
  const [v, setV] = useState(lead);
  const [busy, setBusy] = useState(false);
  useEffect(() => setV(lead), [lead, open]);
  const set = <K extends keyof Business>(k: K, value: Business[K]) => setV({ ...v, [k]: value });
  const save = async () => {
    setBusy(true);
    const { error } = await db()
      .from("li_businesses")
      .update({
        name: v.name.trim(),
        contact_person: v.contact_person.trim(),
        industry: v.industry,
        category: v.category,
        city: v.city.trim(),
        address: v.address.trim(),
        website_url: v.website_url.trim(),
        phone: v.phone.trim(),
        independence: v.independence,
        activity_status: v.activity_status,
        lead_status: v.lead_status,
      })
      .eq("id", lead.id);
    setBusy(false);
    if (error) return void toast.error(friendlyError(error));
    await db()
      .from("li_lead_events")
      .insert({ business_id: lead.id, kind: "edited", message: "Details edited manually." });
    toast.success("Saved. Re-inspect if you changed the website.");
    onOpenChange(false);
    onSaved();
  };
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Edit lead"
      description="Manual edits are recorded in the activity log. Contact details you type here are not marked verified."
      footer={
        <>
          <button
            type="button"
            className="ad-btn ad-btn-primary"
            onClick={() => void save()}
            disabled={busy}
          >
            {busy && <Spinner />} Save
          </button>
          <button type="button" className="ad-btn" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
        </>
      }
    >
      <div className="ad-form-grid">
        <div className="ad-field ad-span-full">
          <label htmlFor="e-name">Business name</label>
          <input id="e-name" value={v.name} onChange={(e) => set("name", e.target.value)} />
        </div>
        <div className="ad-field">
          <label htmlFor="e-cp">Contact person</label>
          <input
            id="e-cp"
            value={v.contact_person}
            onChange={(e) => set("contact_person", e.target.value)}
          />
        </div>
        <div className="ad-field">
          <label htmlFor="e-ind">Industry</label>
          <select id="e-ind" value={v.industry} onChange={(e) => set("industry", e.target.value)}>
            {INDUSTRIES.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="e-city">City</label>
          <input id="e-city" value={v.city} onChange={(e) => set("city", e.target.value)} />
        </div>
        <div className="ad-field">
          <label htmlFor="e-phone">Phone</label>
          <input id="e-phone" value={v.phone} onChange={(e) => set("phone", e.target.value)} />
        </div>
        <div className="ad-field ad-span-full">
          <label htmlFor="e-addr">Address</label>
          <input id="e-addr" value={v.address} onChange={(e) => set("address", e.target.value)} />
        </div>
        <div className="ad-field ad-span-full">
          <label htmlFor="e-web">Website</label>
          <input
            id="e-web"
            type="url"
            value={v.website_url}
            onChange={(e) => set("website_url", e.target.value)}
          />
        </div>
        <div className="ad-field">
          <label htmlFor="e-ind2">Independence</label>
          <select
            id="e-ind2"
            value={v.independence}
            onChange={(e) => set("independence", e.target.value)}
          >
            <option value="independent">Independent</option>
            <option value="chain">Chain / franchise</option>
            <option value="unknown">Unknown</option>
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="e-act">Activity</label>
          <select
            id="e-act"
            value={v.activity_status}
            onChange={(e) => set("activity_status", e.target.value)}
          >
            <option value="operating">Operating</option>
            <option value="closed">Closed</option>
            <option value="unknown">Unknown</option>
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="e-ls">Lead status</label>
          <select
            id="e-ls"
            value={v.lead_status}
            onChange={(e) => set("lead_status", e.target.value)}
          >
            {Object.entries(LEAD_STATUS_LABEL).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>
    </Sheet>
  );
}
