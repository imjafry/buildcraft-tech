import { createFileRoute } from "@tanstack/react-router";
import { ProjectsPage } from "@/components/studio/crm-workspace";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/projects")({
  head: () =>
    pageHead(
      "Projects preview",
      "Manage studio projects and related records in the frontend preview.",
      true,
    ),
  component: ProjectsPage,
});
