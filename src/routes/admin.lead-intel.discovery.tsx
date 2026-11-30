import { createFileRoute } from "@tanstack/react-router";
import { DiscoveryPage } from "@/components/admin/lead-intel/discovery";

export const Route = createFileRoute("/admin/lead-intel/discovery")({
  component: DiscoveryPage,
});
