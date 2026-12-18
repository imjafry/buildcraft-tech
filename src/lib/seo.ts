import { defaultSite } from "@/data/defaults";
import type { SiteSettings } from "@/lib/content/types";

export const SITE_URL = "https://buildcraft.tech";
export const DEFAULT_OG_IMAGE = "/og/buildcraft-og.png";
export const absoluteUrl = (path = "/") =>
  /^https?:\/\//.test(path) ? path : `${SITE_URL}${path === "/" ? "" : path}`;

/** Canonical entity facts for structured data, independent of the display fields edited in the CMS. */
export const ENTITY = {
  founderName: "Jafry Mondol Deep",
  founderAlternateNames: ["Jafry"],
  organizationName: "Buildcraft Studio",
  organizationAlternateNames: ["BuildCraft", "BuildCraft Studio"],
  upworkUrl: "https://www.upwork.com/freelancers/~01d69a42b78b6bb20f",
  linkedinCompanyUrl: "https://www.linkedin.com/company/buildcraft-studio",
  slogan: "We engineer digital products that scale.",
  /** Old profiles that now redirect to the entity home; never listed in sameAs (Patch 17). */
  retiredProfileHosts: ["jafry.netlify.app"],
  /** Entity home: the page that describes the founder (Patch 05). */
  founderHomePath: "/jafry-mondol-deep",
} as const;

/** Date the fact sheet (/jafry-mondol-deep) was last checked. Update it whenever its facts change. */
export const FACT_SHEET_UPDATED = "2026-12-18";

/** Stable @id values for the entity graph. Every node refers to these instead of repeating names. */
export const IDS = {
  organization: `${SITE_URL}/#organization`,
  founder: `${SITE_URL}/#founder`,
  website: `${SITE_URL}/#website`,
} as const;
export const ref = (id: string) => ({ "@id": id });

/** True for links to old profiles that now redirect to the entity home. */
export const isRetiredProfile = (href: string) => {
  try {
    return (ENTITY.retiredProfileHosts as readonly string[]).includes(new URL(href).hostname);
  } catch {
    return false;
  }
};

/** sameAs links: swaps any non-canonical Upwork URL for the canonical one, drops retired profiles and removes duplicates. */
function profileLinks(site: SiteSettings, extra: string[] = []) {
  const links = site.socials
    .filter((l) => !isRetiredProfile(l.href))
    .map((l) =>
      /upwork\.com\/freelancers\/(?!~)/i.test(l.href) ? ENTITY.upworkUrl : l.href.trim(),
    );
  return [...new Set([...links, ENTITY.upworkUrl, ...extra])];
}

export function personJsonLd(site: SiteSettings = defaultSite) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": IDS.founder,
    name: ENTITY.founderName,
    alternateName: [...ENTITY.founderAlternateNames],
    jobTitle: site.founderRole,
    url: absoluteUrl(ENTITY.founderHomePath),
    mainEntityOfPage: ref(`${absoluteUrl(ENTITY.founderHomePath)}#page`),
    worksFor: ref(IDS.organization),
    homeLocation: { "@type": "Place", name: site.location },
    knowsLanguage: ["en", "bn", "hi"],
    knowsAbout: [
      "React",
      "Next.js",
      "React Native",
      "TypeScript",
      "Node.js",
      "Supabase",
      "Vue",
      "Tailwind CSS",
      "PostgreSQL",
      "MySQL",
      "OpenCart",
      "Expo",
      "Firebase",
      "Stripe",
      "LLM integration (Claude, OpenAI and Gemini APIs)",
      "Website redesign",
    ],
    alumniOf: { "@type": "CollegeOrUniversity", name: "Southeast University" },
    sameAs: profileLinks(site),
  };
}

export function organizationJsonLdFor(site: SiteSettings = defaultSite) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "@id": IDS.organization,
    name: ENTITY.organizationName,
    alternateName: [...ENTITY.organizationAlternateNames],
    slogan: ENTITY.slogan,
    url: SITE_URL,
    logo: `${SITE_URL}/brand/buildcraft-icon.png`,
    image: absoluteUrl(DEFAULT_OG_IMAGE),
    description: site.description,
    founder: ref(IDS.founder),
    ...(site.email ? { email: site.email } : {}),
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "sales",
      url: absoluteUrl("/contact"),
      ...(site.email ? { email: site.email } : {}),
      availableLanguage: ["en", "bn", "hi"],
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: site.location.split(",")[0]?.trim(),
      addressCountry: "BD",
    },
    areaServed: "Worldwide",
    knowsAbout: [
      "Web application development",
      "SaaS development",
      "Admin dashboards",
      "E-commerce development",
      "API development",
      "React",
      "Next.js",
      "Node.js",
    ],
    // Only the studio's own profiles. Personal profiles (Upwork, GitHub, personal LinkedIn,
    // portfolio) belong to the founder's Person node, so the two entities stay distinct.
    sameAs: [ENTITY.linkedinCompanyUrl],
  };
}
export const organizationJsonLd = organizationJsonLdFor();

export const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": IDS.website,
  url: SITE_URL,
  name: ENTITY.organizationName,
  alternateName: ["BuildCraft", "buildcraft.tech"],
  publisher: ref(IDS.organization),
  inLanguage: "en",
};

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  const last = items[items.length - 1];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    ...(last ? { "@id": `${absoluteUrl(last.path)}#breadcrumb` } : {}),
    itemListElement: [{ name: "Home", path: "/" }, ...items].map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export type WebPageType = "WebPage" | "AboutPage" | "ContactPage" | "CollectionPage";

/** The WebPage node that ties a page to the site, the studio and its breadcrumb trail. */
export function webPageJsonLd(options: {
  path: string;
  name: string;
  description: string;
  type?: WebPageType | undefined;
  about?: string | undefined;
  mainEntity?: string | undefined;
}) {
  const url = absoluteUrl(options.path);
  return {
    "@context": "https://schema.org",
    "@type": options.type ?? "WebPage",
    "@id": `${url}#page`,
    url,
    name: options.name,
    description: options.description,
    inLanguage: "en",
    isPartOf: ref(IDS.website),
    publisher: ref(IDS.organization),
    about: ref(options.about ?? IDS.organization),
    ...(options.mainEntity ? { mainEntity: ref(options.mainEntity) } : {}),
    ...(options.path !== "/" ? { breadcrumb: ref(`${url}#breadcrumb`) } : {}),
  };
}

/** Public routes listed in the sitemap (project pages are added from the database). */
export const publicPaths = [
  "/",
  "/work",
  "/services",
  "/process",
  "/about",
  "/24-hour-challenge",
  "/jafry-mondol-deep",
  "/contact",
  "/privacy",
];
