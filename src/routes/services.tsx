import { createFileRoute } from "@tanstack/react-router";
import { ServicesPage } from "@/components/site/pages";
import { pageHead } from "@/lib/page-head";
import { siteData } from "@/lib/content/site-data";
import { SITE_URL, absoluteUrl } from "@/lib/seo";

export const Route = createFileRoute("/services")({
  loader: () => siteData(),
  head: ({ loaderData }) =>
    pageHead(
      "Web app, dashboard, e-commerce & API development",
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
          provider: {
            "@type": "Organization",
            "@id": `${SITE_URL}/#organization`,
            name: "Buildcraft Studio",
            url: SITE_URL,
          },
          areaServed: "Worldwide",
        })),
      },
    ),
  component: ServicesPage,
});
