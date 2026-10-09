import { createFileRoute } from "@tanstack/react-router";
import { ProcessPage } from "@/components/studio/public-pages";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/process")({
  head: () =>
    pageHead(
      "Our process",
      "Discover, design, build and launch digital products with a clear collaborative process.",
      false,
    ),
  component: ProcessPage,
});
