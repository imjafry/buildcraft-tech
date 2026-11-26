import { createFileRoute } from "@tanstack/react-router";
import { PipelinePage } from "@/components/admin/pipeline";

export const Route = createFileRoute("/admin/pipeline")({
  component: PipelinePage,
});
