import { createFileRoute } from "@tanstack/react-router";
import { WorkPage } from "@/components/studio/public-pages";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/work/")({
  head: () =>
    pageHead(
      "Selected work",
      "Explore full-stack web applications, dashboards and e-commerce projects.",
      false,
    ),
  component: WorkPage,
});
