import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ResourcePage } from "@/components/admin/resource";
import { tasksConfig } from "@/components/admin/resources";

export const Route = createFileRoute("/admin/tasks")({
  validateSearch: z.object({ edit: z.string().uuid().optional().catch(undefined) }),
  component: function Page() {
    const { edit } = Route.useSearch();
    return <ResourcePage key="/admin/tasks" config={tasksConfig} initialEditId={edit} />;
  },
});
