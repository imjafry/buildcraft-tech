import { absoluteUrl, breadcrumbJsonLd } from "./seo";

interface PageHeadOptions {
  path?: string;
  type?: "website" | "article";
  jsonLd?: object[];
  breadcrumb?: string;
}

export function pageHead(
  title: string,
  description: string,
  privatePage = false,
  options: PageHeadOptions = {},
) {
  const fullTitle = `${title} — buildcraft.tech`;
  const url = options.path ? absoluteUrl(options.path) : undefined;
  const jsonLd = [
    ...(options.jsonLd ?? []),
    ...(options.path && options.breadcrumb
      ? [breadcrumbJsonLd([{ name: options.breadcrumb, path: options.path }])]
      : []),
  ];
  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: description },
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: description },
      { property: "og:type", content: options.type ?? "website" },
      ...(url ? [{ property: "og:url", content: url }] : []),
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: fullTitle },
      { name: "twitter:description", content: description },
      ...(privatePage ? [{ name: "robots", content: "noindex, nofollow" }] : []),
    ],
    links: url && !privatePage ? [{ rel: "canonical", href: url }] : [],
    scripts: privatePage
      ? []
      : jsonLd.map((data) => ({ type: "application/ld+json", children: JSON.stringify(data) })),
  };
}
