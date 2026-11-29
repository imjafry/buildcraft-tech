import { createFileRoute } from "@tanstack/react-router";
import { CampaignDetailPage } from "@/components/admin/lead-intel/campaigns";

export const Route = createFileRoute("/admin/lead-intel/campaigns/$id")({
  component: function Page() {
    const { id } = Route.useParams();
    return <CampaignDetailPage key={id} id={id} />;
  },
});
