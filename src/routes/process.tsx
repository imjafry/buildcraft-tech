import { createFileRoute } from "@tanstack/react-router";
import { ProcessPage } from "@/components/site/pages";
import { pageHead } from "@/lib/page-head";
import { siteData } from "@/lib/content/site-data";

export const Route = createFileRoute("/process")({
  loader: () => siteData(),
  head: ({ loaderData }) =>
    pageHead(
      "Process — from first idea to launch",
      "How Buildcraft Studio discovers, designs, builds and launches digital products: the stages, milestones and deliverables of working together.",
      false,
      { path: "/process", breadcrumb: "Process", seo: loaderData?.seo["/process"] },
    ),
  component: ProcessPage,
});
