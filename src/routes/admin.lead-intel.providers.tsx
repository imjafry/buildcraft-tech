import { createFileRoute } from "@tanstack/react-router";
import { ProvidersPage } from "@/components/admin/lead-intel/providers";

export const Route = createFileRoute("/admin/lead-intel/providers")({
  component: ProvidersPage,
});
