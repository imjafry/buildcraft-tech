import { createFileRoute } from "@tanstack/react-router";
import { LiSettingsPage } from "@/components/admin/lead-intel/settings";

export const Route = createFileRoute("/admin/lead-intel/settings")({
  component: LiSettingsPage,
});
