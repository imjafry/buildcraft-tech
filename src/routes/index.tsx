import { createFileRoute } from "@tanstack/react-router";
import { StudioHome } from "@/components/studio/studio-home";
import { pageHead } from "@/lib/page-head";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Full-stack web development studio",
      "buildcraft.tech builds custom web applications, SaaS platforms, admin dashboards, e-commerce stores and APIs with React, Next.js and Node.js for startups and brands worldwide.",
      false,
      { path: "/", jsonLd: [organizationJsonLd, websiteJsonLd] },
    ),
  component: StudioHome,
});
