import { createFileRoute } from "@tanstack/react-router";
import { ContactPage } from "@/components/studio/contact-page";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/contact")({
  head: () =>
    pageHead(
      "Start a project",
      "Prepare a project inquiry for the studio with your goals, budget and timeline.",
      false,
    ),
  component: ContactPage,
});
