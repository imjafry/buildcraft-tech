import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ContactPage } from "@/components/site/contact";
import { pageHead } from "@/lib/page-head";
import { loadSiteData } from "@/lib/content/load";

export const Route = createFileRoute("/contact")({
  validateSearch: z.object({ service: z.string().max(80).optional().catch(undefined) }),
  loader: () => loadSiteData(),
  head: ({ loaderData }) =>
    pageHead(
      "Start a project",
      "Tell BuildCraft about your web application, SaaS, dashboard, e-commerce or API project — goals, budget and timeline — and hear back from the engineer who would build it.",
      false,
      { path: "/contact", breadcrumb: "Contact", seo: loaderData?.seo["/contact"] },
    ),
  component: function ContactRoute() {
    const { service } = Route.useSearch();
    return <ContactPage service={service} />;
  },
});
