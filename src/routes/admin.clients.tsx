import { createFileRoute } from "@tanstack/react-router";
import { ClientsPage } from "@/components/studio/crm-workspace";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/clients")({
  head: () =>
    pageHead(
      "Clients preview",
      "Manage studio clients and related records in the frontend preview.",
      true,
    ),
  component: ClientsPage,
});
