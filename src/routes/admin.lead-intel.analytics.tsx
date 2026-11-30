import { createFileRoute } from "@tanstack/react-router";
import { AnalyticsPage } from "@/components/admin/lead-intel/analytics";

export const Route = createFileRoute("/admin/lead-intel/analytics")({
  component: AnalyticsPage,
});
