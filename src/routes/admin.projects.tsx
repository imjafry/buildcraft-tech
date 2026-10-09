import { createFileRoute } from "@tanstack/react-router";
import { RecordsPage } from "@/components/studio/crm-records";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/projects")({
  head: () =>
    pageHead(
      "Projects preview",
      "Manage studio projects and related records in the frontend preview.",
      true,
    ),
  component: () => <RecordsPage kind="projects" />,
});
