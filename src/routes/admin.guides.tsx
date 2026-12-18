import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ResourcePage } from "@/components/admin/resource";
import { guidesConfig } from "@/components/admin/resources";

export const Route = createFileRoute("/admin/guides")({
  validateSearch: z.object({ edit: z.string().uuid().optional().catch(undefined) }),
  component: function Page() {
    const { edit } = Route.useSearch();
    return <ResourcePage key="/admin/guides" config={guidesConfig} initialEditId={edit} />;
  },
});
