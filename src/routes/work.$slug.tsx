import { useEffect, useState } from "react";
import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { CaseStudy } from "@/components/site/case-study";
import { getProjectFn } from "@/lib/content/site-data";
import type { ProjectDetail } from "@/lib/content/types";
import { pageHead } from "@/lib/page-head";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { richTextToPlain } from "@/lib/rich-text";

export const Route = createFileRoute("/work/$slug")({
  loader: async ({ params }) => {
    const { project, redirect: moved } = await getProjectFn({ data: { slug: params.slug } });
    if (project) return { project };
    if (moved) throw redirect({ href: moved.to, statusCode: moved.status });
    // The original placeholder case studies (project-1…4) were never real pages.
    if (/^project-\d+$/.test(params.slug)) throw redirect({ to: "/work", statusCode: 301 });
    throw notFound();
  },
  head: ({ loaderData, params }) => {
    const project = loaderData?.project;
    if (!project) return pageHead("Project not found", "This project is not available.", true);
    const description =
      project.seoDescription || project.summary || richTextToPlain(project.overview).slice(0, 160);
    const draft = project.status !== "published";
    return pageHead(
      project.seoTitle || `${project.title} — ${project.category || "Case study"}`,
      description,
      draft,
      {
        path: `/work/${params.slug}`,
        type: "article",
        image: project.ogImageUrl || project.coverUrl || undefined,
        imageAlt: project.coverAlt,
        jsonLd: [
          {
            "@context": "https://schema.org",
            "@type": "CreativeWork",
            name: project.title,
            headline: project.title,
            about: project.category,
            description,
            url: absoluteUrl(`/work/${params.slug}`),
            ...(project.coverUrl ? { image: absoluteUrl(project.coverUrl) } : {}),
            ...(project.year ? { dateCreated: project.year } : {}),
            ...(project.publishedAt ? { datePublished: project.publishedAt } : {}),
            ...(project.updatedAt ? { dateModified: project.updatedAt } : {}),
            keywords: project.technologies.join(", "),
            creator: { "@id": "https://buildcraft.tech/#organization" },
          },
          breadcrumbJsonLd([
            { name: "Work", path: "/work" },
            { name: project.title, path: `/work/${params.slug}` },
          ]),
        ],
      },
    );
  },
  component: function ProjectRoute() {
    const { project } = Route.useLoaderData();
    return <CaseStudy project={project} isDraft={project.status !== "published"} />;
  },
  notFoundComponent: DraftOrNotFound,
});

/** Signed-in admins can open drafts directly (the server only sees published projects). */
function DraftOrNotFound() {
  const { slug } = Route.useParams();
  const [state, setState] = useState<{ loading: boolean; project: ProjectDetail | null }>({
    loading: true,
    project: null,
  });
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { getSupabase } = await import("@/lib/supabase/client");
      const session = (await getSupabase()?.auth.getSession())?.data.session;
      // Drafts are only visible to a signed-in admin, so this query runs with the browser session.
      const project = session ? await (await import("@/lib/content/load")).loadProject(slug) : null;
      if (!cancelled) setState({ loading: false, project });
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);
  if (state.project) return <CaseStudy project={state.project} isDraft />;
  return (
    <section className="wrap not-found" aria-busy={state.loading}>
      <p className="mono">404</p>
      <h1 className="display">This project isn’t published.</h1>
      <p className="lede">It may have moved or not be public yet.</p>
      <div className="not-found-actions">
        <a href="/work" className="btn btn-primary">
          See all work
        </a>
      </div>
    </section>
  );
}
