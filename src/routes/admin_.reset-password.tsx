import { createFileRoute } from "@tanstack/react-router";
import { ResetPasswordPage } from "@/components/admin/auth";
import { pageHead } from "@/lib/page-head";

export const Route = createFileRoute("/admin_/reset-password")({
  ssr: false,
  head: () => pageHead("Reset password", "Choose a new admin password.", true),
  component: ResetPasswordPage,
});
