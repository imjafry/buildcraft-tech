import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/home";
import { pageHead } from "@/lib/page-head";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { siteData } from "@/lib/content/site-data";

export const Route = createFileRoute("/")({
  loader: () => siteData(),
  head: ({ loaderData }) =>
    pageHead(
      "Digital product engineering studio",
      "BuildCraft is an independent engineering studio building web applications, SaaS platforms, admin dashboards, e-commerce stores and APIs with React, Next.js and Node.js for startups and brands worldwide.",
      false,
      { path: "/", jsonLd: [organizationJsonLd, websiteJsonLd], seo: loaderData?.seo["/"] },
    ),
  component: HomePage,
});
