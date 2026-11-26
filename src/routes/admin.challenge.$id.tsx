import { createFileRoute } from "@tanstack/react-router";
import { ChallengeDetailPage } from "@/components/admin/challenge";

export const Route = createFileRoute("/admin/challenge/$id")({
  component: function Page() {
    const { id } = Route.useParams();
    return <ChallengeDetailPage key={id} id={id} />;
  },
});
