import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "@/components/site/pages";
import { pageHead } from "@/lib/page-head";
import { loadSiteData } from "@/lib/content/load";
import { personJsonLd } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  loader: () => loadSiteData(),
  head: ({ loaderData }) =>
    pageHead(
      "About — Jafry Mondol Deep, founder",
      "BuildCraft is a founder-led engineering studio in Dhaka, Bangladesh. Meet Jafry Mondol Deep, the full-stack engineer who plans, designs and builds every project.",
      false,
      {
        path: "/about",
        breadcrumb: "About",
        seo: loaderData?.seo["/about"],
        image: loaderData?.about.portraitUrl || undefined,
        jsonLd: [personJsonLd(loaderData?.site)],
      },
    ),
  component: AboutPage,
});
