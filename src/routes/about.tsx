import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "@/components/studio/public-pages";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/about")({
  head: () =>
    pageHead(
      "About the studio",
      "Meet Jafry Mondol Deep, a full-stack developer based in Dhaka, working worldwide.",
      false,
    ),
  component: AboutPage,
});
