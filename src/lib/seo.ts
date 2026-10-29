import { socialLinks, studio } from "@/data/studio";

export const SITE_URL = "https://buildcraft.tech";
export const absoluteUrl = (path = "/") => `${SITE_URL}${path === "/" ? "" : path}`;

export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  "@id": `${SITE_URL}/#organization`,
  name: studio.name,
  url: SITE_URL,
  logo: `${SITE_URL}/apple-touch-icon.png`,
  image: `${SITE_URL}/apple-touch-icon.png`,
  description: studio.description,
  founder: { "@type": "Person", name: studio.owner, sameAs: socialLinks.map((l) => l.href) },
  address: { "@type": "PostalAddress", addressLocality: "Dhaka", addressCountry: "BD" },
  areaServed: "Worldwide",
  knowsAbout: ["Web application development", "SaaS development", "React", "Next.js", "Node.js", "E-commerce development", "API development", "Admin dashboards"],
  sameAs: socialLinks.map((l) => l.href),
};

export const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: SITE_URL,
  name: studio.name,
  publisher: { "@id": `${SITE_URL}/#organization` },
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

/** Public routes listed in the sitemap. Keep in sync with public route files. */
export const publicPaths = ["/", "/work", "/services", "/process", "/about", "/contact", "/privacy"];
