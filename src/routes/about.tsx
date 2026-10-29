import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "@/components/studio/public-pages";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/about")({
  head: () =>
    pageHead(
      "About buildcraft.tech — full-stack studio",
      "Meet Jafry Mondol Deep, founder of buildcraft.tech — a full-stack web development studio in Dhaka building React, Next.js and Node products for clients worldwide.",
      false,
      { path: "/about", breadcrumb: "About" },
    ),
  component: AboutPage,
});
