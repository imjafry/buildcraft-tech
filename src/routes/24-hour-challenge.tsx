import { createFileRoute } from "@tanstack/react-router";
import { ChallengePage } from "@/components/site/challenge";
import { pageHead } from "@/lib/page-head";
import { siteData } from "@/lib/content/site-data";
import { SITE_URL, absoluteUrl } from "@/lib/seo";

export const Route = createFileRoute("/24-hour-challenge")({
  loader: () => siteData(),
  head: ({ loaderData }) => {
    const faqs = (loaderData?.faqs ?? []).filter((f) => f.scope === "challenge");
    return pageHead(
      "24-hour website redesign challenge",
      "Submit your website. Once your request is accepted and the brief is complete, BuildCraft designs a redesigned website concept within 24 hours and sends you a private preview.",
      false,
      {
        path: "/24-hour-challenge",
        breadcrumb: "24-hour challenge",
        seo: loaderData?.seo["/24-hour-challenge"],
        jsonLd: [
          {
            "@context": "https://schema.org",
            "@type": "Service",
            name: "24-hour website redesign challenge",
            serviceType: "Website redesign concept",
            description: loaderData?.challenge.intro,
            url: absoluteUrl("/24-hour-challenge"),
            provider: { "@id": `${SITE_URL}/#organization` },
            areaServed: "Worldwide",
          },
          ...(faqs.length
            ? [
                {
                  "@context": "https://schema.org",
                  "@type": "FAQPage",
                  mainEntity: faqs.map((f) => ({
                    "@type": "Question",
                    name: f.question,
                    acceptedAnswer: { "@type": "Answer", text: f.answer },
                  })),
                },
              ]
            : []),
        ],
      },
    );
  },
  component: ChallengePage,
});
