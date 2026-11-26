import { createFileRoute } from "@tanstack/react-router";
import { ServicesPage } from "@/components/site/pages";
import { pageHead } from "@/lib/page-head";
import { loadSiteData } from "@/lib/content/load";
import { SITE_URL, absoluteUrl } from "@/lib/seo";

export const Route = createFileRoute("/services")({
  loader: () => loadSiteData(),
  head: ({ loaderData }) =>
    pageHead(
      "Services — web apps, dashboards, e-commerce & APIs",
      "Web application, SaaS, admin dashboard, e-commerce and API development with React, Next.js, Node.js and SQL databases, from an independent engineering studio.",
      false,
      {
        path: "/services",
        breadcrumb: "Services",
        seo: loaderData?.seo["/services"],
        jsonLd: (loaderData?.services ?? []).map((s) => ({
          "@context": "https://schema.org",
          "@type": "Service",
          name: s.title,
          serviceType: s.kicker,
          description: s.description || s.summary,
          url: absoluteUrl(`/services#${s.slug}`),
          provider: { "@id": `${SITE_URL}/#organization` },
          areaServed: "Worldwide",
        })),
      },
    ),
  component: ServicesPage,
});
