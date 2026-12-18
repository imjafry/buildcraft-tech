import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/home";
import { pageHead } from "@/lib/page-head";
import { organizationJsonLdFor, websiteJsonLd } from "@/lib/seo";
import { siteData } from "@/lib/content/site-data";

export const Route = createFileRoute("/")({
  loader: () => siteData(),
  head: ({ loaderData }) =>
    pageHead(
      "BuildCraft — Web app & SaaS development studio",
      "Independent studio engineering web apps, SaaS platforms, admin dashboards, e-commerce and APIs with React, Next.js and Node.js, for startups and brands worldwide.",
      false,
      {
        path: "/",
        jsonLd: [organizationJsonLdFor(loaderData?.site), websiteJsonLd],
        seo: loaderData?.seo["/"],
      },
    ),
  component: HomePage,
});
