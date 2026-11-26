import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "@/components/site/pages";
import { pageHead } from "@/lib/page-head";
import { siteData } from "@/lib/content/site-data";
import { personJsonLd } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  loader: () => siteData(),
  head: ({ loaderData }) =>
    pageHead(
      "About — Jafry Mondol Deep, senior full-stack engineer",
      "Jafry Mondol Deep builds web and mobile products with React, Next.js, React Native and AI. Seven years of engineering, Top Rated on Upwork, founder of BuildCraft.",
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
