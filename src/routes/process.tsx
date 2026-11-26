import { createFileRoute } from "@tanstack/react-router";
import { ProcessPage } from "@/components/site/pages";
import { pageHead } from "@/lib/page-head";
import { loadSiteData } from "@/lib/content/load";

export const Route = createFileRoute("/process")({
  loader: () => loadSiteData(),
  head: ({ loaderData }) =>
    pageHead(
      "Process — from first idea to launch",
      "How BuildCraft discovers, designs, builds and launches digital products: the stages, milestones and deliverables of working together.",
      false,
      { path: "/process", breadcrumb: "Process", seo: loaderData?.seo["/process"] },
    ),
  component: ProcessPage,
});
