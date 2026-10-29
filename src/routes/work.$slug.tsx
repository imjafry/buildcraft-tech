import { createFileRoute, notFound } from "@tanstack/react-router";
import { ProjectCaseStudy } from "@/components/studio/project-case-study";
import { portfolioProjects } from "@/data/studio";
import { pageHead } from "@/lib/page-head";
import { breadcrumbJsonLd } from "@/lib/seo";
export const Route = createFileRoute("/work/$slug")({
  beforeLoad: ({ params }) => {
    if (!portfolioProjects.some((p) => p.slug === params.slug)) throw notFound();
  },
  head: ({ params }) => {
    const project = portfolioProjects.find((p) => p.slug === params.slug);
    return pageHead(
      project ? `${project.title} — ${project.category}` : "Project not found",
      project?.summary ?? "This project is not available.",
      !project,
      project
        ? {
            path: `/work/${params.slug}`,
            type: "article",
            jsonLd: [
              {
                "@context": "https://schema.org",
                "@type": "CreativeWork",
                name: project.title,
                about: project.category,
                description: project.summary,
                url: `https://buildcraft.tech/work/${params.slug}`,
                creator: { "@id": "https://buildcraft.tech/#organization" },
              },
              breadcrumbJsonLd([
                { name: "Work", path: "/work" },
                { name: project.title, path: `/work/${params.slug}` },
              ]),
            ],
          }
        : {},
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
