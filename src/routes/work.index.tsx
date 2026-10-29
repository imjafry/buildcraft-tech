import { createFileRoute } from "@tanstack/react-router";
import { WorkPage } from "@/components/studio/public-pages";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/work/")({
  head: () =>
    pageHead(
      "Portfolio — web apps, SaaS & dashboards",
      "Case studies of full-stack web applications, SaaS platforms, admin dashboards and e-commerce builds delivered by buildcraft.tech.",
      false,
      { path: "/work", breadcrumb: "Work" },
    ),
  component: WorkPage,
});
