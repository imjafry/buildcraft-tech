import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useSite } from "./site-context";
import { Reveal } from "./motion";
import type { ProjectSummary } from "@/lib/content/types";
import { ENTITY } from "@/lib/seo";

const FALLBACK_PORTRAIT = "/founder/founder.png";

/* ------------------------------------------------------------------ hero */

function LetterName({ name }: { name: string }) {
  const words = name.split(" ");
  const [first, ...rest] = words;
  const lines = rest.length ? [first ?? "", rest.join(" ")] : [first ?? ""];
  let n = 0;
  return (
    <h1 className="ab-name">
      {/* The animated letters show the display name; crawlers and screen readers get the full name. */}
      <span className="sr-only">{ENTITY.founderName}</span>
      {lines.map((line, li) => (
        <span className="ab-name-line" key={li} aria-hidden="true">
          {[...line].map((ch, ci) => {
            const i = n++;
            return (
              <span key={ci} className="ab-ch" style={{ "--i": i } as CSSProperties}>
                {ch === " " ? " " : ch}
              </span>
            );
          })}
        </span>
      ))}
    </h1>
  );
}

function Portrait({ src, alt, badge }: { src: string; alt: string; badge: string }) {
  const card = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  const reduce = useReducedMotion();

  // An image that failed before hydration never fires onError in React; check once.
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, []);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== "mouse" || !card.current) return;
    const r = card.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    card.current.style.setProperty("--rx", `${(0.5 - y) * 10}deg`);
    card.current.style.setProperty("--ry", `${(x - 0.5) * 12}deg`);
    card.current.style.setProperty("--mx", `${x * 100}%`);
    card.current.style.setProperty("--my", `${y * 100}%`);
  };
  const onLeave = () => {
    card.current?.style.setProperty("--rx", "0deg");
    card.current?.style.setProperty("--ry", "0deg");
  };

  const ring = `${badge} · `.repeat(2);
  return (
    <div className="ab-portrait-wrap">
      <div className="ab-portrait" ref={card} onPointerMove={onMove} onPointerLeave={onLeave}>
        {failed ? (
          <div className="ab-monogram" role="img" aria-label={alt}>
            <span>JMD</span>
          </div>
        ) : (
          <img
            ref={img}
            src={src}
            alt={alt}
            width={900}
            height={1125}
            fetchPriority="high"
            onError={() => setFailed(true)}
          />
        )}
        <span className="ab-spot" aria-hidden="true" />
      </div>
      <svg className="ab-ring" viewBox="0 0 200 200" aria-hidden="true">
        <defs>
          <path id="ab-ring-path" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
        </defs>
        <text>
          <textPath href="#ab-ring-path">{ring}</textPath>
        </text>
      </svg>
    </div>
  );
}

/* --------------------------------------------------------------- figures */

function parseFigure(v: string) {
  const m = v.match(/^([^\d]*)([\d,.]+)(.*)$/);
  if (!m) return null;
  const [, pre = "", digits = "", post = ""] = m;
  const n = Number(digits.replace(/,/g, ""));
  return Number.isFinite(n) ? { pre, n, post, comma: digits.includes(",") } : null;
}

function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const f = parseFigure(value);
    const el = ref.current;
    if (!f || !el || document.documentElement.classList.contains("reduced")) return;
    const fmt = (x: number) =>
      `${f.pre}${f.comma ? Math.round(x).toLocaleString("en-US") : Math.round(x)}${f.post}`;
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const tick = (t: number) => {
          const p = Math.min(1, (t - t0) / 1400);
          setShown(fmt(f.n * (1 - Math.pow(1 - p, 4))));
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        setShown(fmt(0));
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);
  return (
    <span ref={ref} className="ab-stat-value">
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}

/* ---------------------------------------------------------------- offers */

