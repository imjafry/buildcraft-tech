import { createFileRoute } from "@tanstack/react-router";
import { CampaignsPage } from "@/components/admin/lead-intel/campaigns";

export const Route = createFileRoute("/admin/lead-intel/campaigns/")({
  component: CampaignsPage,
});
