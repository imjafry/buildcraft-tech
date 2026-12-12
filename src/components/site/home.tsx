import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Code2,
  Compass,
  CreditCard,
  Database,
  PanelsTopLeft,
  Rocket,
  Ruler,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { useSite } from "./site-context";
import { MaskedLines, Reveal } from "./motion";
import { HeroDrawing } from "./hero-drawing";
import { ServiceVisual } from "./service-visual";
import { ProjectIndex } from "./project-index";
import { ReviewsCarousel } from "./reviews";

function Hero() {
  const { home, site, services } = useSite();
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <p
            className="availability hero-availability"
            data-open={site.availabilityOpen || undefined}
          >
            <span aria-hidden="true" />
            {site.availability} · {site.location.split(",")[0]} · Worldwide
          </p>
          <MaskedLines lines={home.heroLines} className="display hero-title" />
          <div className="hero-support">
            <p className="hero-intro">{home.heroIntro}</p>
            <p className="hero-audience">{home.heroAudience}</p>
            <div className="hero-actions">
              <Link to="/contact" className="btn btn-primary">
                {home.primaryCta} <ArrowUpRight className="arrow" aria-hidden="true" />
              </Link>
              <Link to="/work" className="btn btn-ghost">
                {home.secondaryCta}
              </Link>
            </div>
          </div>
        </div>
        <HeroDrawing />
      </div>
      <nav className="wrap hero-index" aria-label="Services">
        {services.map((s) => (
          <Link key={s.slug} to="/services" hash={s.slug}>
            <span>{s.title}</span>
            <small>{s.technologies.slice(0, 3).join(" / ")}</small>
          </Link>
        ))}
      </nav>
    </section>
  );
}

function Stats() {
  const { home } = useSite();
  if (!home.stats.length) return null;
  return (
    <section className="wrap stats" aria-label="Studio in numbers">
      <dl>
        {home.stats.map((s) => (
          <Reveal key={s.label} className="stat">
            <dt>{s.label}</dt>
            <dd>{s.value}</dd>
          </Reveal>
        ))}
      </dl>
    </section>
  );
}