function Offers({ offers }: { offers: { title: string; body: string }[] }) {
  const [active, setActive] = useState(0);
  return (
    <div className="ab-offers">
      <ul className="ab-offer-list">
        {offers.map((o, i) => (
          <li key={o.title} data-active={i === active || undefined}>
            <button
              type="button"
              aria-expanded={i === active}
              aria-controls={`offer-${i}`}
              onClick={() => setActive(i)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setActive(i)}
              onFocus={() => setActive(i)}
            >
              <span className="ab-offer-title">{o.title}</span>
              <ArrowUpRight aria-hidden="true" />
            </button>
            <p className="ab-offer-inline" id={`offer-${i}`} hidden={i !== active}>
              {o.body}
            </p>
          </li>
        ))}
      </ul>
      <div className="ab-offer-panel" aria-hidden="true">
        <motion.p
          key={active}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          {offers[active]?.body}
        </motion.p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- work wall */

function WorkCard({ p, hidden, load }: { p: ProjectSummary; hidden?: boolean; load: boolean }) {
  return (
    <li className="ab-wall-card" data-dup={hidden || undefined}>
      <Link
        to="/work/$slug"
        params={{ slug: p.slug }}
        tabIndex={hidden ? -1 : undefined}
        aria-hidden={hidden || undefined}
      >
        {load ? (
          <img src={p.coverUrl} alt="" width={480} height={300} decoding="async" />
        ) : (
          <span className="ab-wall-ph" />
        )}
        <span className="ab-wall-meta">
          <span>{p.title}</span>
          <span className="ab-wall-cat">{p.category}</span>
        </span>
      </Link>
    </li>
  );
}

function WorkWall({ projects }: { projects: ProjectSummary[] }) {
  // Native lazy loading misses images that slide in sideways, so load the covers
  // once the wall comes within a screen of the viewport.
  const ref = useRef<HTMLDivElement>(null);
  const [load, setLoad] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return setLoad(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setLoad(true);
          io.disconnect();
        }
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const withCover = projects.filter((p) => p.coverUrl);
  if (withCover.length < 4) return null;
  const half = Math.ceil(withCover.length / 2);
  const rows = [withCover.slice(0, half), withCover.slice(half)];
  return (
    <div className="ab-wall" ref={ref}>
      {rows.map((row, ri) => (
        <div className="ab-wall-row" data-dir={ri % 2 ? "rev" : undefined} key={ri}>
          <ul className="ab-wall-track" style={{ "--n": row.length } as CSSProperties}>
            {row.map((p) => (
              <WorkCard p={p} key={p.slug} load={load} />
            ))}
            {row.map((p) => (
              <WorkCard p={p} key={`${p.slug}-dup`} hidden load={load} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------- timeline */

function Timeline({
  items,
}: {
  items: { period: string; title: string; org: string; body: string }[];
}) {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 55%"] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  return (
    <ol className="ab-timeline" ref={ref}>
      <motion.span className="ab-timeline-fill" style={{ scaleY }} aria-hidden="true" />
      {items.map((t, i) => (
        <Reveal as="li" key={`${t.org}-${t.period}`} delay={Math.min(i, 3) * 0.04}>
          <span className="ab-tl-period mono">{t.period}</span>
          <span className="ab-tl-dot" aria-hidden="true" />
          <div className="ab-tl-body">
            <h3>
              {t.title} <span>{t.org}</span>
            </h3>
            {t.body && <p>{t.body}</p>}
          </div>
        </Reveal>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ page */

export function AboutPage() {
  const { about, site, projects } = useSite();
  const published = projects.filter((p) => p.status !== "draft" && p.status !== "archived");
  const portrait = about.portraitUrl || FALLBACK_PORTRAIT;
  const upwork = site.socials.find((s) => /upwork/i.test(s.label));
  const badge = site.availabilityOpen ? site.availability : site.founderRole;

  return (
    <div className="ab">
      <header className="wrap ab-hero">
        <div className="ab-hero-copy">
          <p className="kicker">{site.founderRole}</p>
          <LetterName name={site.founder} />
          {about.tagline && <p className="ab-tagline">{about.tagline}</p>}
          <p className="ab-intro">{about.intro}</p>
          <div className="ab-actions">
            <Link to="/contact" className="btn btn-primary">
              Start a project <ArrowUpRight className="arrow" aria-hidden="true" />
            </Link>
            {upwork && (
              <a
                className="btn btn-ghost"
                href={upwork.href}
                target="_blank"
                rel="noopener noreferrer me"
              >
                Upwork profile <ArrowUpRight className="arrow" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
        <Portrait src={portrait} alt={about.portraitAlt} badge={badge} />
      </header>

      {about.stats.length > 0 && (
        <section className="wrap ab-stats" aria-label="In numbers">
          <dl>
            {about.stats.map((s) => (
              <div key={s.label}>
                <dt>{s.label}</dt>
                <dd>
                  <CountUp value={s.value} />
                </dd>
              </div>
            ))}
          </dl>
          {about.statsNote && <p className="ab-note">{about.statsNote}</p>}
        </section>
      )}

      <section className="wrap section ab-story" aria-labelledby="ab-story-title">
        <Reveal>
          <h2 id="ab-story-title" className="h-section">
            {about.headline}
          </h2>
        </Reveal>
        <div className="ab-story-copy">
          {about.story.map((p, i) => (
            <Reveal as="div" key={p} delay={i * 0.06}>
              <p>{p}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {about.offers.length > 0 && (
        <section className="wrap section ab-section" aria-labelledby="ab-offers-title">
          <div className="ab-head">
            <p className="kicker">What clients bring me</p>
            <h2 id="ab-offers-title" className="h-section">
              Five kinds of work, one engineer.
            </h2>
          </div>
          <Offers offers={about.offers} />
        </section>
      )}

      {published.length >= 4 && (
        <section className="section ab-section ab-work" aria-labelledby="ab-work-title">
          <div className="wrap ab-head ab-head-row">
            <div>
              <p className="kicker">Selected work</p>
              <h2 id="ab-work-title" className="h-section">
                {published.length} sites and apps, live.
              </h2>
            </div>
            <Link to="/work" className="btn btn-ghost">
              See all work <ArrowUpRight className="arrow" aria-hidden="true" />
            </Link>
          </div>
          <WorkWall projects={published} />
        </section>
      )}

      {about.timeline.length > 0 && (
        <section className="wrap section ab-section ab-career" aria-labelledby="ab-career-title">
          <div className="ab-head ab-sticky">
            <p className="kicker">Career</p>
            <h2 id="ab-career-title" className="h-section">
              Seven years of shipping.
            </h2>
          </div>
          <Timeline items={about.timeline} />
        </section>
      )}

      {about.quotes.length > 0 && (
        <section className="wrap section ab-quotes" aria-label="What clients said">
          {about.quotes.map((q, i) => (
            <Reveal as="figure" key={q.quote} delay={i * 0.08}>
              <blockquote>
                <p>{q.quote}</p>
              </blockquote>
              <figcaption>{q.source}</figcaption>
            </Reveal>
          ))}
        </section>
      )}

      <section
        className="wrap section ab-section ab-split"
        aria-label="How I work with AI and my stack"
      >
        {about.aiNote && (
          <div>
            <p className="kicker">How I use AI</p>
            <p className="ab-ai">{about.aiNote}</p>
          </div>
        )}
        <div>
          <p className="kicker">Stack</p>
          <dl className="ab-stack">
            {(about.stack.length
              ? about.stack
              : [{ group: "Toolkit", items: about.toolkit.join(", ") }]
            ).map((g) => (
              <div key={g.group}>
                <dt>{g.group}</dt>
                <dd>
                  {g.items
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((s) => (
                      <span key={s}>{s}</span>
                    ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {about.principles.length > 0 && (
        <section className="wrap section ab-section" aria-labelledby="ab-steps-title">
          <div className="ab-head">
            <p className="kicker">How a project runs</p>
            <h2 id="ab-steps-title" className="h-section">
              From first call to handover.
            </h2>
          </div>
          <ol className="ab-steps">
            {about.principles.map((p, i) => (
              <Reveal as="li" key={p.title} delay={i * 0.06}>
                <span className="ab-step-n mono">{String(i + 1).padStart(2, "0")}</span>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </Reveal>
            ))}
          </ol>
        </section>
      )}

      <section className="wrap section ab-section ab-find" aria-labelledby="ab-find-title">
        <div>
          <p className="kicker">{about.workingTitle}</p>
          <ul className="ab-working">
            {about.working.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 id="ab-find-title" className="ab-find-title">
            Find me on
          </h2>
          <ul className="ab-links">
            {site.socials.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer me">
                  <span>{s.label}</span>
                  <ArrowUpRight aria-hidden="true" />
                </a>
              </li>
            ))}
            <li>
              <Link to="/jafry-mondol-deep">
                <span>Quick facts: Jafry Mondol Deep</span>
                <ArrowRight aria-hidden="true" />
              </Link>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
