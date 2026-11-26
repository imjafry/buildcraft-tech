import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { ArrowUpRight, Check } from "lucide-react";
import { useSite } from "./site-context";
import { MaskedLines, Reveal } from "./motion";
import { ServiceVisual } from "./service-visual";
import { ProjectCover } from "./project-index";
import { BrandCube } from "./brand";

/* ================= Services ================= */
export function ServicesPage() {
  const { services, projects } = useSite();
  return (
    <>
      <header className="wrap page-intro">
        <MaskedLines lines={["Built to work.", "Built to scale."]} className="display" />
        <div className="page-intro-foot">
          <p className="lede">
            Full-stack engineering for startups and brands — from your first product to your next
            stage of growth.
          </p>
          <nav className="jump-list" aria-label="Services on this page">
            {services.map((s) => (
              <a key={s.slug} href={`#${s.slug}`}>
                {s.title}
              </a>
            ))}
          </nav>
        </div>
      </header>
      {services.map((s, i) => {
        const related = projects.filter((p) => p.categorySlug === s.slug).slice(0, 2);
        return (
          <section
            key={s.slug}
            id={s.slug}
            className="service-detail"
            data-flip={i % 2 === 1 || undefined}
            aria-labelledby={`${s.slug}-title`}
          >
            <div className="wrap service-detail-grid">
              <div className="service-detail-copy">
                <p className="kicker">{s.kicker}</p>
                <h2 id={`${s.slug}-title`} className="h-section">
                  {s.title}
                </h2>
                <p className="service-value">{s.summary}</p>
                <p className="body-copy">{s.description}</p>
                <div className="service-columns">
                  {s.capabilities.length > 0 && (
                    <div>
                      <h3>What we build</h3>
                      <ul className="check-list">
                        {s.capabilities.map((c) => (
                          <li key={c}>
                            <Check aria-hidden="true" />
                            {c}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {s.deliverables.length > 0 && (
                    <div>
                      <h3>What you receive</h3>
                      <ul className="check-list">
                        {s.deliverables.map((c) => (
                          <li key={c}>
                            <Check aria-hidden="true" />
                            {c}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
                <h3 className="sr-only">Technologies</h3>
                <ul className="chips">
                  {s.technologies.map((t) => (
                    <li key={t} className="chip">
                      {t}
                    </li>
                  ))}
                </ul>
                <Link
                  to="/contact"
                  search={{ service: s.title }}
                  className="btn btn-primary service-cta"
                >
                  Discuss a {s.title.toLowerCase()} project{" "}
                  <ArrowUpRight className="arrow" aria-hidden="true" />
                </Link>
              </div>
              <Reveal className="service-detail-visual">
                <ServiceVisual service={s} index={i} total={services.length} />
              </Reveal>
            </div>
            {related.length > 0 && (
              <div className="wrap service-related">
                <h3>Related work</h3>
                <ul>
                  {related.map((p) => (
                    <li key={p.id}>
                      <Link to="/work/$slug" params={{ slug: p.slug }}>
                        <ProjectCover project={p} sizes="(max-width: 760px) 100vw, 33vw" />
                        <span>{p.title}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        );
      })}
      <section className="section wrap services-next">
        <h2 className="h-block">Not sure which fits?</h2>
        <p className="body-copy">
          Most products combine several of these. Describe what you need and we’ll suggest the right
          shape for it.
        </p>
        <div className="services-next-actions">
          <Link to="/contact" className="btn btn-primary">
            Start a project <ArrowUpRight className="arrow" aria-hidden="true" />
          </Link>
          <Link to="/process" className="btn btn-ghost">
            See the process
          </Link>
        </div>
      </section>
    </>
  );
}

/* ================= Process ================= */
export function ProcessPage() {
  const { process } = useSite();
  const reduced = useReducedMotion();
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 40%", "end 60%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 110, damping: 28 });
  const [active, setActive] = useState(0);
  return (
    <>
      <header className="wrap page-intro">
        <MaskedLines lines={["From first idea", "to launch."]} className="display" />
        <div className="page-intro-foot">
          <p className="lede">
            A shared direction. Clear milestones. Weekly progress. Here is exactly what happens at
            each stage and what you receive.
          </p>
        </div>
      </header>
      <section className="wrap journey" aria-label="Process stages">
        <aside className="journey-rail">
          <div className="journey-line" aria-hidden="true">
            <motion.span style={{ scaleY: reduced ? 1 : progress }} />
          </div>
          <ol>
            {process.map((s, i) => (
              <li key={s.id} data-active={active === i || undefined}>
                <a href={`#stage-${s.id}`}>
                  <span className="mono">{String(i + 1).padStart(2, "0")}</span>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </aside>
        <ol className="journey-stages" ref={ref}>
          {process.map((s, i) => (
            <motion.li
              key={s.id}
              id={`stage-${s.id}`}
              className="stage"
              onViewportEnter={() => setActive(i)}
              viewport={{ amount: 0.5 }}
            >
              <div className="stage-head">
                <span className="stage-number" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h2 className="h-section">{s.title}</h2>
                  <p className="stage-summary">{s.summary}</p>
                </div>
              </div>
              <p className="body-copy stage-detail">{s.detail}</p>
              <div className="stage-grid">
                <div>
                  <h3>Milestones</h3>
                  <ol className="stage-milestones">
                    {s.visualLabels.map((label, n) => (
                      <li key={label} style={{ "--n": n } as React.CSSProperties}>
                        <span aria-hidden="true" />
                        {label}
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <h3>Deliverables</h3>
                  <ul className="check-list">
                    {s.outputs.map((o) => (
                      <li key={o}>
                        <Check aria-hidden="true" />
                        {o}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </motion.li>
          ))}
        </ol>
      </section>
      <section className="section wrap services-next">
        <h2 className="h-block">Ready when you are.</h2>
        <p className="body-copy">
          Every project starts with a conversation about goals, users and scope.
        </p>
        <div className="services-next-actions">
          <Link to="/contact" className="btn btn-primary">
            Start a conversation <ArrowUpRight className="arrow" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}

/* ================= About ================= */
export function AboutPage() {
  const { about, site } = useSite();
  const [first, ...rest] = site.founder.split(" ");
  return (
    <>
      <header className="wrap page-intro about-intro">
        <p className="kicker">{site.founderRole}</p>
        <MaskedLines lines={[`${first ?? ""}`, `${rest.join(" ")}.`]} className="display" />
      </header>
      <section className="wrap about-grid">
        <Reveal className="about-portrait">
          {about.portraitUrl ? (
            <img
              src={about.portraitUrl}
              alt={about.portraitAlt}
              width={900}
              height={1100}
              fetchPriority="high"
            />
          ) : (
            <div className="studio-mark" aria-hidden="true">
              <BrandCube size={110} />
            </div>
          )}
          <p className="availability" data-open={site.availabilityOpen || undefined}>
            <span aria-hidden="true" />
            {site.location} · working worldwide
          </p>
        </Reveal>
        <div className="about-copy">
          <h2 className="h-section">{about.headline}</h2>
          <p className="about-lead">{about.intro}</p>
          <div className="body-copy">
            {about.story.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </div>
      </section>
      {about.principles.length > 0 && (
        <section className="section wrap" aria-labelledby="principles-title">
          <h2 id="principles-title" className="h-block about-sub">
            How the studio works
          </h2>
          <ul className="principles">
            {about.principles.map((p, i) => (
              <Reveal as="li" key={p.title} delay={i * 0.06}>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </Reveal>
            ))}
          </ul>
        </section>
      )}
      <section className="section wrap about-split" aria-label="Toolkit and working together">
        <div>
          <h2 className="h-block about-sub">Toolkit</h2>
          <ul className="toolkit">
            {about.toolkit.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="h-block about-sub">{about.workingTitle}</h2>
          <ul className="check-list">
            {about.working.map((w) => (
              <li key={w}>
                <Check aria-hidden="true" />
                {w}
              </li>
            ))}
          </ul>
          <h3 className="about-find">Find me on</h3>
          <ul className="social-row">
            {site.socials.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer me">
                  {s.label} <ArrowUpRight aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
