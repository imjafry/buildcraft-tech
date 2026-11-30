/**
 * Lead discovery and qualification pipeline, run as idempotent background jobs:
 *   search.plan → search.fetch (per country/city/industry) → lead.inspect → lead.audit → lead.score
 * Leads are never invented: if providers return fewer businesses than requested, the search
 * simply finishes with fewer leads.
 */
import { COUNTRIES, countryByCode, industryById } from "../constants";
import { scoreLead, DEFAULT_WEIGHTS, type ScoringWeights } from "../scoring";
import type { Database, Json } from "@/lib/supabase/database.types";
import {
  addEvidence,
  addEvidenceOne,
  asJson,
  getRouting,
  getSetting,
  leadEvent,
  runnerStore,
  type ServiceClient,
} from "./db.server";
import { discover, type RawPlace } from "./providers/discovery.server";
import { runPagespeed, type Lighthouse } from "./providers/pagespeed.server";
import { runWithFallback } from "./providers/runner.server";
import {
  inspectWebsite,
  isSocialUrl,
  normalizePhone,
  type FallbackFetch,
  type Inspection,
} from "./inspect.server";
import { zenrowsFetch } from "./providers/zenrows.server";
import { ProviderError } from "./providers/http.server";
import { buildAudit } from "./audit.server";
import {
  detectChain,
  dedupeKey,
  normalizeName,
  rankEmails,
  verifyEmail,
  type MxResolver,
} from "./verify.server";
import { aiAuditNarrative, websiteMeaning, type LeadFacts } from "./ai.server";
import { domainOf, normalizeWebsite, type Resolver } from "./safe-fetch.server";

type Tables = Database["public"]["Tables"];
export type JobRow = Tables["li_jobs"]["Row"];
export type BusinessRow = Tables["li_businesses"]["Row"];

