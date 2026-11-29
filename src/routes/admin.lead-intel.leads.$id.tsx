import { createFileRoute } from "@tanstack/react-router";
import { LeadDetailPage } from "@/components/admin/lead-intel/lead-detail";

export const Route = createFileRoute("/admin/lead-intel/leads/$id")({
  component: function Page() {
    const { id } = Route.useParams();
    return <LeadDetailPage key={id} id={id} />;
  },
});
