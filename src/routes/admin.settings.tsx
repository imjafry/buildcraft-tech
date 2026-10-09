import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/components/studio/crm-records";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/settings")({
  head: () =>
    pageHead(
      "Studio settings preview",
      "Profile, notifications, email templates and integrations.",
      true,
    ),
  component: SettingsPage,
});
