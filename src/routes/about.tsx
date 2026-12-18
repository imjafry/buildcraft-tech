import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "@/components/site/pages";
import { pageHead } from "@/lib/page-head";
import { siteData } from "@/lib/content/site-data";
import { IDS, personJsonLd } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  loader: () => siteData(),
  head: ({ loaderData }) =>
    pageHead(
      "About Jafry Mondol Deep, senior full-stack engineer",
      "Jafry Mondol Deep builds web and mobile products with React, Next.js, React Native and AI. 7+ years of engineering, Top Rated Plus on Upwork, founder of Buildcraft Studio.",
      false,
      {
        path: "/about",
        breadcrumb: "About",
        seo: loaderData?.seo["/about"],
        image: loaderData?.about.portraitUrl || undefined,
        webPage: { type: "AboutPage", about: IDS.founder, mainEntity: IDS.founder },
        jsonLd: [personJsonLd(loaderData?.site)],
      },
    ),
  component: AboutPage,
});
