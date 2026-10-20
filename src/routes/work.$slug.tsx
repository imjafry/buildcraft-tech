import { createFileRoute, notFound } from "@tanstack/react-router";
import { ProjectCaseStudy } from "@/components/studio/project-case-study";
import { portfolioProjects } from "@/data/studio";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/work/$slug")({
  beforeLoad: ({ params }) => {
    if (!portfolioProjects.some((p) => p.slug === params.slug)) throw notFound();
  },
  head: ({ params }) => {
    const project = portfolioProjects.find((p) => p.slug === params.slug);
    return pageHead(
      project ? `${project.title} — ${project.category}` : "Project not found",
      project?.summary ?? "This project is not available.",
    );
  },
  component: ProjectRoute,
});
function ProjectRoute() {
  const { slug } = Route.useParams();
  const project = portfolioProjects.find((p) => p.slug === slug);
  if (!project) return null;
  return <ProjectCaseStudy project={project} />;
}
