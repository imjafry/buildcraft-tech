import { createFileRoute } from "@tanstack/react-router";
import { GuideList } from "@/components/site/guide";
import { getGuidesFn } from "@/lib/content/site-data";
import { pageHead } from "@/lib/page-head";

export const Route = createFileRoute("/guides/")({
  loader: () => getGuidesFn(),
  head: ({ loaderData }) =>
    pageHead(
      "Guides: website redesign, costs and building web products",
      "Answer-first guides by Jafry Mondol Deep, founder of Buildcraft Studio: website redesign, what it costs, and building web apps and React Native mobile apps.",
      // Kept out of search until the first guide is published.
      !loaderData?.length,
      { path: "/guides", breadcrumb: "Guides", webPage: { type: "CollectionPage" } },
    ),
  component: function GuidesRoute() {
    return <GuideList guides={Route.useLoaderData()} />;
  },
});
