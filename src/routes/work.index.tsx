import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { WorkPage } from "@/components/site/work";
import { pageHead } from "@/lib/page-head";
import { siteData } from "@/lib/content/site-data";
import { absoluteUrl } from "@/lib/seo";

export const Route = createFileRoute("/work/")({
  validateSearch: z.object({
    category: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .max(60)
      .optional()
      .catch(undefined),
  }),
  loader: () => siteData(),
  head: ({ loaderData }) =>
    pageHead(
      "Case studies — web apps, websites & e-commerce",
      "Case studies of web applications, SaaS platforms, admin dashboards, e-commerce stores and APIs engineered by Buildcraft Studio.",
      false,
      {
        path: "/work",
        breadcrumb: "Work",
        seo: loaderData?.seo["/work"],
        webPage: { type: "CollectionPage" },
        jsonLd: loaderData?.projects.length
          ? [
              {
                "@context": "https://schema.org",
                "@type": "ItemList",
                "@id": `${absoluteUrl("/work")}#list`,
                name: "Case studies by Buildcraft Studio",
                itemListElement: loaderData.projects.map((p, i) => ({
                  "@type": "ListItem",
                  position: i + 1,
                  url: absoluteUrl(`/work/${p.slug}`),
                  name: p.title,
                })),
              },
            ]
          : [],
      },
    ),
  component: function WorkRoute() {
    const { category } = Route.useSearch();
    return <WorkPage category={category} />;
  },
});
