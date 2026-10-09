import { createFileRoute } from "@tanstack/react-router";
import { PipelinePage } from "@/components/studio/crm-leads";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/pipeline")({
  head: () =>
    pageHead("Lead pipeline preview", "Organize leads from discovery to won and lost deals.", true),
  component: PipelinePage,
});
