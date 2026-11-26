import { createFileRoute, redirect } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/shell";
import { NotConfigured } from "@/components/admin/auth";
import { checkAdmin } from "@/components/admin/session";
import { pageHead } from "@/lib/page-head";

export const Route = createFileRoute("/admin")({
  // The admin is rendered in the browser only: the session lives in the browser and
  // every query is authorised by Supabase RLS, so nothing private is ever server-rendered.
  ssr: false,
  head: () => pageHead("Studio admin", "Private administration.", true),
  beforeLoad: async ({ location }) => {
    const result = await checkAdmin();
    if (result.status === "signed-out") throw redirect({ to: "/admin/login", search: { redirect: location.href } });
    if (result.status === "forbidden") throw redirect({ to: "/admin/login", search: { reason: "forbidden" } });
    return { admin: result };
  },
  component: function AdminLayout() {
    const { admin } = Route.useRouteContext();
    if (admin.status === "unconfigured") return <NotConfigured />;
    return <AdminShell email={admin.status === "admin" ? admin.email : ""} />;
  },
  pendingComponent: () => <div className="ad-boot" role="status">Checking your session…</div>,
});
