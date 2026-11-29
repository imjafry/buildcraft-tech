import { createFileRoute } from "@tanstack/react-router";
import { AutomationPage } from "@/components/admin/lead-intel/automation";

export const Route = createFileRoute("/admin/lead-intel/automation")({
  component: AutomationPage,
});
