import { createFileRoute } from "@tanstack/react-router";
import { WhatsAppPage } from "@/components/admin/lead-intel/whatsapp";

export const Route = createFileRoute("/admin/lead-intel/whatsapp")({
  component: WhatsAppPage,
});
