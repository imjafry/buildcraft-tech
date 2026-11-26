import { createFileRoute } from "@tanstack/react-router";
import { PortfolioEditorPage } from "@/components/admin/portfolio";

export const Route = createFileRoute("/admin/portfolio/$id")({
  component: function Page() {
    const { id } = Route.useParams();
    return <PortfolioEditorPage key={id} id={id} />;
  },
});
