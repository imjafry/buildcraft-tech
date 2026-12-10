import { Link } from "@tanstack/react-router";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { useSite } from "./site-context";
import { MaskedLines, easeOut } from "./motion";
import { ScrollPreview } from "./scroll-preview";

export function WorkPage({ category }: { category?: string | undefined }) {
  const { projects, categories, site, home } = useSite();
  const reduced = useReducedMotion();
  const used = categories.filter((c) => projects.some((p) => p.categorySlug === c.slug));
  const activeSlug = used.some((c) => c.slug === category) ? category : undefined;
  const list = activeSlug ? projects.filter((p) => p.categorySlug === activeSlug) : projects;
  return (
    <>
      <header className="wrap page-intro">
        <MaskedLines lines={["Proof,", "not promises."]} className="display" />
        <div className="page-intro-foot">
          <p className="lede">{home.workIntro}</p>
        </div>
      </header>
      <section className="wrap work" aria-label="Projects">
        {projects.length > 0 ? (
          <>
            <LayoutGroup>
              <nav className="work-filter" aria-label="Filter by category">
                {[
                  { slug: undefined, name: "All", count: projects.length },
                  ...used.map((c) => ({
                    slug: c.slug,
                    name: c.name,
                    count: projects.filter((p) => p.categorySlug === c.slug).length,
                  })),
                ].map((c) => {
                  const on = activeSlug === c.slug;
                  return (
                    <Link
                      key={c.name}
                      to="/work"
                      search={c.slug ? { category: c.slug } : {}}
                      replace
                      resetScroll={false}
                      aria-current={on ? "true" : undefined}
                    >
                      {on && (
                        <motion.span
                          layoutId="work-filter-bg"
                          className="work-filter-bg"
                          transition={
                            reduced
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 380, damping: 32 }
                          }
                        />
                      )}
                      <span className="work-filter-label">{c.name}</span>
                      <small>{c.count}</small>
                    </Link>
                  );
                })}
              </nav>
            </LayoutGroup>
            <p className="sr-only" aria-live="polite">
              {list.length} projects shown
            </p>
            <motion.ol className="work-grid" layout={!reduced}>
              <AnimatePresence mode="popLayout" initial={false}>
                {list.map((p, i) => (
                  <motion.li
                    key={p.id}
                    layout={!reduced}
                    className={`work-card ${i % 3 === 0 ? "is-wide" : ""}`}
                    initial={reduced ? false : { opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.55, ease: easeOut }}
                  >
                    <Link to="/work/$slug" params={{ slug: p.slug }} className="work-card-link">
                      <ScrollPreview
                        project={p}
                        priority={i < 2}
                        sizes="(max-width: 860px) 100vw, 50vw"
                      />
                      <div className="work-card-copy">
                        <h2>{p.title}</h2>
                        <ArrowUpRight aria-hidden="true" />
                      </div>
                      <p className="work-card-meta">
                        <span>{p.category}</span>
                        {p.clientName && <span>{p.clientName}</span>}
                        {p.year && <span>{p.year}</span>}
                      </p>
                      {p.summary && <p className="work-card-summary">{p.summary}</p>}
                    </Link>
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ol>
          </>
        ) : (
          <div className="work-empty">
            <h2 className="h-block">Case studies are being written up.</h2>
            <p className="body-copy">
              Detailed write-ups of recent client work will appear here soon. In the meantime you
              can see code and earlier work on these profiles, or ask for examples relevant to your
              project.
            </p>
            <ul className="work-empty-links">
              {site.socials.map((s) => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer">
                    {s.label} <ArrowUpRight aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
            <div className="work-empty-actions">
              <Link to="/contact" className="btn btn-primary">
                Ask for relevant examples
              </Link>
              <Link to="/24-hour-challenge" className="btn btn-ghost">
                Try the 24-hour challenge
              </Link>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
