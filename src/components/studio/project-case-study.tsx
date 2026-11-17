import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useScroll, useSpring } from "framer-motion";
import { ArrowLeft, ArrowUp, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { portfolioProjects, type StudioProject } from "@/data/studio";
import { Reveal } from "./motion";
import { ContactBand } from "./site-shell";
import { PlaceholderImage } from "./home-sections";
import { useCrm } from "./crm-provider";
import { ProjectMediaGallery } from "./project-media-gallery";
import { sanitizeRichText } from "@/lib/rich-text";
import { liveUrlLabel, liveUrlOrNull } from "@/lib/project-links";

const sections = [
  { id: "overview", label: "Overview" },
  { id: "technologies", label: "Technologies" },
  { id: "role", label: "Role & contributions" },
  { id: "testimonials", label: "Testimonials" },
  { id: "technical", label: "Technical details" },
  { id: "future", label: "Future plans" },
] as const;

function useActiveSection() {
  const [active, setActive] = useState<string>(sections[0].id);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);
  return active;
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Reveal className="case-block">
      <h3>{title}</h3>
      {children}
    </Reveal>
  );
}

export function ProjectCaseStudy({ project }: { project: StudioProject }) {
  const active = useActiveSection();
  const { projects } = useCrm();
  const media = projects.find((p) => p.details?.portfolioSlug === project.slug)?.details;
  const liveUrl = liveUrlOrNull(media?.liveUrl);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  const index = portfolioProjects.findIndex((p) => p.slug === project.slug);
  const next = portfolioProjects[(index + 1) % portfolioProjects.length] ?? project;
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 900);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <motion.div className="case-progress" style={{ scaleX: progress }} aria-hidden="true" />
      <main id="main" className="case-page page-width">
        <Link to="/work" className="case-back">
          <ArrowLeft size={16} /> Go back
        </Link>

        <header className="case-hero">
          <motion.div
            className="case-hero-media"
            initial={{ opacity: 0, scale: 0.94, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          >
            {media?.cover ? <img className="case-cover-img" src={media.cover} alt={`${project.title} cover`} /> : <PlaceholderImage label="[Project cover · 1:1]" />}
          </motion.div>
          <motion.div
            className="case-hero-copy"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="section-label">/ {project.category}</p>
            <h1>{project.title}</h1>
            <p className="case-client">{project.client}</p>
            <p className="case-summary">{project.summary}</p>
            {liveUrl && (
              <Button variant="studio" asChild className="case-live">
                <a href={liveUrl} target="_blank" rel="noopener noreferrer">
                  View live site
                  <span className="case-live-host">{liveUrlLabel(liveUrl)}</span>
                  <ArrowUpRight />
                </a>
              </Button>
            )}
            <dl className="case-meta">
              <div><dt>Year</dt><dd>{project.year}</dd></div>
              <div><dt>Role</dt><dd>{project.role}</dd></div>
              <div><dt>Stack</dt><dd>{project.tech.slice(0, 3).join(" · ")}</dd></div>
            </dl>
          </motion.div>
        </header>

        <div className="case-body">
          <nav className="case-nav" aria-label="Case study sections">
            {sections.map((s, i) => (
              <a key={s.id} href={`#${s.id}`} className={active === s.id ? "is-active" : ""} aria-current={active === s.id ? "true" : undefined}>
                <span>0{i + 1}</span> {s.label}
              </a>
            ))}
          </nav>

          <div className="case-content">
            <section id="overview" className="case-section">
              <h2>Overview</h2>
              <Block title="Description">
                {media?.overview ? <div className="case-rich" dangerouslySetInnerHTML={{ __html: sanitizeRichText(media.overview) }} /> : <p>[Describe the product, who it was built for and how its parts connect.]</p>}
              </Block>
              <Block title="Key features">
                <ul>
                  {["[Feature one]", "[Feature two]", "[Feature three]", "[Feature four]"].map((f) => (
                    <li key={f}><strong>{f}</strong> — [what it does for users]</li>
                  ))}
                </ul>
              </Block>
              <Block title="Problem solved">
                <ul>
                  {["[Problem one]", "[Problem two]", "[Problem three]"].map((f) => (
                    <li key={f}><strong>{f}</strong> — [how the product solves it]</li>
                  ))}
                </ul>
              </Block>
              {media?.gallery.length ? <ProjectMediaGallery items={media.gallery} /> : (
                <Reveal className="case-gallery">
                  <PlaceholderImage label="[Screen 01]" />
                  <PlaceholderImage label="[Screen 02]" />
                </Reveal>
              )}
            </section>

            <section id="technologies" className="case-section">
              <h2>Technologies</h2>
              <div className="case-tech">
                {[
                  ["Frontend", project.tech.filter((t) => ["React", "Next.js", "TypeScript", "Tailwind"].includes(t))],
                  ["Backend", project.tech.filter((t) => ["Node.js", "MySQL"].includes(t))],
                  ["Other", ["[Hosting]", "[Payments]"]],
                ].map(([group, items]) => (
                  <Reveal key={group as string} className="case-tech-group">
                    <h3>{group as string}</h3>
                    <div>{(items as string[]).map((t) => <span key={t} className="tech-tag">{t}</span>)}</div>
                  </Reveal>
                ))}
              </div>
            </section>

            <section id="role" className="case-section">
              <h2>Role &amp; contributions</h2>
              <Block title="Role"><p>[What you owned: architecture, frontend, backend, integrations, delivery.]</p></Block>
              <Block title="Team"><p>[Team size and how you collaborated with the client.]</p></Block>
            </section>

            <section id="testimonials" className="case-section">
              <h2>Testimonials</h2>
              <div className="case-quotes">
                {[1, 2].map((n) => (
                  <Reveal key={n} className="case-quote">
                    <blockquote>“[Client quote about the result.]”</blockquote>
                    <p><strong>[Name]</strong><span>[Role, Company]</span></p>
                  </Reveal>
                ))}
              </div>
            </section>

            <section id="technical" className="case-section">
              <h2>Technical details</h2>
              {["Frontend", "Backend", "Storage & deployment"].map((t) => (
                <Block key={t} title={t}>
                  <ul>
                    <li><strong>[Decision]</strong> — [why it was chosen and the benefit]</li>
                    <li><strong>[Decision]</strong> — [why it was chosen and the benefit]</li>
                  </ul>
                </Block>
              ))}
            </section>

            <section id="future" className="case-section">
              <h2>Future plans</h2>
              <Block title="Roadmap"><p>[What comes next for this product.]</p></Block>
            </section>
          </div>
        </div>
      </main>

      <section className="case-next-section" aria-label="Next project">
        <Reveal className="page-width">
          <Button variant="link" asChild className="case-next-link">
            <Link to="/work/$slug" params={{ slug: next.slug }}>
              <span className="case-next-copy">
                <span className="section-label">/ NEXT PROJECT — 0{(index + 1) % portfolioProjects.length + 1}</span>
                <strong>{next.title}</strong>
                <span className="case-next-meta">{next.category}<span aria-hidden="true">/</span>{next.tech.slice(0, 2).join(" · ")}</span>
              </span>
              <span className="case-next-arrow"><ArrowUpRight /></span>
            </Link>
          </Button>
        </Reveal>
      </section>
      <ContactBand />

      <Button
        variant="studioIcon"
        className={`case-top ${showTop ? "is-visible" : ""}`}
        aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      >
        <ArrowUp />
      </Button>
    </>
  );
}
