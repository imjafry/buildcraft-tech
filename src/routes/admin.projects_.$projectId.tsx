import { createFileRoute } from "@tanstack/react-router";
import { ProjectEditorPage } from "@/components/studio/crm-project-editor";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/projects_/$projectId")({
  head: () => pageHead("Edit project", "Update a project case study in the studio CRM.", true),
  component: function EditProject() {
    const { projectId } = Route.useParams();
    return <ProjectEditorPage projectId={projectId} />;
  },
});
