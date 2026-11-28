import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { LoginPage } from "@/components/admin/auth";
import { pageHead } from "@/lib/page-head";

export const Route = createFileRoute("/admin_/login")({
  ssr: false,
  validateSearch: z.object({
    redirect: z.string().max(300).optional().catch(undefined),
    reason: z.string().max(40).optional().catch(undefined),
  }),
  head: () => pageHead("Sign in", "Studio administration sign in.", true),
  pendingComponent: () => (
    <div className="ad-boot" role="status">
      Loading sign in…
    </div>
  ),
  component: function Login() {
    const { redirect, reason } = Route.useSearch();
    return <LoginPage redirect={redirect} reason={reason} />;
  },
});
