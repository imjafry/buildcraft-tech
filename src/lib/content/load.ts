import { getSupabase, type TypedClient } from "@/lib/supabase/client";
import type { Row } from "@/lib/supabase/database.types";
import { fallbackSiteData, mergeDoc } from "./fallback";
export { fallbackSiteData, mergeDoc };
import type {
  Category,
  ContentKey,
  Faq,
  Guide,
  GuideSummary,
  ProcessStage,
  ProjectDetail,
  ProjectSummary,
  Review,
  SeoEntry,
  Service,
  SiteData,
  TechGroup,
  TitledText,
  TechnicalArea,
} from "./types";

// ---------------------------------------------------------------- mapping helpers
const arr = <T>(value: unknown, guard: (item: unknown) => item is T): T[] =>
  Array.isArray(value) ? value.filter(guard) : [];
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const titled = (v: unknown): TitledText[] =>
  arr(v, isObj)
    .map((o) => ({ title: str(o["title"]), description: str(o["description"]) }))
    .filter((t) => t.title || t.description);
const techGroups = (v: unknown): TechGroup[] =>
  arr(v, isObj)
    .map((o) => ({
      group: str(o["group"]),
      items: arr(o["items"], (i): i is string => typeof i === "string"),
    }))
    .filter((g) => g.group && g.items.length);
const technical = (v: unknown): TechnicalArea[] =>
  arr(v, isObj)
    .map((o) => ({ area: str(o["area"]), items: titled(o["items"]) }))
    .filter((a) => a.area && a.items.length);
const results = (v: unknown) =>
  arr(v, isObj)
    .map((o) => ({ value: str(o["value"]), label: str(o["label"]) }))
    .filter((r) => r.value && r.label);

export function mapService(r: Row<"services">): Service {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    kicker: r.kicker,
    summary: r.summary,
    description: r.description,
    capabilities: r.capabilities,
    technologies: r.technologies,
    deliverables: r.deliverables,
    visual: r.visual as Service["visual"],
    position: r.position,
  };
}
export function mapStage(r: Row<"process_stages">): ProcessStage {
  return {
    id: r.id,
    title: r.title,
    summary: r.summary,
    detail: r.detail,
    outputs: r.outputs,
    visualLabels: r.visual_labels,
    position: r.position,
  };
}
export function mapReview(r: Row<"reviews">): Review {
  return {
    id: r.id,
    name: r.name,
    role: r.role,
    company: r.company,
    quote: r.quote,
    rating: r.rating,
    source: r.source,
    sourceUrl: r.source_url,
    featured: r.featured,
    projectId: r.portfolio_project_id,
  };
}
export function mapProjectSummary(
  r: Row<"portfolio_projects">,
  categories: Category[],
): ProjectSummary {
  const category = categories.find((c) => c.id === r.category_id);
  const groups = techGroups(r.tech_groups);
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    category: category?.name ?? "",
    categorySlug: category?.slug ?? "",
    clientName: r.client_name,
    year: r.year,
    role: r.role,
    summary: r.summary,
    coverUrl: r.cover_url,
    coverAlt: r.cover_alt || `${r.title} — project cover`,
    featured: r.featured,
    technologies: [...new Set(groups.flatMap((g) => g.items))],
    results: results(r.results),
    status: r.status as ProjectSummary["status"],
  };
}
export function mapProjectDetail(
  r: Row<"portfolio_projects">,
  categories: Category[],
  media: Row<"portfolio_media">[],
  testimonials: Review[],
): ProjectDetail {
  return {
    ...mapProjectSummary(r, categories),
    overview: r.overview,
    keyFeatures: titled(r.key_features),
    problemsSolved: titled(r.problems_solved),
    techGroups: techGroups(r.tech_groups),
    roleDetail: r.role_detail,
    team: r.team,
    technicalDetails: technical(r.technical_details),
    futurePlans: r.future_plans,
    liveUrl: r.live_url,
    showExternalLink: r.show_external_link,
    preview: {
      mode: r.preview_mode as ProjectDetail["preview"]["mode"],
      url: r.preview_url,
      imageUrl: r.preview_image_url,
      videoUrl: r.preview_video_url,
      embeddable: r.preview_embeddable,
    },
    media: media
      .sort((a, b) => a.position - b.position)
      .map((m) => ({
        id: m.id,
        url: m.url,
        kind: m.kind as "image" | "video",
        alt: m.alt || m.caption || `${r.title} screen`,
        caption: m.caption,
        width: m.width,
        height: m.height,
      })),
    testimonials,
    seoTitle: r.seo_title,
    seoDescription: r.seo_description,
    ogImageUrl: r.og_image_url,
    publishedAt: r.published_at,
    updatedAt: r.updated_at,
  };
}
function mapSeo(r: Row<"seo_metadata">): SeoEntry {
  return {
    path: r.path,
    title: r.title,
    description: r.description,
    canonicalUrl: r.canonical_url,
    ogTitle: r.og_title,
    ogDescription: r.og_description,
    ogImageUrl: r.og_image_url,
    noindex: r.noindex,
  };
}

