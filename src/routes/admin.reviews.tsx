import { createFileRoute } from "@tanstack/react-router";
import { AdminReviewsPage } from "@/components/studio/crm-records";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/reviews")({
  head: () =>
    pageHead("Manage reviews preview", "Edit, feature and publish studio client reviews.", true),
  component: AdminReviewsPage,
});
