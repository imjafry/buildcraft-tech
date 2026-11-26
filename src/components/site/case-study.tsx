import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { ArrowLeft, ArrowUp, ArrowUpRight, Eye } from "lucide-react";
import type { ProjectDetail } from "@/lib/content/types";
import { isRichText, sanitizeRichText } from "@/lib/rich-text";
import { liveUrlLabel, liveUrlOrNull } from "@/lib/project-links";
import { useSite } from "./site-context";
import { Reveal, easeOut } from "./motion";
import { ProjectCover } from "./project-index";
import { MediaGallery } from "./media-gallery";
import { LivePreview, hasPreview } from "./live-preview";

/*
 * Case-study template. Keeps the original information architecture and order:
 * back link → hero (cover + summary + meta) → sticky section index →
 * Overview (description, key features, problem solved, gallery) → Technologies →
 * Role & contributions → Testimonials → Technical details → Future plans → next project.
 * Sections without content are left out rather than showing placeholders.
 */

function RichOrPlain({ value }: { value: string }) {
  if (!value) return null;
  if (isRichText(value))
    return <div className="rich" dangerouslySetInnerHTML={{ __html: sanitizeRichText(value) }} />;
  return (
    <div className="rich">
      {value.split(/\n{2,}/).map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Reveal className="cs-block">
      <h3>{title}</h3>
      <div className="cs-block-body">{children}</div>
    </Reveal>
  );
}

function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0] ?? "");
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [ids.join(",")]);
  return active;
}