export interface PipelineDeps {
  db: ServiceClient;
  fetchImpl?: typeof fetch;
  resolve?: Resolver;
  mx?: MxResolver;
  log?: (
    level: "info" | "warn" | "error",
    message: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
}

export interface NewJob {
  type: string;
  payload?: Record<string, unknown>;
  idempotency_key?: string;
  search_id?: string | null;
  campaign_id?: string | null;
  workflow_id?: string | null;
  business_id?: string | null;
  priority?: number;
  run_after?: string;
  max_attempts?: number;
}

export async function enqueue(db: ServiceClient, jobs: NewJob[]) {
  if (!jobs.length) return 0;
  const rows = jobs.map((j) => ({
    type: j.type,
    payload: asJson(j.payload ?? {}),
    idempotency_key: j.idempotency_key ?? null,
    search_id: j.search_id ?? null,
    campaign_id: j.campaign_id ?? null,
    workflow_id: j.workflow_id ?? null,
    business_id: j.business_id ?? null,
    priority: j.priority ?? 100,
    run_after: j.run_after ?? new Date().toISOString(),
    max_attempts: j.max_attempts ?? 3,
  }));
  const { data, error } = await db
    .from("li_jobs")
    .upsert(rows, { onConflict: "idempotency_key", ignoreDuplicates: true })
    .select("id");
  if (error) throw new Error(error.message);
  return data?.length ?? 0;
}

interface SearchFilters {
  website_problems?: string[];
  independent_only?: boolean;
  public_email_required?: boolean;
  min_score?: number;
}

async function loadSearch(db: ServiceClient, id: string) {
  const { data, error } = await db.from("li_searches").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

/** Cities are stored as "CC:City". A country without cities uses its default city list. */
export function expandSearch(s: { countries: string[]; cities: string[]; industries: string[] }) {
  const combos: { countryCode: string; city: string; industry: string }[] = [];
  for (const cc of s.countries) {
    const own = s.cities.filter((c) => c.startsWith(`${cc}:`)).map((c) => c.slice(3));
    const cities = own.length ? own : (countryByCode(cc)?.cities.slice(0, 3) ?? []);
    for (const city of cities)
      for (const industry of s.industries) combos.push({ countryCode: cc, city, industry });
  }
  return combos;
}

export async function handleSearchPlan(deps: PipelineDeps, job: JobRow) {
  const { db } = deps;
  const search = await loadSearch(db, job.search_id!);
  if (!search || search.status === "cancelled") return { skipped: true };
  const combos = expandSearch(search);
  if (!combos.length) throw new Error("The search has no countries or industries.");
  await db
    .from("li_searches")
    .update({
      status: "running",
      started_at: search.started_at ?? new Date().toISOString(),
      progress: asJson({ planned: combos.length, fetched: 0 }),
    })
    .eq("id", search.id);
  await enqueue(
    db,
    combos.map((c, i) => ({
      type: "search.fetch",
      search_id: search.id,
      workflow_id: search.workflow_id,
      payload: c,
      priority: 50 + i,
      idempotency_key: `fetch:${search.id}:${c.countryCode}:${c.city}:${c.industry}`,
    })),
  );
  return { planned: combos.length };
}

async function exclusions(db: ServiceClient, search: { exclusions: string[] }) {
  const { data } = await db.from("li_exclusions").select("kind,value");
  const set = new Set((data ?? []).map((e) => `${e.kind}:${e.value.toLowerCase()}`));
  for (const x of search.exclusions) {
    const v = x.trim().toLowerCase();
    if (!v) continue;
    if (v.includes("@")) set.add(`email:${v}`);
    else if (/\.[a-z]{2,}$/.test(v)) set.add(`domain:${v.replace(/^www\./, "")}`);
    else set.add(`name:${v}`);
  }
  return set;
}

export function isExcluded(p: RawPlace, set: Set<string>) {
  const domain = domainOf(normalizeWebsite(p.website));
  const name = p.name.toLowerCase();
  if (domain && set.has(`domain:${domain}`)) return "Excluded domain";
  if (p.email && set.has(`email:${p.email.toLowerCase()}`)) return "Excluded email";
  if (p.phone && set.has(`phone:${normalizePhone(p.phone)}`)) return "Excluded phone";
  for (const k of set)
    if (k.startsWith("name:") && name.includes(k.slice(5))) return "Excluded name";
  return "";
}

export async function handleSearchFetch(deps: PipelineDeps, job: JobRow) {
  const { db } = deps;
  const search = await loadSearch(db, job.search_id!);
  if (!search || ["cancelled", "failed", "completed"].includes(search.status))
    return { skipped: true };
  if (search.new_count >= search.target_count) return { skipped: "target reached" };
  const q = job.payload as { countryCode: string; city: string; industry: string };
  const order = await getRouting(db, "discovery");
  const run = await runWithFallback<RawPlace[]>({
    task: "discovery",
    order,
    store: runnerStore(db),
    call: async ({ provider, secret, settings }) => {
      const places = await discover(
        provider.id,
        secret,
        settings,
        { ...q, limit: search.target_count },
        deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {},
      );
      const cost =
        typeof settings["cost_per_request"] === "number"
          ? (settings["cost_per_request"] as number)
          : 0;
      return { value: places, units: 1, cost };
    },
  });
  const places = run.value;
  const excluded = await exclusions(db, search);
  const nameCounts = new Map<string, number>();
  for (const p of places)
    nameCounts.set(normalizeName(p.name), (nameCounts.get(normalizeName(p.name)) ?? 0) + 1);
  const filters = (search.filters ?? {}) as SearchFilters;
  let added = 0;
  let duplicates = 0;
  let rejected = 0;
  let remaining = search.target_count - search.new_count;
  for (const p of places) {
    if (remaining <= 0) break;
    if (p.operating === "closed") {
      rejected++;
      continue;
    }
    if (isExcluded(p, excluded)) {
      rejected++;
      continue;
    }
    const chain = detectChain(p.name, p.brand, nameCounts.get(normalizeName(p.name)) ?? 0);
    if (chain.chain && filters.independent_only !== false) {
      rejected++;
      continue;
    }
    const website = normalizeWebsite(p.website);
    const social = website && isSocialUrl(website);
    const domain = social ? "" : domainOf(website);
    const key = dedupeKey({
      name: p.name,
      city: p.city,
      countryCode: p.countryCode,
      websiteDomain: domain,
      phone: p.phone,
    });
    const { data: inserted, error } = await db
      .from("li_businesses")
      .upsert(
        {
          dedupe_key: key,
          name: p.name.slice(0, 200),
          normalized_name: normalizeName(p.name),
          industry: q.industry,
          category: p.category,
          city: p.city,
          country_code: p.countryCode,
          address: p.address,
          latitude: p.lat,
          longitude: p.lng,
          website_url: social ? "" : website,
          website_domain: domain,
          phone: p.phone ? normalizePhone(p.phone) : "",
          socials: asJson({ ...p.socials, ...(social ? { listed_website: website } : {}) }),
          external_ids: asJson({ [p.sourceType]: p.externalId }),
          source_provider: run.providerId,
          independence: chain.chain ? "chain" : p.brand ? "chain" : "unknown",
          independence_reason: chain.reason,
          activity_status: p.operating,
          search_id: search.id,
          lead_status: "verifying",
        },
        { onConflict: "dedupe_key", ignoreDuplicates: true },
      )
      .select("id");
    if (error) throw new Error(error.message);
    const id = inserted?.[0]?.id;
    if (!id) {
      duplicates++;
      continue;
    }
    added++;
    remaining--;
    const evidence: Tables["li_evidence"]["Insert"][] = [
      {
        business_id: id,
        claim: "existence",
        source_url: p.sourceUrl,
        source_type: p.sourceType,
        summary: `Listed on ${p.sourceType === "openstreetmap" ? "OpenStreetMap" : "Google Maps"} as “${p.name}”${p.address ? ` at ${p.address}` : ""}.`,
        verification_status: "verified",
        confidence: p.sourceType === "openstreetmap" ? 0.7 : 0.85,
      },
    ];
    if (p.operating === "operating")
      evidence.push({
        business_id: id,
        claim: "activity",
        source_url: p.sourceUrl,
        source_type: p.sourceType,
        summary: "Business status reported as operational.",
        verification_status: "verified",
        confidence: 0.85,
      });
    if (p.address)
      evidence.push({
        business_id: id,
        claim: "address",
        source_url: p.sourceUrl,
        source_type: p.sourceType,
        summary: p.address,
        verification_status: "verified",
        confidence: 0.75,
      });
    if (p.phone)
      evidence.push({
        business_id: id,
        claim: "phone",
        source_url: p.sourceUrl,
        source_type: p.sourceType,
        summary: `Phone ${p.phone} on the public listing.`,
        verification_status: "verified",
        confidence: 0.75,
      });
    if (!website)
      evidence.push({
        business_id: id,
        claim: "website",
        source_url: p.sourceUrl,
        source_type: p.sourceType,
        summary: "No website address in this listing.",
        verification_status: "unverified",
        confidence: 0.5,
      });
    if (social)
      evidence.push({
        business_id: id,
        claim: "social",
        source_url: website,
        source_type: "social_profile",
        summary: `The listing links to a social profile (${website}) as its website.`,
        verification_status: "verified",
        confidence: 0.8,
      });
    if (chain.chain)
      evidence.push({
        business_id: id,
        claim: "independence",
        source_url: p.sourceUrl,
        source_type: p.sourceType,
        summary: chain.reason,
        verification_status: "verified",
        confidence: 0.8,
      });
    await addEvidence(db, evidence);
    // Contacts published on the listing (still verified individually later).
    const contacts: Tables["li_contacts"]["Insert"][] = [];
    if (p.email)
      contacts.push({
        business_id: id,
        kind: "email",
        value: p.email.trim(),
        normalized: p.email.trim().toLowerCase(),
        label: `Listed on ${p.sourceType}`,
        verification_status: "unverified",
        verification_detail: asJson({ source_url: p.sourceUrl, source_kind: "listing" }),
      });
    if (p.phone)
      contacts.push({
        business_id: id,
        kind: "phone",
        value: p.phone,
        normalized: normalizePhone(p.phone),
        label: `Listed on ${p.sourceType}`,
        verification_status: "verified",
        verification_detail: asJson({ source_url: p.sourceUrl }),
      });
    if (p.whatsapp)
      contacts.push({
        business_id: id,
        kind: "whatsapp",
        value: normalizePhone(p.whatsapp),
        normalized: normalizePhone(p.whatsapp),
        label: "Tagged as WhatsApp on the listing",
        verification_status: "verified",
        verification_detail: asJson({ source_url: p.sourceUrl, explicit: true }),
      });
    if (contacts.length)
      await db
        .from("li_contacts")
        .upsert(contacts, { onConflict: "business_id,kind,normalized", ignoreDuplicates: true });
    if (p.whatsapp)
      await addEvidence(db, [
        {
          business_id: id,
          claim: "whatsapp",
          source_url: p.sourceUrl,
          source_type: p.sourceType,
          summary: `The listing explicitly tags ${p.whatsapp} as a WhatsApp contact.`,
          verification_status: "verified",
          confidence: 0.7,
        },
      ]);
    await leadEvent(
      db,
      id,
      "discovered",
      `Discovered via ${run.providerId} (${q.city}, ${q.industry}).`,
    );
    await enqueue(db, [
      {
        type: "lead.inspect",
        business_id: id,
        search_id: search.id,
        idempotency_key: `inspect:${id}`,
        priority: 60,
      },
    ]);
  }
  const fresh = await loadSearch(db, search.id);
  if (fresh) {
    const progress = (fresh.progress ?? {}) as Record<string, number>;
    await db
      .from("li_searches")
      .update({
        found_count: fresh.found_count + places.length,
        new_count: fresh.new_count + added,
        duplicate_count: fresh.duplicate_count + duplicates,
        rejected_count: fresh.rejected_count + rejected,
        progress: asJson({ ...progress, fetched: (progress["fetched"] ?? 0) + 1 }),
      })
      .eq("id", search.id);
  }
  return { provider: run.providerId, found: places.length, added, duplicates, rejected };
}

// --------------------------------------------------------------- inspection
/**
 * Scraping-API fallback for sites that block direct requests, driven by the "web_scraping"
 * routing (ZenRows by default). Returns undefined when no provider is routed, so inspection
 * behaves exactly as before.
 */
async function scrapingFallback(deps: PipelineDeps): Promise<FallbackFetch | undefined> {
  const order = await getRouting(deps.db, "web_scraping");
  if (!order.length) return undefined;
  return async (url) => {
    const r = await runWithFallback({
      task: "web_scraping",
      order,
      store: runnerStore(deps.db),
      maxRetries: 1,
      call: async ({ provider, secret, settings }) => {
        if (provider.id !== "zenrows" || !secret)
          throw new ProviderError("unsupported", `${provider.id} cannot fetch pages.`);
        const z = await zenrowsFetch(
          url,
          secret,
          settings,
          deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {},
        );
        const perCredit = Number(settings["cost_per_credit"] ?? 0);
        return {
          value: z.response,
          units: z.credits,
          cost: Number.isFinite(perCredit) ? perCredit * z.credits : 0,
        };
      },
    });
    return { response: r.value, via: r.providerId };
  };
}

async function inspectionOptions(deps: PipelineDeps) {
  const fallbackFetch = await scrapingFallback(deps).catch(() => undefined);
  return {
    ...(deps.resolve ? { resolve: deps.resolve } : {}),
    ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
    ...(fallbackFetch ? { fallbackFetch } : {}),
  };
}

async function loadBusiness(db: ServiceClient, id: string) {
  const { data, error } = await db.from("li_businesses").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function handleLeadInspect(deps: PipelineDeps, job: JobRow) {
  const { db } = deps;
  const b = await loadBusiness(db, job.business_id!);
  if (!b) return { skipped: true };
  let insp: Inspection | null = null;
  const evidence: Tables["li_evidence"]["Insert"][] = [];
  const contacts: Tables["li_contacts"]["Insert"][] = [];
  const patch: Tables["li_businesses"]["Update"] = {};
  if (b.website_url) {
    insp = await inspectWebsite(b.website_url, await inspectionOptions(deps));
    if (insp.reachable && insp.analysis) {
      evidence.push({
        business_id: b.id,
        claim: "website",
        source_url: insp.finalUrl,
        source_type: "inspection",
        summary: `Website loads (HTTP ${insp.status}): “${insp.analysis.title.slice(0, 80)}”.`,
        verification_status: "verified",
        confidence: 0.95,
      });
      evidence.push({
        business_id: b.id,
        claim: "existence",
        source_url: insp.finalUrl,
        source_type: "official_website",
        summary: "Official website is online.",
        verification_status: "verified",
        confidence: 0.8,
      });
      if (insp.analysis.closedNotice) {
        patch.activity_status = "closed";
        evidence.push({
          business_id: b.id,
          claim: "activity",
          source_url: insp.finalUrl,
          source_type: "official_website",
          summary: `Website says: “${insp.analysis.closedNotice}”.`,
          verification_status: "verified",
          confidence: 0.8,
        });
      } else if (
        insp.analysis.copyrightYear &&
        insp.analysis.copyrightYear >= new Date().getFullYear() - 1 &&
        b.activity_status === "unknown"
      ) {
        patch.activity_status = "operating";
        evidence.push({
          business_id: b.id,
          claim: "activity",
          source_url: insp.finalUrl,
          source_type: "official_website",
          summary: `Website is online and shows a current copyright year (${insp.analysis.copyrightYear}).`,
          verification_status: "verified",
          confidence: 0.6,
        });
      }
      patch.website_platform = insp.platform || insp.freeSubdomain || "";
    } else {
      evidence.push({
        business_id: b.id,
        claim: "website_issue",
        source_url: b.website_url,
        source_type: "inspection",
        summary: `Website did not load: ${insp.error || `HTTP ${insp.status}`}.`,
        verification_status: "verified",
        confidence: 0.9,
      });
    }
    for (const c of insp.contacts) {
      if (c.kind === "email")
        contacts.push({
          business_id: b.id,
          kind: "email",
          value: c.value,
          normalized: c.value.toLowerCase(),
          label: "Found on official website",
          verification_status: "unverified",
          verification_detail: asJson({
            source_url: c.sourceUrl,
            source_kind: "official_website",
            excerpt: c.excerpt,
          }),
        });
      if (c.kind === "phone")
        contacts.push({
          business_id: b.id,
          kind: "phone",
          value: c.value,
          normalized: c.value,
          label: "Found on official website",
          verification_status: "verified",
          verification_detail: asJson({ source_url: c.sourceUrl }),
        });
      if (c.kind === "whatsapp") {
        contacts.push({
          business_id: b.id,
          kind: "whatsapp",
          value: c.value,
          normalized: c.value,
          label: "Published as WhatsApp on official website",
          verification_status: "verified",
          verification_detail: asJson({
            source_url: c.sourceUrl,
            excerpt: c.excerpt,
            explicit: true,
          }),
        });
        evidence.push({
          business_id: b.id,
          claim: "whatsapp",
          source_url: c.sourceUrl,
          source_type: "official_website",
          summary: `${c.excerpt}`.slice(0, 240),
          excerpt: c.excerpt,
          verification_status: "verified",
          confidence: 0.95,
        });
      }
      if (c.kind === "person" && !b.contact_person) {
        patch.contact_person = c.value;
        evidence.push({
          business_id: b.id,
          claim: "contact_person",
          source_url: c.sourceUrl,
          source_type: "official_website",
          summary: c.excerpt.slice(0, 240),
          verification_status: "verified",
          confidence: 0.85,
        });
      }
    }
  }
  if (contacts.length)
    await db
      .from("li_contacts")
      .upsert(contacts, { onConflict: "business_id,kind,normalized", ignoreDuplicates: false });

  // Verify every email we have on record.
  const { data: emailRows } = await db
    .from("li_contacts")
    .select("*")
    .eq("business_id", b.id)
    .eq("kind", "email");
  const site = insp?.finalUrl ? domainOf(insp.finalUrl) : b.website_domain;
  const ranked = rankEmails(
    (emailRows ?? []).map((e) => e.normalized),
    site,
  );
  let primary = "";
  for (const email of ranked) {
    const row = emailRows!.find((e) => e.normalized === email)!;
    const detail = (row.verification_detail ?? {}) as Record<string, string>;
    const sourceKind =
      detail["source_kind"] === "official_website"
        ? "official_website"
        : detail["source_url"]
          ? "listing"
          : "none";
    const check = await verifyEmail(email, {
      websiteDomain: site,
      sourceKind,
      ...(deps.mx ? { resolver: deps.mx } : {}),
    });
    let evId: string | null = null;
    if (detail["source_url"]) {
      evId = await addEvidenceOne(db, {
        business_id: b.id,
        claim: "email",
        source_url: detail["source_url"],
        source_type:
          sourceKind === "official_website"
            ? "official_website"
            : b.source_provider === "openstreetmap"
              ? "openstreetmap"
              : "directory",
        summary: `${email} ${check.verified ? "published here; domain accepts mail" : `could not be verified (${check.reasons.join(", ")})`}.`,
        excerpt: detail["excerpt"] ?? "",
        verification_status: check.verified ? "verified" : "rejected",
        confidence: check.confidence,
      });
    }
    await db
      .from("li_contacts")
      .update({
        verification_status: check.verified ? "verified" : "failed",
        verification_detail: asJson({ ...detail, check }),
        evidence_id: evId,
        is_primary: false,
      })
      .eq("id", row.id);
    if (check.verified && !primary) primary = email;
  }
  if (primary)
    await db
      .from("li_contacts")
      .update({ is_primary: true })
      .eq("business_id", b.id)
      .eq("kind", "email")
      .eq("normalized", primary);
  const { data: wa } = await db
    .from("li_contacts")
    .select("value")
    .eq("business_id", b.id)
    .eq("kind", "whatsapp")
    .eq("verification_status", "verified")
    .limit(1);
  patch.primary_email = primary;
  patch.email_status = primary ? "verified" : ranked.length ? "unverified" : "none";
  patch.whatsapp_number = wa?.[0]?.value ?? "";
  patch.whatsapp_status = wa?.length ? "verified" : b.phone ? "phone_only" : "none";
  if (b.independence === "unknown" && !b.independence_reason) patch.independence = "independent";
  await addEvidence(db, evidence);
  await db.from("li_businesses").update(patch).eq("id", b.id);
  await leadEvent(
    db,
    b.id,
    "inspected",
    insp
      ? `Website inspected (${insp.reachable ? `HTTP ${insp.status}` : insp.error}). ${ranked.length} email(s) checked.`
      : "No website listed; listing data checked.",
  );
  const slim = insp
    ? {
        ...insp,
        analysis: insp.analysis
          ? {
              ...insp.analysis,
              internalLinks: [],
              externalLinks: insp.analysis.externalLinks.slice(0, 20),
            }
          : null,
      }
    : null;
  await enqueue(db, [
    {
      type: "lead.audit",
      business_id: b.id,
      search_id: job.search_id,
      payload: { inspection: slim },
      idempotency_key: `audit:${b.id}:${job.id}`,
      priority: 70,
    },
  ]);
  return { emails: ranked.length, verified: Boolean(primary) };
}

// --------------------------------------------------------------- audit
export function factsFor(
  b: BusinessRow,
  issues: { title: string; evidence: string }[],
  measured: Record<string, unknown>,
  siteText: string,
): LeadFacts {
  const socials = Object.values((b.socials ?? {}) as Record<string, string>);
  return {
    business_name: b.name,
    industry: industryById(b.industry)?.label ?? b.industry,
    city: b.city,
    country: countryByCode(b.country_code)?.name ?? b.country_code,
    website_url: b.website_url,
    website_status: b.website_status,
    website_status_meaning: websiteMeaning(b.website_status),
    platform: b.website_platform,
    contact_person: b.contact_person,
    verified_issues: issues.slice(0, 8),
    measured,
    socials,
    site_text_excerpt: siteText,
    language_hint: "",
  };
}

export async function handleLeadAudit(deps: PipelineDeps, job: JobRow) {
  const { db } = deps;
  const b = await loadBusiness(db, job.business_id!);
  if (!b) return { skipped: true };
  let insp = ((job.payload ?? {}) as { inspection?: Inspection | null }).inspection ?? null;
  if (!insp && b.website_url && (job.payload as Record<string, unknown>)["reinspect"]) {
    insp = await inspectWebsite(b.website_url, await inspectionOptions(deps));
  }
  const socialOnly =
    !b.website_url && Boolean(((b.socials ?? {}) as Record<string, string>)["listed_website"]);
  let lighthouse: Lighthouse | null = null;
  let lighthouseNote = "";
  if (insp?.reachable && insp.finalUrl) {
    try {
      const order = await getRouting(db, "performance");
      const r = await runWithFallback<Lighthouse>({
        task: "performance",
        order,
        store: runnerStore(db),
        maxRetries: 1,
        call: async ({ secret, settings }) => ({
          value: await runPagespeed(
            insp!.finalUrl,
            secret,
            settings,
            deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {},
          ),
        }),
      });
      lighthouse = r.value;
    } catch (error) {
      lighthouseNote = `Lighthouse not measured: ${(error as Error).message.slice(0, 200)}`;
    }
  }
  const expectsBooking = industryById(b.industry)?.expectsBooking ?? false;
  const audit = buildAudit(insp, lighthouse, {
    websiteUrl:
      b.website_url ||
      (socialOnly ? String(((b.socials ?? {}) as Record<string, string>)["listed_website"]) : ""),
    socialOnly,
    expectsBooking,
  });
  if (lighthouseNote) audit.metrics["lighthouse_note"] = lighthouseNote;
  await db.from("li_businesses").update({ website_status: audit.websiteStatus }).eq("id", b.id);
  const updated = { ...b, website_status: audit.websiteStatus };

  // AI narrative (optional — rules-based text is used when no AI provider is configured).
  let narrative: Awaited<ReturnType<typeof aiAuditNarrative>>["data"] | null = null;
  let aiProvider = "rules";
  try {
    const order = await getRouting(db, "website_analysis");
    const r = await aiAuditNarrative(
      {
        store: runnerStore(db),
        order,
        task: "website_analysis",
        ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
      },
      factsFor(
        updated,
        audit.issues.map((i) => ({ title: i.title, evidence: i.evidence })),
        audit.metrics,
        insp?.analysis?.textSample ?? "",
      ),
    );
    narrative = r.data;
    aiProvider = r.model;
  } catch (error) {
    await deps.log?.(
      "warn",
      `AI analysis unavailable, used rule-based summary: ${(error as Error).message.slice(0, 200)}`,
    );
  }
  const recs =
    narrative?.recommendations ??
    [...new Set(audit.issues.map((i) => i.recommendation))].slice(0, 5);
  const impact =
    narrative?.business_impact ??
    audit.issues
      .filter((i) => i.severity !== "low")
      .map((i) => i.impact)
      .slice(0, 3)
      .join(" ");
  const { data: auditRow } = await db
    .from("li_website_audits")
    .insert({
      business_id: b.id,
      url: insp?.requestedUrl ?? b.website_url,
      final_url: insp?.finalUrl ?? "",
      status: audit.status,
      overall_score: audit.overallScore,
      http_status: insp?.status ?? null,
      https: insp ? insp.https : null,
      platform: insp?.platform || insp?.freeSubdomain || "",
      redirect_chain: asJson(insp?.chain ?? []),
      metrics: asJson(audit.metrics),
      lighthouse: lighthouse ? asJson(lighthouse) : null,
      issues: asJson(audit.issues),
      recommendations: recs,
      redesign_direction: narrative?.redesign_direction ?? "",
      business_impact: impact,
      ai_provider: aiProvider,
      error: insp?.error ?? "",
    })
    .select("id")
    .single();
  const issueEvidence = audit.issues
    .filter((i) => i.evidence_url)
    .map((i) => ({
      business_id: b.id,
      claim: "website_issue" as const,
      source_url: i.evidence_url,
      source_type: i.code.startsWith("lighthouse")
        ? ("pagespeed" as const)
        : ("inspection" as const),
      summary: `${i.title}: ${i.evidence}`.slice(0, 500),
      verification_status: "verified" as const,
      confidence: i.code === "no_website" ? 0.6 : 0.9,
    }));
  await addEvidence(db, issueEvidence);
  await db
    .from("li_businesses")
    .update({
      opportunity_summary:
        narrative?.opportunity_summary ??
        (audit.issues[0] ? `${audit.issues[0].title}. ${audit.issues[0].impact}` : ""),
      outreach_angle: narrative?.outreach_angle ?? audit.issues[0]?.title ?? "",
    })
    .eq("id", b.id);
  await leadEvent(
    db,
    b.id,
    "audited",
    `Website audit: ${audit.websiteStatus}${audit.overallScore !== null ? `, quality ${audit.overallScore}/100` : ""}${lighthouse ? ", Lighthouse measured" : ""}.`,
    { audit_id: auditRow?.id },
  );
  await enqueue(db, [
    {
      type: "lead.score",
      business_id: b.id,
      search_id: job.search_id,
      payload: { suitability: narrative?.suitability ?? null },
      idempotency_key: `score:${b.id}:${job.id}`,
      priority: 80,
    },
  ]);
  return {
    status: audit.websiteStatus,
    issues: audit.issues.length,
    lighthouse: Boolean(lighthouse),
  };
}

// --------------------------------------------------------------- scoring & qualification
export async function handleLeadScore(deps: PipelineDeps, job: JobRow) {
  const { db } = deps;
  const b = await loadBusiness(db, job.business_id!);
  if (!b) return { skipped: true };
  const [{ data: audit }, { data: evidence }, { data: contacts }] = await Promise.all([
    db
      .from("li_website_audits")
      .select("*")
      .eq("business_id", b.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    db
      .from("li_evidence")
      .select("claim,confidence,source_type,verification_status")
      .eq("business_id", b.id),
    db.from("li_contacts").select("*").eq("business_id", b.id),
  ]);
  const weights = await getSetting<ScoringWeights>(db, "scoring_weights", DEFAULT_WEIGHTS);
  const qual = await getSetting(db, "qualification", {
    min_score: 60,
    require_verified_email: true,
    require_independent: true,
  });
  const search = b.search_id ? await loadSearch(db, b.search_id) : null;
  const filters = (search?.filters ?? {}) as SearchFilters;
  const issues = ((audit?.issues ?? []) as unknown as { code: string; severity: string }[]) ?? [];
  const primary = (contacts ?? []).find(
    (c) => c.kind === "email" && c.is_primary && c.verification_status === "verified",
  );
  const check = primary
    ? ((primary.verification_detail as Record<string, unknown>)["check"] as
        { confidence?: number; sourceKind?: string } | undefined)
    : undefined;
  const verifiedEv = (evidence ?? []).filter((e) => e.verification_status === "verified");
  const result = scoreLead(
    {
      websiteStatus: b.website_status,
      issueCodes: issues.map((i) => i.code),
      issueSeverities: issues.map((i) => i.severity),
      independence: b.independence as "independent" | "chain" | "unknown",
      industryTargeted: Boolean(industryById(b.industry)) && b.industry !== "other_local",
      activity: b.activity_status as "operating" | "closed" | "unknown",
      activitySources: [
        ...new Set(
          verifiedEv
            .filter((e) => e.claim === "activity" || e.claim === "existence")
            .map((e) => e.source_type),
        ),
      ],
      email: primary
        ? {
            verified: true,
            confidence: check?.confidence ?? 0.7,
            sourceKind: check?.sourceKind ?? "listing",
          }
        : null,
      hasPhone: Boolean(b.phone) || (contacts ?? []).some((c) => c.kind === "phone"),
      whatsappVerified: b.whatsapp_status === "verified",
      expectsBooking: industryById(b.industry)?.expectsBooking ?? false,
      lighthousePerformance:
        ((audit?.lighthouse as { scores?: Record<string, number | null> } | null)?.scores?.[
          "performance"
        ] as number | null | undefined) ?? null,
      evidence: verifiedEv.map((e) => ({
        claim: e.claim,
        confidence: Number(e.confidence),
        source_type: e.source_type,
      })),
      aiSuitability: ((job.payload ?? {}) as { suitability?: number | null }).suitability ?? null,
    },
    weights,
  );
  const reasons: string[] = [];
  if (b.activity_status === "closed") reasons.push("Business appears closed");
  if (
    b.independence === "chain" &&
    (qual.require_independent || filters.independent_only !== false)
  )
    reasons.push("Chain or franchise");
  if (
    b.email_status !== "verified" &&
    (qual.require_verified_email || filters.public_email_required !== false)
  )
    reasons.push("No verified public business email");
  const minScore = typeof filters.min_score === "number" ? filters.min_score : qual.min_score;
  const problemFilter = filters.website_problems ?? [];
  let status: "qualified" | "verified" | "rejected" = "qualified";
  if (reasons.length) status = "rejected";
  else {
    if (result.total < minScore)
      reasons.push(`Score ${result.total} is below the minimum ${minScore}`);
    if (problemFilter.length && !problemFilter.includes(b.website_status))
      reasons.push("Website problem does not match the search filter");
    if (reasons.length) status = "verified";
  }
  await db.from("li_lead_scores").insert({
    business_id: b.id,
    total: result.total,
    category: result.category,
    breakdown: asJson(result.components),
    weights: asJson(weights),
    explanation: result.explanation,
  });
  const confidence = verifiedEv.length
    ? verifiedEv.reduce((n, e) => n + Number(e.confidence), 0) / verifiedEv.length
    : 0;
  await db
    .from("li_businesses")
    .update({
      score: result.total,
      score_category: result.category,
      lead_status: status,
      rejection_reasons: reasons,
      source_confidence: Math.round(confidence * 1000) / 1000,
      verified_at: new Date().toISOString(),
    })
    .eq("id", b.id);
  await leadEvent(
    db,
    b.id,
    "scored",
    `Score ${result.total} (${result.category}) → ${status}${reasons.length ? `: ${reasons.join("; ")}` : ""}.`,
  );
  if (status === "qualified" && search) {
    const fresh = await loadSearch(db, search.id);
    if (fresh)
      await db
        .from("li_searches")
        .update({ qualified_count: fresh.qualified_count + 1 })
        .eq("id", search.id);
  }
  return { score: result.total, status };
}

/** Marks a search complete when none of its jobs are still pending. */
export async function maybeCompleteSearch(db: ServiceClient, searchId: string | null) {
  if (!searchId) return;
  const { count } = await db
    .from("li_jobs")
    .select("id", { count: "exact", head: true })
    .eq("search_id", searchId)
    .in("status", ["queued", "running"]);
  if ((count ?? 0) > 0) return;
  const s = await loadSearch(db, searchId);
  if (!s || s.status !== "running") return;
  await db
    .from("li_searches")
    .update({ status: "completed", finished_at: new Date().toISOString() })
    .eq("id", searchId);
  await db.from("notifications").insert({
    kind: "lead_search",
    title: `Lead search finished: ${s.name || "Untitled"}`,
    body: `${s.new_count} new leads, ${s.qualified_count} qualified, ${s.duplicate_count} duplicates skipped.`,
    link: "/admin/lead-intel/leads",
    email_status: "skipped",
  });
}

export const COUNTRY_CODES = COUNTRIES.map((c) => c.code);
export type { Json };
