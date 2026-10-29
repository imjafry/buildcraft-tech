import { createFileRoute } from "@tanstack/react-router";
import { ContactPage } from "@/components/studio/contact-page";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/contact")({
  head: () =>
    pageHead(
      "Hire a full-stack developer",
      "Start your web app, SaaS, dashboard or e-commerce project with buildcraft.tech. Share goals, budget and timeline and get a reply within one business day.",
      false,
      { path: "/contact", breadcrumb: "Contact" },
    ),
  component: ContactPage,
});
