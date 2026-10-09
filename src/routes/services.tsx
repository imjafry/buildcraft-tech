import { createFileRoute } from "@tanstack/react-router";
import { ServicesPage } from "@/components/studio/public-pages";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/services")({
  head: () =>
    pageHead(
      "Full-stack services",
      "Web applications, dashboards, e-commerce and backend engineering for startups and brands.",
      false,
    ),
  component: ServicesPage,
});
