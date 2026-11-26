import { createFileRoute } from "@tanstack/react-router";
import { InvoicesPage } from "@/components/admin/invoices";

export const Route = createFileRoute("/admin/invoices")({
  component: InvoicesPage,
});
