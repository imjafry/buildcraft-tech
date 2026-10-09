import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "@/components/studio/crm-dashboard";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/")({
  head: () =>
    pageHead(
      "CRM dashboard preview",
      "Studio revenue, lead sources, recent activity and tasks.",
      true,
    ),
  component: DashboardPage,
});
