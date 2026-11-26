import { createFileRoute } from "@tanstack/react-router";
import { ActivityPage } from "@/components/admin/settings";

export const Route = createFileRoute("/admin/activity")({
  component: ActivityPage,
});
