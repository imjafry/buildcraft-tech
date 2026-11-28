import { defaultSite } from "@/data/defaults";
import type { SiteSettings } from "@/lib/content/types";

export const SITE_URL = "https://buildcraft.tech";
export const DEFAULT_OG_IMAGE = "/og/buildcraft-og.png";
export const absoluteUrl = (path = "/") =>
  /^https?:\/\//.test(path) ? path : `${SITE_URL}${path === "/" ? "" : path}`;

export function personJsonLd(site: SiteSettings = defaultSite) {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${SITE_URL}/#founder`,
    name: site.founder,
    jobTitle: site.founderRole,
    url: `${SITE_URL}/about`,
    worksFor: { "@id": `${SITE_URL}/#organization` },
    homeLocation: { "@type": "Place", name: site.location },
    knowsLanguage: ["en", "bn", "hi"],
    knowsAbout: ["React", "Next.js", "React Native", "TypeScript", "Node.js", "Supabase"],
    sameAs: site.socials.map((l) => l.href),
  };
}

export function organizationJsonLdFor(site: SiteSettings = defaultSite) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "@id": `${SITE_URL}/#organization`,
    name: site.name,
    url: SITE_URL,
    logo: `${SITE_URL}/brand/buildcraft-icon.png`,
    image: absoluteUrl(DEFAULT_OG_IMAGE),
    description: site.description,
    founder: { "@id": `${SITE_URL}/#founder` },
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
    sameAs: site.socials.map((l) => l.href),
  };
}
export const organizationJsonLd = organizationJsonLdFor();

export const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: SITE_URL,
  name: "BuildCraft",
  alternateName: "buildcraft.tech",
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
  "/contact",
  "/privacy",
];
