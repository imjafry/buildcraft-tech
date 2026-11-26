import { createFileRoute } from "@tanstack/react-router";
import { ChallengeListPage } from "@/components/admin/challenge";

export const Route = createFileRoute("/admin/challenge/")({
  component: ChallengeListPage,
});
