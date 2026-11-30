import { createFileRoute, Outlet } from "@tanstack/react-router";
import { LiSubNav } from "@/components/admin/lead-intel/shared";

export const Route = createFileRoute("/admin/lead-intel")({
  component: function LeadIntelLayout() {
    return (
      <div className="li">
        <LiSubNav />
        <Outlet />
      </div>
    );
  },
});
