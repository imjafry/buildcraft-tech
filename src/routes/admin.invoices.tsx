import { createFileRoute } from "@tanstack/react-router";
import { RecordsPage } from "@/components/studio/crm-records";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/invoices")({
  head: () =>
    pageHead(
      "Invoices preview",
      "Manage studio invoices and related records in the frontend preview.",
      true,
    ),
  component: () => <RecordsPage kind="invoices" />,
});
