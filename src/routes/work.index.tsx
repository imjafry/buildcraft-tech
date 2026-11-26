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
      "Work — web apps, dashboards & e-commerce case studies",
      "Case studies of web applications, SaaS platforms, admin dashboards, e-commerce stores and APIs engineered by BuildCraft.",
      false,
      {
        path: "/work",
        breadcrumb: "Work",
        seo: loaderData?.seo["/work"],
        jsonLd: loaderData?.projects.length
          ? [
              {
                "@context": "https://schema.org",
                "@type": "ItemList",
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
