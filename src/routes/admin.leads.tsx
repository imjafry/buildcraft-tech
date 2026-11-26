import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ResourcePage } from "@/components/admin/resource";
import { leadsConfig } from "@/components/admin/resources";

export const Route = createFileRoute("/admin/leads")({
  validateSearch: z.object({ edit: z.string().uuid().optional().catch(undefined) }),
  component: function Page() {
    const { edit } = Route.useSearch();
    return <ResourcePage key="/admin/leads" config={leadsConfig} initialEditId={edit} />;
  },
});
