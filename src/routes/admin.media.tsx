import { createFileRoute } from "@tanstack/react-router";
import { MediaLibraryPage } from "@/components/admin/media";

export const Route = createFileRoute("/admin/media")({
  component: MediaLibraryPage,
});