export function CaseStudy({
  project,
  isDraft = false,
}: {
  project: ProjectDetail;
  isDraft?: boolean;
}) {
  const { projects } = useSite();
  const reduced = useReducedMotion();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  const overviewHas = Boolean(
    project.overview ||
    project.keyFeatures.length ||
    project.problemsSolved.length ||
    project.media.length ||
    project.results.length,
  );
  const sections = useMemo(
    () =>
      [
        { id: "overview", label: "Overview", show: overviewHas },
        { id: "technologies", label: "Technologies", show: project.techGroups.length > 0 },
        {
          id: "role",
          label: "Role & contributions",
          show: Boolean(project.roleDetail || project.team),
        },
        { id: "testimonials", label: "Testimonials", show: project.testimonials.length > 0 },
        { id: "technical", label: "Technical details", show: project.technicalDetails.length > 0 },
        { id: "future", label: "Future plans", show: Boolean(project.futurePlans) },
      ].filter((s) => s.show),
    [project, overviewHas],
  );
  const active = useActiveSection(sections.map((s) => s.id));
  const index = projects.findIndex((p) => p.slug === project.slug);
  const next = projects.length > 1 ? projects[(index + 1) % projects.length] : undefined;
  const live = project.showExternalLink ? liveUrlOrNull(project.liveUrl) : null;
  const previewable = hasPreview(project);
  const stack = project.techGroups.flatMap((g) => g.items).slice(0, 3);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 900);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <article className="case" aria-labelledby="case-title">
      <motion.div className="case-progress" style={{ scaleX: progress }} aria-hidden="true" />
      {isDraft && (
        <p className="draft-banner" role="status">
          Draft preview — only signed-in admins can see this page.
        </p>
      )}
      <div className="wrap">
        <nav aria-label="Breadcrumb">
          <ol className="breadcrumbs">
            <li>
              <Link to="/">Home</Link>
            </li>
            <li>
              <Link to="/work">Work</Link>
            </li>
            <li>
              <span aria-current="page">{project.title}</span>
            </li>
          </ol>
        </nav>
        <Link to="/work" className="case-back">
          <ArrowLeft aria-hidden="true" /> All work
        </Link>

        <header className="case-hero">
          <motion.div
            className="case-hero-media"
            initial={
              reduced ? false : { clipPath: "inset(12% 12% 12% 12% round 8px)", opacity: 0.4 }
            }
            animate={{ clipPath: "inset(0% 0% 0% 0% round 8px)", opacity: 1 }}
            transition={{ duration: 1.2, ease: easeOut }}
          >
            <ProjectCover project={project} priority sizes="(max-width: 960px) 100vw, 50vw" />
          </motion.div>
          <div className="case-hero-copy">
            {project.category && <p className="kicker">{project.category}</p>}
            <h1 id="case-title" className="case-title">
              {project.title}
            </h1>
            {project.clientName && <p className="case-client">{project.clientName}</p>}
            {project.summary && <p className="case-summary">{project.summary}</p>}
            {(previewable || live) && (
              <div className="case-actions">
                {previewable && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setPreviewOpen(true)}
                  >
                    <Eye aria-hidden="true" /> Live preview
                  </button>
                )}
                {live && (
                  <a
                    href={live}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost"
                  >
                    Visit {liveUrlLabel(live)} <ArrowUpRight className="arrow" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
            <dl className="case-meta">
              {project.year && (
                <div>
                  <dt>Year</dt>
                  <dd>{project.year}</dd>
                </div>
              )}
              {project.role && (
                <div>
                  <dt>Role</dt>
                  <dd>{project.role}</dd>
                </div>
              )}
              {stack.length > 0 && (
                <div>
                  <dt>Stack</dt>
                  <dd>{stack.join(" · ")}</dd>
                </div>
              )}
            </dl>
          </div>
        </header>

        <div className="case-body">
          {sections.length > 0 && (
            <nav className="case-nav" aria-label="Case study sections">
              <ol>
                {sections.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} aria-current={active === s.id ? "true" : undefined}>
                      <span className="mono">{String(i + 1).padStart(2, "0")}</span>
                      {s.label}
                      {active === s.id && (
                        <motion.i
                          layoutId="case-nav-marker"
                          className="case-nav-marker"
                          transition={
                            reduced
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 400, damping: 34 }
                          }
                        />
                      )}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <div className="case-content">
            {overviewHas && (
              <section id="overview" className="cs-section">
                <h2>Overview</h2>
                {project.overview && (
                  <Block title="Description">
                    <RichOrPlain value={project.overview} />
                  </Block>
                )}
                {project.keyFeatures.length > 0 && (
                  <Block title="Key features">
                    <ul className="cs-list">
                      {project.keyFeatures.map((f) => (
                        <li key={f.title}>
                          <strong>{f.title}</strong>
                          {f.description && <span>{f.description}</span>}
                        </li>
                      ))}
                    </ul>
                  </Block>
                )}
                {project.problemsSolved.length > 0 && (
                  <Block title="Problem solved">
                    <ul className="cs-list">
                      {project.problemsSolved.map((f) => (
                        <li key={f.title}>
                          <strong>{f.title}</strong>
                          {f.description && <span>{f.description}</span>}
                        </li>
                      ))}
                    </ul>
                  </Block>
                )}
                {project.results.length > 0 && (
                  <Block title="Results">
                    <dl className="cs-results">
                      {project.results.map((r) => (
                        <div key={r.label}>
                          <dd>{r.value}</dd>
                          <dt>{r.label}</dt>
                        </div>
                      ))}
                    </dl>
                  </Block>
                )}
                {project.media.length > 0 && (
                  <MediaGallery items={project.media} title={project.title} />
                )}
              </section>
            )}
            {project.techGroups.length > 0 && (
              <section id="technologies" className="cs-section">
                <h2>Technologies</h2>
                <div className="cs-tech">
                  {project.techGroups.map((g) => (
                    <Reveal key={g.group} className="cs-tech-group">
                      <h3>{g.group}</h3>
                      <ul className="chips">
                        {g.items.map((t) => (
                          <li key={t} className="chip">
                            {t}
                          </li>
                        ))}
                      </ul>
                    </Reveal>
                  ))}
                </div>
              </section>
            )}
            {(project.roleDetail || project.team) && (
              <section id="role" className="cs-section">
                <h2>Role &amp; contributions</h2>
                {project.roleDetail && (
                  <Block title="Role">
                    <RichOrPlain value={project.roleDetail} />
                  </Block>
                )}
                {project.team && (
                  <Block title="Team">
                    <RichOrPlain value={project.team} />
                  </Block>
                )}
              </section>
            )}
            {project.testimonials.length > 0 && (
              <section id="testimonials" className="cs-section">
                <h2>Testimonials</h2>
                <div className="cs-quotes">
                  {project.testimonials.map((t) => (
                    <Reveal as="figure" key={t.id} className="cs-quote">
                      <blockquote>
                        <p>“{t.quote}”</p>
                      </blockquote>
                      <figcaption>
                        <strong>{t.name}</strong>
                        <span>{[t.role, t.company].filter(Boolean).join(", ")}</span>
                      </figcaption>
                    </Reveal>
                  ))}
                </div>
              </section>
            )}
            {project.technicalDetails.length > 0 && (
              <section id="technical" className="cs-section">
                <h2>Technical details</h2>
                {project.technicalDetails.map((area) => (
                  <Block key={area.area} title={area.area}>
                    <ul className="cs-list">
                      {area.items.map((item) => (
                        <li key={item.title}>
                          <strong>{item.title}</strong>
                          {item.description && <span>{item.description}</span>}
                        </li>
                      ))}
                    </ul>
                  </Block>
                ))}
              </section>
            )}
            {project.futurePlans && (
              <section id="future" className="cs-section">
                <h2>Future plans</h2>
                <Block title="Roadmap">
                  <RichOrPlain value={project.futurePlans} />
                </Block>
              </section>
            )}
            {!sections.length && (
              <p className="empty-note">The full write-up for this project is on its way.</p>
            )}
          </div>
        </div>
      </div>

      {next && next.slug !== project.slug && (
        <section className="case-next" aria-label="Next project">
          <Link to="/work/$slug" params={{ slug: next.slug }} className="wrap case-next-link">
            <span className="case-next-label">Next project</span>
            <span className="case-next-title">{next.title}</span>
            <span className="case-next-meta">
              {next.category}
              {next.technologies.length ? ` — ${next.technologies.slice(0, 2).join(", ")}` : ""}
            </span>
            <span className="case-next-arrow" aria-hidden="true">
              <ArrowUpRight />
            </span>
          </Link>
        </section>
      )}

      <button
        type="button"
        className="icon-btn case-top"
        data-visible={showTop || undefined}
        aria-label="Back to top"
        tabIndex={showTop ? 0 : -1}
        onClick={() => window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" })}
      >
        <ArrowUp />
      </button>
      {previewable && (
        <LivePreview project={project} open={previewOpen} onOpenChange={setPreviewOpen} />
      )}
    </article>
  );
}
