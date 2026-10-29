import { createFileRoute } from "@tanstack/react-router";
import { ServicesPage } from "@/components/studio/public-pages";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/services")({
  head: () =>
    pageHead(
      "Web app, SaaS & API development services",
      "Custom web application, SaaS, admin dashboard, e-commerce and REST API development with React, Next.js, Node.js and PostgreSQL by buildcraft.tech.",
      false,
      { path: "/services", breadcrumb: "Services" },
    ),
  component: ServicesPage,
});
