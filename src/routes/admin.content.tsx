import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ContentPage } from "@/components/admin/content";

export const Route = createFileRoute("/admin/content")({
  validateSearch: z.object({ section: z.string().max(30).optional().catch(undefined) }),
  component: function Page() {
    const { section } = Route.useSearch();
    return <ContentPage section={section} />;
  },
});
