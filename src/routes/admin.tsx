import { createFileRoute } from "@tanstack/react-router";
import { CrmShell } from "@/components/studio/crm-shell";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin")({
  head: () =>
    pageHead("Studio CRM preview", "Frontend preview of studio business management.", true),
  component: CrmShell,
});
