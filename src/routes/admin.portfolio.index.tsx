import { createFileRoute } from "@tanstack/react-router";
import { PortfolioListPage } from "@/components/admin/portfolio";

export const Route = createFileRoute("/admin/portfolio/")({
  component: PortfolioListPage,
});
