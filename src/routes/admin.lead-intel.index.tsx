import { createFileRoute } from "@tanstack/react-router";
import { OverviewPage } from "@/components/admin/lead-intel/overview";

export const Route = createFileRoute("/admin/lead-intel/")({
  component: OverviewPage,
});
