import { absoluteUrl, breadcrumbJsonLd, DEFAULT_OG_IMAGE } from "./seo";
import type { SeoEntry } from "./content/types";

interface PageHeadOptions {
  path?: string | undefined;
  type?: "website" | "article" | undefined;
  jsonLd?: object[] | undefined;
  breadcrumb?: string | undefined;
  /** Overrides managed in the admin SEO module. */
  seo?: SeoEntry | undefined;
  image?: string | undefined;
  imageAlt?: string | undefined;
}

const clip = (value: string, max: number) =>
  value.length > max ? `${value.slice(0, max - 1).trimEnd()}…` : value;

/** Builds title, description, canonical, Open Graph, Twitter and JSON-LD tags for a route. */
export function pageHead(
  title: string,
  description: string,
  privatePage = false,
  options: PageHeadOptions = {},
) {
  const seo = options.seo;
  const baseTitle = seo?.title || title;
  const fullTitle = baseTitle.includes("BuildCraft") ? baseTitle : `${baseTitle} — BuildCraft`;
  const desc = clip(seo?.description || description, 320);
  const url = options.path ? absoluteUrl(options.path) : undefined;
  const canonical = seo?.canonicalUrl ? absoluteUrl(seo.canonicalUrl) : url;
  const image = absoluteUrl(seo?.ogImageUrl || options.image || DEFAULT_OG_IMAGE);
  const noindex = privatePage || seo?.noindex;
  const jsonLd = [
    ...(options.jsonLd ?? []),
    ...(options.path && options.breadcrumb
      ? [breadcrumbJsonLd([{ name: options.breadcrumb, path: options.path }])]
      : []),
  ];
  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: desc },
      { property: "og:title", content: seo?.ogTitle || fullTitle },
      { property: "og:description", content: seo?.ogDescription || desc },
      { property: "og:type", content: options.type ?? "website" },
      ...(canonical ? [{ property: "og:url", content: canonical }] : []),
      { property: "og:image", content: image },
      ...(image === absoluteUrl(DEFAULT_OG_IMAGE)
        ? [
            { property: "og:image:width", content: "1200" },
            { property: "og:image:height", content: "630" },
          ]
        : []),
      { property: "og:image:alt", content: options.imageAlt || fullTitle },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: seo?.ogTitle || fullTitle },
      { name: "twitter:description", content: seo?.ogDescription || desc },
      { name: "twitter:image", content: image },
      ...(noindex
        ? [{ name: "robots", content: "noindex, nofollow" }]
        : [{ name: "robots", content: "index, follow, max-image-preview:large" }]),
    ],
    links: canonical && !noindex ? [{ rel: "canonical", href: canonical }] : [],
    scripts: noindex
      ? []
      : jsonLd.map((data) => ({ type: "application/ld+json", children: JSON.stringify(data) })),
  };
}