/** Services as chapters with one sticky product visual that follows the active chapter. */
export function ServiceChapters({
  headingId = "capabilities-title",
  showHead = true,
}: {
  headingId?: string;
  showHead?: boolean;
}) {
  const { services, home } = useSite();
  const [active, setActive] = useState(0);
  const layout = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: layout, offset: ["start 60%", "end 60%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  useEffect(() => {
    const el = layout.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const anchor = window.innerHeight * 0.5;
      let best = 0;
      let distance = Infinity;
      el.querySelectorAll<HTMLElement>(".chapter").forEach((chapter, i) => {
        const r = chapter.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - anchor);
        if (d < distance) {
          distance = d;
          best = i;
        }
      });
      setActive(best);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [services.length]);

  const current = services[active] ?? services[0];
  if (!current) return null;
  return (
    <section className="section capabilities" aria-labelledby={headingId}>
      <div className="wrap">
        {showHead && (
          <Reveal className="section-head">
            <h2 id={headingId} className="h-section">
              {home.capabilitiesTitle}
            </h2>
            <p>{home.capabilitiesIntro}</p>
          </Reveal>
        )}
        <div className="chapters-layout" ref={layout}>
          <div className="chapters-sticky">
            <ServiceVisual service={current} index={active} total={services.length} />
            <div className="chapters-progress" aria-hidden="true">
              <motion.span style={{ scaleY: progress }} />
            </div>
          </div>
          <ol className="chapters">
            {services.map((s, i) => (
              <li
                key={s.slug}
                id={showHead ? undefined : s.slug}
                className="chapter"
                data-active={i === active || undefined}
              >
                <p className="chapter-kicker">{s.kicker}</p>
                <h3 className="chapter-title">
                  <Link to="/services" hash={s.slug}>
                    {s.title}
                  </Link>
                </h3>
                <p className="chapter-summary">{s.description || s.summary}</p>
                <ul className="chips" aria-label={`${s.title} technologies`}>
                  {s.technologies.map((t) => (
                    <li key={t} className="chip">
                      {t}
                    </li>
                  ))}
                </ul>
                <div className="chapter-mobile-visual">
                  <ServiceVisual service={s} index={i} total={services.length} />
                </div>
                <Link to="/contact" search={{ service: s.title }} className="text-link chapter-cta">
                  Discuss a {s.title.toLowerCase()} project
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function SelectedWork() {
  const { projects, home } = useSite();
  if (!projects.length) return null;
  const list = [...projects].sort((a, b) => Number(b.featured) - Number(a.featured)).slice(0, 4);
  return (
    <section className="section selected-work" aria-labelledby="work-title">
      <div className="wrap">
        <Reveal className="section-head">
          <h2 id="work-title" className="h-section">
            {home.workTitle}
          </h2>
          <p>{home.workIntro}</p>
        </Reveal>
        <ProjectIndex projects={list} />
        <Link to="/work" className="btn btn-ghost section-more">
          All work <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

function Approach() {
  const { home } = useSite();
  const list = useRef<HTMLUListElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: list, offset: ["start 75%", "end 45%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 100, damping: 28 });
  return (
    <section className="section approach" aria-labelledby="approach-title">
      <div className="wrap approach-grid">
        <div className="approach-head">
          <p className="mono approach-label">01 / DELIVERY PRINCIPLES</p>
          <h2 id="approach-title" className="h-section">
            {home.approachTitle}
          </h2>
          <p className="approach-note">Clear decisions. Visible progress. Work built to keep moving.</p>
        </div>
        <div className="approach-list-shell">
          <div className="approach-rail" aria-hidden="true">
            <motion.span style={{ scaleY: reduced ? 1 : progress }} />
          </div>
          <ul className="approach-list" ref={list}>
            {home.approachPoints.map((p, i) => (
              <Reveal as="li" className="approach-item" key={p.title} delay={i * 0.07}>
                <span className="approach-number mono">{String(i + 1).padStart(2, "0")}</span>
                <div className="approach-copy">
                  <h3>{p.title}</h3>
                  <p>{p.body}</p>
                </div>
                <ArrowUpRight className="approach-arrow" aria-hidden="true" />
              </Reveal>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function ProcessTrack() {
  const { process } = useSite();
  const ref = useRef<HTMLOListElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 55%"] });
  const fill = useSpring(scrollYProgress, { stiffness: 100, damping: 28 });
  const marks = [Compass, Ruler, Code2, Rocket] as const;
  return (
    <section className="section process-track" aria-labelledby="process-title">
      <div className="wrap">
        <Reveal className="section-head process-track-head">
          <h2 id="process-title" className="h-section">
            From first idea to launch.
          </h2>
          <p>
            Four stages, one shared plan.{" "}
            <Link to="/process" className="text-link">
              See how each stage works
            </Link>
          </p>
        </Reveal>
        <ol className="track" ref={ref} aria-label="Four stages from discovery to launch">
          <motion.span
            className="track-fill"
            style={{ scaleX: reduced ? 1 : fill }}
            aria-hidden="true"
          />
          {process.map((stage, i) => (
            <Reveal as="li" key={stage.id} className="track-item" delay={i * 0.1}>
              <span className="track-node" aria-hidden="true" />
              <div className="track-topline">
                <span className="track-step mono">{String(i + 1).padStart(2, "0")}</span>
                {(() => {
                  const Mark = marks[i] ?? Compass;
                  return <Mark className="track-icon" aria-hidden="true" />;
                })()}
              </div>
              <h3>{stage.title}</h3>
              <p>{stage.summary}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Stack() {
  const { home } = useSite();
  const marks = [PanelsTopLeft, Smartphone, Database, CreditCard, Sparkles] as const;
  return (
    <section className="section stack" aria-labelledby="stack-title">
      <div className="wrap">
        <Reveal className="section-head stack-head">
          <p className="mono stack-kicker">03 / ENGINEERING TOOLKIT</p>
          <h2 id="stack-title" className="h-section">
            {home.stackTitle}
          </h2>
          <p>From product interfaces and connected systems to practical AI integrations.</p>
        </Reveal>
        <ol className="stack-layers" aria-label="Technology categories">
          {home.stack.map((layer, i) => (
            <Reveal
              as="li"
              key={layer.layer}
              className={`stack-layer${i === home.stack.length - 1 ? " stack-layer-ai" : ""}`}
              delay={i * 0.07}
            >
              <div className="stack-layer-head">
                <span className="mono stack-index">{String(i + 1).padStart(2, "0")}</span>
                <span className="stack-icon" aria-hidden="true">
                  {(() => {
                    const Mark = marks[i] ?? PanelsTopLeft;
                    return <Mark />;
                  })()}
                </span>
                <h3>{layer.layer}</h3>
              </div>
              <ul className="stack-tech-list" aria-label={`${layer.layer} technologies`}>
                  {layer.items.map((item) => (
                    <li key={item} className="stack-tech">
                      <span className="stack-tech-marker" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
              </ul>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Reviews() {
  const { reviews, home } = useSite();
  const featured = reviews.filter((r) => r.featured);
  const list = featured.length ? featured : reviews;
  if (!list.length) return null;
  return (
    <section className="section reviews" aria-labelledby="reviews-title">
      <div className="wrap">
        <Reveal className="section-head">
          <h2 id="reviews-title" className="h-section">
            {home.reviewsTitle}
          </h2>
        </Reveal>
        <ReviewsCarousel reviews={list} />
      </div>
    </section>
  );
}

function Studio() {
  const { home, site } = useSite();
  const section = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start 80%", "end 40%"],
  });
  const rule = useSpring(scrollYProgress, { stiffness: 90, damping: 26 });
  const initials = site.founder
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 3);

  return (
    <section className="section studio" aria-labelledby="studio-title" ref={section}>
      <div className="wrap studio-grid">
        <div className="studio-copy">
          <Reveal>
            <p className="kicker">{site.founderRole}</p>
          </Reveal>
          <MaskedLines
            as="h2"
            id="studio-title"
            lines={[home.studioTitle]}
            className="display studio-title"
          />
          <Reveal className="studio-body" delay={0.12}>
            <p className="lede">{home.studioBody}</p>
          </Reveal>
          <Reveal className="studio-foot" delay={0.2}>
            <motion.span
              className="studio-rule"
              style={{ scaleX: reduce ? 1 : rule }}
              aria-hidden="true"
            />
            <p className="studio-sign">
              <strong>{site.founder}</strong>
              <span>{site.location}</span>
            </p>
            <Link to="/about" className="text-link">
              More about the studio <ArrowRight aria-hidden="true" />
            </Link>
          </Reveal>
        </div>
        <Reveal className="studio-visual" delay={0.08}>
          <div className="studio-signal">
            <div className="studio-signal-head">
              <span className="mono">BUILDCRAFT / STUDIO MODEL</span>
              <span className="studio-signal-status"><i aria-hidden="true" /> FOUNDER-LED</span>
            </div>
            <div className="studio-signal-canvas">
              <svg className="studio-signal-route" viewBox="0 0 560 320" aria-hidden="true">
                <path className="studio-route-guide" d="M24 254H132V190H252V126H372V64H532" />
                <motion.path
                  className="studio-route-active"
                  d="M24 254H132V190H252V126H372V64H532"
                  style={{ pathLength: reduce ? 1 : rule }}
                />
                <rect className="studio-route-node" x="18" y="248" width="12" height="12" />
                <rect className="studio-route-node" x="246" y="120" width="12" height="12" />
                <rect className="studio-route-node" x="526" y="58" width="12" height="12" />
              </svg>
              <p className="studio-signal-monogram" aria-hidden="true">{initials || "J"}</p>
              <p className="studio-signal-caption mono">ONE ENGINEER / FULL PRODUCT OWNERSHIP</p>
            </div>
            <div className="studio-signal-foot">
              <div>
                <span className="mono">FOUNDER</span>
                <strong>{site.founder}</strong>
              </div>
              <div>
                <span className="mono">BASED IN</span>
                <strong>{site.location}</strong>
              </div>
              <span className="studio-signal-world mono">WORKING WORLDWIDE</span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function ChallengeTeaser() {
  const { home, challenge } = useSite();
  return (
    <section className="section challenge-teaser" aria-labelledby="challenge-teaser-title">
      <div className="wrap">
        <Reveal className="teaser-card">
          <div className="teaser-clock" aria-hidden="true">
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="52" className="tc-track" />
              <circle cx="60" cy="60" r="52" className="tc-arc" pathLength={100} />
            </svg>
            <span>24h</span>
          </div>
          <div>
            <h2 id="challenge-teaser-title" className="h-block">
              {home.challengeTeaserTitle}
            </h2>
            <p className="body-copy">{home.challengeTeaserBody}</p>
          </div>
          <Link to="/24-hour-challenge" className="btn btn-primary">
            {challenge.cta} <ArrowUpRight className="arrow" aria-hidden="true" />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

export function HomePage() {
  return (
    <>
      <Hero />
      <Stats />
      <ServiceChapters />
      <SelectedWork />
      <Approach />
      <ProcessTrack />
      <Reviews />
      <Stack />
      <Studio />
      <ChallengeTeaser />
    </>
  );
}
