import { createFileRoute } from "@tanstack/react-router";
import { ProjectEditorPage } from "@/components/studio/crm-project-editor";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/projects_/new")({
  head: () => pageHead("New project", "Create a project case study in the studio CRM.", true),
  component: () => <ProjectEditorPage projectId={null} />,
});
