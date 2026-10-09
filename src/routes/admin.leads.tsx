import { createFileRoute } from "@tanstack/react-router";
import { LeadsPage } from "@/components/studio/crm-leads";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/leads")({
  head: () =>
    pageHead(
      "Leads preview",
      "Search leads, manage follow-ups, view notes and convert leads to clients.",
      true,
    ),
  component: LeadsPage,
});
