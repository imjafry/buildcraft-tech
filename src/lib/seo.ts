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
} as const;

/** sameAs links: swaps any non-canonical Upwork URL for the canonical one and removes duplicates. */
function profileLinks(site: SiteSettings, extra: string[] = []) {
  const links = site.socials.map((l) =>
    /upwork\.com\/freelancers\/(?!~)/i.test(l.href) ? ENTITY.upworkUrl : l.href.trim(),
  );
  return [...new Set([...links, ENTITY.upworkUrl, ...extra])];
}

export function personJsonLd(site: SiteSettings = defaultSite) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${SITE_URL}/#founder`,
    name: ENTITY.founderName,
    alternateName: [...ENTITY.founderAlternateNames],
    jobTitle: site.founderRole,
    url: `${SITE_URL}/about`,
    worksFor: { "@id": `${SITE_URL}/#organization` },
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
    "@id": `${SITE_URL}/#organization`,
    name: ENTITY.organizationName,
    alternateName: [...ENTITY.organizationAlternateNames],
    slogan: ENTITY.slogan,
    url: SITE_URL,
    logo: `${SITE_URL}/brand/buildcraft-icon.png`,
    image: absoluteUrl(DEFAULT_OG_IMAGE),
    description: site.description,
    founder: { "@type": "Person", "@id": `${SITE_URL}/#founder`, name: ENTITY.founderName },
    ...(site.email ? { email: site.email } : {}),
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
    sameAs: profileLinks(site, [ENTITY.linkedinCompanyUrl]),
  };
}
export const organizationJsonLd = organizationJsonLdFor();

export const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: SITE_URL,
  name: ENTITY.organizationName,
  alternateName: ["BuildCraft", "buildcraft.tech"],
  publisher: { "@id": `${SITE_URL}/#organization` },
  inLanguage: "en",
};

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...items].map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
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
