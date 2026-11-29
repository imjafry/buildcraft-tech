import { createFileRoute } from "@tanstack/react-router";
import { LeadsPage } from "@/components/admin/lead-intel/leads";

export const Route = createFileRoute("/admin/lead-intel/leads/")({
  component: LeadsPage,
});
