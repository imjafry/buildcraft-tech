import { createFileRoute } from "@tanstack/react-router";
import { ProcessPage } from "@/components/studio/public-pages";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/process")({
  head: () =>
    pageHead(
      "Our development process",
      "How buildcraft.tech discovers, designs, builds and launches web applications — a clear, collaborative software development process from idea to launch.",
      false,
      { path: "/process", breadcrumb: "Process" },
    ),
  component: ProcessPage,
});
