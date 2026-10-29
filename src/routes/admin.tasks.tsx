import { createFileRoute } from "@tanstack/react-router";
import { TasksPage } from "@/components/studio/crm-workspace";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/admin/tasks")({
  head: () => pageHead("Tasks", "Plan and track studio tasks by status and priority.", true),
  component: TasksPage,
});
