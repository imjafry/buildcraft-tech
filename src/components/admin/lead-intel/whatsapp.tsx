import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, ExternalLink as ExtIcon, Sparkles } from "lucide-react";
import { liGenerateWhatsApp } from "@/lib/lead-intel.functions";
import { whatsappLink } from "@/lib/lead-intel/compose";
import { countryByCode, industryById } from "@/lib/lead-intel/constants";
import { db, friendlyError } from "../session";
import { Badge, EmptyState, ErrorNote, PageHeader, SkeletonRows, fmtDate } from "../ui";
import { ExternalLink, ScoreBadge, copyText } from "./shared";
import { useExport } from "./leads";

export function WhatsAppPage() {
  const qc = useQueryClient();
  const exp = useExport();
  const q = useQuery({
    queryKey: ["li", "whatsapp"],
    queryFn: async () => {
      const s = db();
      const { data: leads, error } = await s
        .from("li_businesses")
        .select(
          "id,name,industry,city,country_code,whatsapp_number,score,outreach_status,website_status",
        )
        .eq("whatsapp_status", "verified")
        .order("score", { ascending: false, nullsFirst: false })
        .limit(500);
      if (error) throw new Error(friendlyError(error));
      const ids = (leads ?? []).map((l) => l.id);
      const [ev, props] = ids.length
        ? await Promise.all([
            s
              .from("li_evidence")
              .select("business_id,source_url,summary,source_type")
              .in("business_id", ids)
              .eq("claim", "whatsapp")
              .eq("verification_status", "verified"),
            s.from("li_whatsapp_proposals").select("*").in("business_id", ids),
          ])
        : [{ data: [] }, { data: [] }];
      return (leads ?? []).map((l) => ({
        ...l,
        evidence: (ev.data ?? []).filter((e) => e.business_id === l.id),
        proposal: (props.data ?? []).find((p) => p.business_id === l.id) ?? null,
      }));
    },
  });
  const gen = async (id: string) => {
    const r = await liGenerateWhatsApp({ data: { business_id: id } }).catch((e: unknown) => ({
      ok: false as const,
      error: String(e),
    }));
    if (!r.ok) return void toast.error(r.error);
    toast.success("Proposal generated.");
    void qc.invalidateQueries({ queryKey: ["li"] });
  };
  const mark = async (
    pid: string,
    businessId: string,
    status: "link_opened" | "contacted_manually",
  ) => {
    const now = new Date().toISOString();
    const { error } = await db()
      .from("li_whatsapp_proposals")
      .update(
        status === "link_opened" ? { status, link_opened_at: now } : { status, contacted_at: now },
      )
      .eq("id", pid);
    if (error) return void toast.error(friendlyError(error));
    if (status === "contacted_manually") {
      await db().from("li_lead_events").insert({
        business_id: businessId,
        kind: "whatsapp_manual",
        message: "You marked the WhatsApp message as sent manually.",
      });
      await db()
        .from("li_businesses")
        .update({ outreach_status: "contacted" })
        .eq("id", businessId)
        .in("outreach_status", ["none", "drafted"]);
    }
    void qc.invalidateQueries({ queryKey: ["li"] });
  };
  return (
    <>
      <PageHeader
        title="WhatsApp leads"
        description="Only businesses that explicitly publish a WhatsApp contact are listed, each with the source that proves it. Messages are sent by you; opening a link is not counted as a delivered message."
        actions={
          <>
            <button
              type="button"
              className="ad-btn"
              onClick={() => void exp.run("whatsapp", "xlsx")}
            >
              Export XLSX
            </button>
            <button
              type="button"
              className="ad-btn"
              onClick={() => void exp.run("whatsapp", "csv")}
            >
              Export CSV
            </button>
          </>
        }
      />
      {q.isLoading ? (
        <SkeletonRows rows={6} />
      ) : q.error ? (
        <ErrorNote error={(q.error as Error).message} />
      ) : q.data?.length ? (
        <div className="li-wa-grid">
          {q.data.map((l) => (
            <section key={l.id} className="ad-card">
              <div className="ad-card-head">
                <div>
                  <h2>
                    <Link
                      to="/admin/lead-intel/leads/$id"
                      params={{ id: l.id }}
                      className="ad-link"
                    >
                      {l.name}
                    </Link>
                  </h2>
                  <p className="ad-small ad-muted">
                    {industryById(l.industry)?.label} · {l.city},{" "}
                    {countryByCode(l.country_code)?.name}
                  </p>
                </div>
                <ScoreBadge score={l.score} />
              </div>
              <p>
                <strong>{l.whatsapp_number}</strong>
              </p>
              <ul className="li-bullets ad-small">
                {l.evidence.map((e, i) => (
                  <li key={i}>
                    <ExternalLink href={e.source_url}>
                      {e.source_type.replace("_", " ")}
                    </ExternalLink>
                    : {e.summary.slice(0, 140)}
                  </li>
                ))}
              </ul>
              {l.proposal ? (
                <>
                  <pre className="ad-code">{l.proposal.message}</pre>
                  <div className="ad-row li-mt">
                    <button
                      type="button"
                      className="ad-btn ad-btn-sm"
                      onClick={() => void copyText(l.proposal!.message)}
                    >
                      <Copy aria-hidden="true" /> Copy
                    </button>
                    <a
                      className="ad-btn ad-btn-sm"
                      href={whatsappLink(l.proposal.number, l.proposal.message)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void mark(l.proposal!.id, l.id, "link_opened")}
                    >
                      <ExtIcon aria-hidden="true" /> Open WhatsApp
                    </a>
                    <button
                      type="button"
                      className="ad-btn ad-btn-sm"
                      onClick={() => void mark(l.proposal!.id, l.id, "contacted_manually")}
                    >
                      I sent it
                    </button>
                    <Badge tone={l.proposal.status === "contacted_manually" ? "lime" : "muted"}>
                      {l.proposal.status.replace("_", " ")}
                    </Badge>
                  </div>
                  {l.proposal.contacted_at && (
                    <p className="ad-small ad-muted">
                      Marked sent {fmtDate(l.proposal.contacted_at, true)}
                    </p>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  className="ad-btn ad-btn-sm li-mt"
                  onClick={() => void gen(l.id)}
                >
                  <Sparkles aria-hidden="true" /> Generate proposal
                </button>
              )}
            </section>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No verified WhatsApp leads yet"
          body="A number is listed here only when the business's own website or listing explicitly identifies it as WhatsApp."
        />
      )}
    </>
  );
}
