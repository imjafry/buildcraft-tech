import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import type { ProjectSummary } from "@/lib/content/types";
import { Reveal } from "./motion";

/** Static cover frame. Shows a drawn frame (not a stock image) when no cover is uploaded. */
export function ProjectCover({
  project,
  priority = false,
  sizes,
}: {
  project: ProjectSummary;
  priority?: boolean;
  sizes?: string;
}) {
  if (!project.coverUrl) {
    return (
      <div
        className="cover-frame cover-empty"
        role="img"
        aria-label={`${project.title} — cover image not added yet`}
      >
        <span className="mono">{project.category || "Case study"}</span>
      </div>
    );
  }
  return (
    <div className="cover-frame">
      <img
        src={project.coverUrl}
        alt={project.coverAlt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        width={1600}
        height={1000}
        sizes={sizes}
      />
    </div>
  );
}

/**
 * Editorial project list. Each entry carries its own always-visible cover; nothing
 * appears or follows the cursor on hover.
 */
export function ProjectIndex({
  projects,
  headingLevel = "h3",
}: {
  projects: ProjectSummary[];
  headingLevel?: "h2" | "h3";
}) {
  const Heading = headingLevel;
  return (
    <ol className="project-index">
      {projects.map((project, i) => (
        <Reveal
          as="li"
          key={project.id}
          className={`project-entry ${i === 0 && project.featured ? "is-lead" : ""}`}
        >
          <Link to="/work/$slug" params={{ slug: project.slug }} className="project-entry-link">
            <div className="project-entry-media">
              <ProjectCover
                project={project}
                priority={i === 0}
                sizes="(max-width: 860px) 100vw, 55vw"
              />
            </div>
            <div className="project-entry-copy">
              <p className="project-entry-meta">
                <span>{project.category}</span>
                {project.year && <span>{project.year}</span>}
              </p>
              <Heading className="project-entry-title">{project.title}</Heading>
              {project.summary && <p className="project-entry-summary">{project.summary}</p>}
              {project.results.length > 0 && (
                <dl className="project-entry-results">
                  {project.results.slice(0, 2).map((r) => (
                    <div key={r.label}>
                      <dt>{r.label}</dt>
                      <dd>{r.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <span className="project-entry-cta">
                Read the case study <ArrowUpRight aria-hidden="true" />
              </span>
            </div>
          </Link>
        </Reveal>
      ))}
    </ol>
  );
}
