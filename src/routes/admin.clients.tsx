import { createFileRoute } from "@tanstack/react-router";
import { RecordsPage } from "@/components/studio/crm-records";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/clients")({
  head: () =>
    pageHead(
      "Clients preview",
      "Manage studio clients and related records in the frontend preview.",
      true,
    ),
  component: () => <RecordsPage kind="clients" />,
});
