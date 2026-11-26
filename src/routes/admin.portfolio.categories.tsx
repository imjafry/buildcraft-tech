import { createFileRoute, Link } from "@tanstack/react-router";
import { ResourcePage } from "@/components/admin/resource";
import { categoriesConfig } from "@/components/admin/resources";

export const Route = createFileRoute("/admin/portfolio/categories")({
  component: () => (
    <>
      <Link to="/admin/portfolio" className="ad-back">
        ← Portfolio
      </Link>
      <ResourcePage config={categoriesConfig} />
    </>
  ),
});
