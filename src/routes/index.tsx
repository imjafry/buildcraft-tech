import { createFileRoute } from "@tanstack/react-router";
import { StudioHome } from "@/components/studio/studio-home";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Jafry Mondol Deep — Full-stack Engineering Studio" },
      {
        name: "description",
        content:
          "Full-stack engineering for startups and brands. Jafry Mondol Deep builds scalable web applications, dashboards, e-commerce and APIs from Dhaka, worldwide.",
      },
      { property: "og:title", content: "Jafry Mondol Deep — Digital Products That Scale" },
      {
        property: "og:description",
        content: "Independent full-stack engineering for startups and brands worldwide.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StudioHome,
});
