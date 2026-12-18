import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ContactPage } from "@/components/site/contact";
import { pageHead } from "@/lib/page-head";
import { siteData } from "@/lib/content/site-data";

export const Route = createFileRoute("/contact")({
  validateSearch: z.object({ service: z.string().max(80).optional().catch(undefined) }),
  loader: () => siteData(),
  head: ({ loaderData }) =>
    pageHead(
      "Start a web app, SaaS or e-commerce project",
      "Tell Buildcraft Studio about your web app, SaaS, dashboard, e-commerce or API project — goals, budget, timeline — and hear back from the engineer who would build it.",
      false,
      {
        path: "/contact",
        breadcrumb: "Contact",
        seo: loaderData?.seo["/contact"],
        webPage: { type: "ContactPage" },
      },
    ),
  component: function ContactRoute() {
    const { service } = Route.useSearch();
    return <ContactPage service={service} />;
  },
});
