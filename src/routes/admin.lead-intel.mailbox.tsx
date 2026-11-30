import { createFileRoute } from "@tanstack/react-router";
import { MailboxPage } from "@/components/admin/lead-intel/mailbox";

export const Route = createFileRoute("/admin/lead-intel/mailbox")({
  component: MailboxPage,
});
