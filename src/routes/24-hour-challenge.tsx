import { createFileRoute } from "@tanstack/react-router";
import { ChallengePage } from "@/components/site/challenge";
import { pageHead } from "@/lib/page-head";
import { siteData } from "@/lib/content/site-data";
import { IDS, absoluteUrl, ref } from "@/lib/seo";

export const Route = createFileRoute("/24-hour-challenge")({
  loader: () => siteData(),
  head: ({ loaderData }) => {
    const faqs = (loaderData?.faqs ?? []).filter((f) => f.scope === "challenge");
    const showcased = [...(loaderData?.projects ?? [])].sort(
      (a, b) => Number(b.featured) - Number(a.featured),
    );
    return pageHead(
      "24-hour website redesign challenge",
      "Get a redesigned homepage concept for your business website within 24 hours of accepting your brief — desktop and mobile, shared as a private preview.",
      false,
      {
        path: "/24-hour-challenge",
        breadcrumb: "24-hour challenge",
        seo: loaderData?.seo["/24-hour-challenge"],
        jsonLd: [
          {
            "@context": "https://schema.org",
            "@type": "Service",
            "@id": `${absoluteUrl("/24-hour-challenge")}#service`,
            name: "24-hour website redesign challenge",
            serviceType: "Website redesign",
            alternateName: "24-hour website redesign",
            description: loaderData?.challenge.intro,
            url: absoluteUrl("/24-hour-challenge"),
            provider: ref(IDS.organization),
            areaServed: "Worldwide",
            offers: {
              "@type": "Offer",
              name: "Redesigned homepage concept (private preview)",
              description:
                "A redesigned homepage concept, shared as a private preview within 24 hours after the request is accepted and the brief is complete. The complete functional website is a separate paid project.",
              price: "0",
              priceCurrency: "USD",
              availability: "https://schema.org/InStock",
              url: absoluteUrl("/24-hour-challenge"),
              seller: ref(IDS.organization),
            },
          },
          ...(showcased.length
            ? [
                {
                  "@context": "https://schema.org",
                  "@type": "ItemList",
                  name: "Websites designed and built by Buildcraft Studio",
                  itemListElement: showcased.map((p, i) => ({
                    "@type": "ListItem",
                    position: i + 1,
                    url: absoluteUrl(`/work/${p.slug}`),
                    name: p.title,
                  })),
                },
              ]
            : []),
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