// ---------------------------------------------------------------- site data
async function fetchSiteData(supabase: TypedClient): Promise<SiteData> {
  const fb = fallbackSiteData();
  const [content, services, stages, categories, projects, reviews, faqs, seo] = await Promise.all([
    supabase.from("site_content").select("key,value"),
    supabase.from("services").select("*").eq("published", true).order("position"),
    supabase.from("process_stages").select("*").eq("published", true).order("position"),
    supabase.from("project_categories").select("*").order("position"),
    supabase.from("portfolio_projects").select("*").eq("status", "published").order("position"),
    supabase
      .from("reviews")
      .select("*")
      .eq("published", true)
      .eq("approved", true)
      .order("position"),
    supabase.from("faqs").select("*").eq("published", true).order("position"),
    supabase.from("seo_metadata").select("*"),
  ]);
  const anyOk = [content, services, stages, categories, projects].some((r) => !r.error);
  if (!anyOk) return fb;
  const docs = new Map((content.data ?? []).map((row) => [row.key, row.value]));
  const doc = <K extends ContentKey>(key: K) =>
    mergeDoc(fb[key] as object, docs.get(key)) as SiteData[K];
  const navigationStored = docs.get("navigation");
  const cats: Category[] = categories.error
    ? fb.categories
    : (categories.data ?? []).map((c) => ({ id: c.id, slug: c.slug, name: c.name }));
  return {
    source: "database",
    site: doc("site"),
    navigation: Array.isArray(navigationStored)
      ? (navigationStored as unknown[])
          .filter(isObj)
          .map((n) => ({ label: str(n["label"]), href: str(n["href"]) }))
          .filter((n) => n.label && n.href.startsWith("/"))
      : fb.navigation,
    home: doc("home"),
    about: doc("about"),
    challenge: doc("challenge"),
    footer: doc("footer"),
    services: services.error ? fb.services : (services.data ?? []).map(mapService),
    process: stages.error ? fb.process : (stages.data ?? []).map(mapStage),
    categories: cats,
    projects: projects.error ? [] : (projects.data ?? []).map((p) => mapProjectSummary(p, cats)),
    reviews: reviews.error ? [] : (reviews.data ?? []).map(mapReview),
    faqs: faqs.error
      ? fb.faqs
      : (faqs.data ?? []).map((f): Faq => ({
          id: f.id,
          scope: f.scope as Faq["scope"],
          question: f.question,
          answer: f.answer,
        })),
    seo: seo.error ? {} : Object.fromEntries((seo.data ?? []).map((s) => [s.path, mapSeo(s)])),
  };
}

// Server-side: just long enough to share one fetch between the loaders of a single request.
const TTL = 2_000;
let cache: { at: number; promise: Promise<SiteData> } | null = null;

/** Loads all public content in one round of parallel queries, cached for a minute. Never throws. */
export function loadSiteData(): Promise<SiteData> {
  if (cache && Date.now() - cache.at < TTL) return cache.promise;
  const supabase = getSupabase();
  const promise = supabase
    ? fetchSiteData(supabase).catch((error: unknown) => {
        console.error("[content] falling back to defaults:", error);
        return fallbackSiteData();
      })
    : Promise.resolve(fallbackSiteData());
  cache = { at: Date.now(), promise };
  return promise;
}


/** A single case study. Returns drafts only for signed-in admins (RLS decides). */
export async function loadProject(slug: string): Promise<ProjectDetail | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    const site = await loadSiteData();
    const { data: project, error } = await supabase
      .from("portfolio_projects")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();
    if (error || !project) return null;
    const [media, reviews] = await Promise.all([
      supabase.from("portfolio_media").select("*").eq("project_id", project.id).order("position"),
      supabase
        .from("reviews")
        .select("*")
        .eq("portfolio_project_id", project.id)
        .eq("published", true)
        .eq("approved", true)
        .order("position"),
    ]);
    return mapProjectDetail(
      project,
      site.categories,
      media.data ?? [],
      (reviews.data ?? []).map(mapReview),
    );
  } catch (error) {
    console.error("[content] project load failed:", error);
    return null;
  }
}

export async function loadRedirect(path: string): Promise<{ to: string; status: number } | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase
    .from("redirects")
    .select("to_path,status_code")
    .eq("from_path", path)
    .maybeSingle();
  return data ? { to: data.to_path, status: data.status_code } : null;
}

// ---------------------------------------------------------------- guides (Patch 15)
export function mapGuide(r: Row<"guides">): Guide {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    seoTitle: r.seo_title,
    metaDescription: r.meta_description,
    summary: r.summary,
    body: r.body,
    faqs: arr(r.faqs, isObj)
      .map((o) => ({ question: str(o["question"]).trim(), answer: str(o["answer"]).trim() }))
      .filter((f) => f.question && f.answer),
    sources: arr(r.sources, isObj)
      .map((o) => ({
        label: str(o["label"]).trim(),
        url: str(o["url"]).trim(),
        note: str(o["note"]).trim(),
      }))
      .filter((s) => s.label && (!s.url || /^https?:\/\//i.test(s.url))),
    lastChecked: r.last_checked ?? "",
    status: r.status === "published" ? "published" : "draft",
    publishedAt: r.published_at ?? "",
    updatedAt: r.updated_at,
  };
}

/** A single guide. Returns drafts only for signed-in admins (RLS decides). */
export async function loadGuide(slug: string): Promise<Guide | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from("guides")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();
    return error || !data ? null : mapGuide(data);
  } catch (error) {
    console.error("[content] guide load failed:", error);
    return null;
  }
}

/** Published guides, in Admin order. */
export async function loadGuides(): Promise<GuideSummary[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from("guides")
      .select("slug,title,summary,last_checked,updated_at")
      .eq("status", "published")
      .order("position")
      .order("title");
    if (error) return [];
    return (data ?? []).map((r) => ({
      slug: r.slug,
      title: r.title,
      summary: r.summary,
      lastChecked: r.last_checked ?? "",
      updatedAt: r.updated_at,
    }));
  } catch (error) {
    console.error("[content] guides load failed:", error);
    return [];
  }
}
