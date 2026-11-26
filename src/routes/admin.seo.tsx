import { createFileRoute } from "@tanstack/react-router";
import { SeoPage } from "@/components/admin/seo";

export const Route = createFileRoute("/admin/seo")({
  component: SeoPage,
});
