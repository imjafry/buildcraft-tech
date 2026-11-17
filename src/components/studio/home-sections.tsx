import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { portfolioProjects, type StudioProject } from "@/data/studio";
export { ProcessSection } from "./process-section";
export { ServiceSection } from "./service-section";
import { Reveal } from "./motion";
import { useCrm } from "./crm-provider";
import { liveUrlLabel, liveUrlOrNull } from "@/lib/project-links";
export function PlaceholderImage({ label, className = "" }: { label: string; className?: string }) {
  return (
    <div className={`placeholder-image ${className}`} role="img" aria-label={label}>
      <span>{label}</span>
      <div className="scanline" />
    </div>
  );
}
export function ProjectCard({ project, index }: { project: StudioProject; index: number }) {
  const { projects } = useCrm();
  const liveUrl = liveUrlOrNull(
    projects.find((item) => item.details?.portfolioSlug === project.slug)?.details?.liveUrl,
  );
  return (
    <div className="project-card">
      <Link
        to="/work/$slug"
        params={{ slug: project.slug }}
        className="project-card-link"
        aria-label={`${project.title} — case study`}
      />
      <PlaceholderImage label={`[PROJECT ${index + 1} · SCREENSHOT]`} />
      <div className="project-card-copy">
        <h3>
          {project.title}
          <ArrowUpRight />
        </h3>
        <p>[Result metric] · {project.tech[0]}</p>
      </div>
      {liveUrl && (
        <a
          className="project-card-live"
          href={liveUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${liveUrlLabel(liveUrl)} in a new tab`}
        >
          Live site <ArrowUpRight />
        </a>
      )}
    </div>
  );
}
export function SelectedWork() {
  return (
    <section className="selected-work section-space">
      <Reveal className="page-width section-heading">
        <div>
          <p className="section-label">/ 02 — SELECTED WORK</p>
          <h2>Proof, not promises</h2>
        </div>
      </Reveal>
      <div className="project-marquee">
        <div className="project-track">
          {[0, 1].flatMap((copy) =>
            portfolioProjects.map((project, index) => (
              <ProjectCard key={`${copy}-${project.id}`} project={project} index={index} />
            )),
          )}
        </div>
      </div>
    </section>
  );
}
export function ReviewsSection() {
  const { reviews } = useCrm();
  const published = reviews.filter((review) => review.published && review.featured);
  const trackRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const reduced = useReducedMotion();
  const step = (direction: number) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".review-card");
    const width = card ? card.offsetWidth + 16 : track.clientWidth;
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    const atStart = track.scrollLeft <= 4;
    if (direction > 0 && atEnd) track.scrollTo({ left: 0, behavior: "smooth" });
    else if (direction < 0 && atStart) track.scrollTo({ left: track.scrollWidth, behavior: "smooth" });
    else track.scrollBy({ left: direction * width, behavior: "smooth" });
  };
  useEffect(() => {
    if (paused || reduced || published.length < 2) return;
    const timer = window.setInterval(() => step(1), 4500);
    return () => window.clearInterval(timer);
  }, [paused, reduced, published.length]);
  const onScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    setProgress(max > 0 ? track.scrollLeft / max : 1);
  };
  return (
    <section className="reviews-section page-width section-space" aria-roledescription="carousel" aria-label="Client reviews">
      <Reveal className="section-heading">
        <div>
          <p className="section-label">/ 03 — REVIEWS</p>
          <h2>Clients say it best</h2>
        </div>
        <div className="review-rating">
          <strong>[5.0]</strong>
          <span>from [00] verified reviews</span>
        </div>
      </Reveal>
      <div
        className="review-carousel"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <div className="review-grid review-track" ref={trackRef} onScroll={onScroll}>
          {published.map((review, index) => (
            <ReviewCard key={review.id} review={review} index={index} />
          ))}
        </div>
        <div className="review-controls">
          <div className="review-progress" aria-hidden="true">
            <motion.span animate={{ scaleX: Math.max(progress, 0.08) }} transition={{ duration: 0.4 }} />
          </div>
          <span className="review-status">{paused ? "PAUSED" : "AUTO"}</span>
          <Button variant="studioIcon" aria-label="Previous reviews" onClick={() => step(-1)}><ArrowLeft /></Button>
          <Button variant="studioIcon" aria-label="Next reviews" onClick={() => step(1)}><ArrowRight /></Button>
        </div>
      </div>
      {!published.length && <p className="empty-state">No featured reviews.</p>}
    </section>
  );
}
type ReviewItem = ReturnType<typeof useCrm>["reviews"][number];
function ReviewCard({ review, index }: { review: ReviewItem; index: number }) {
  const reduced = useReducedMotion();
  const onMove = (event: MouseEvent<HTMLElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--spot-x", `${event.clientX - bounds.left}px`);
    event.currentTarget.style.setProperty("--spot-y", `${event.clientY - bounds.top}px`);
  };
  return (
    <motion.article
      className="review-card"
      onMouseMove={onMove}
      initial={reduced ? false : { opacity: 0, y: 32, rotateX: 8 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.7, delay: index * 0.12, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="review-quote-mark" aria-hidden="true">“</span>
      <div className="review-card-top">
        <span className="stars" aria-label={`${review.rating} stars`}>
          {Array.from({ length: review.rating }, (_, star) => (
            <motion.span
              key={star}
              aria-hidden="true"
              initial={reduced ? false : { opacity: 0, scale: 0.3 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.12 + 0.3 + star * 0.07, type: "spring", stiffness: 300, damping: 14 }}
            >
              ★
            </motion.span>
          ))}
        </span>
        <span className="review-index">0{index + 1}</span>
      </div>
      <blockquote>“{review.quote}”</blockquote>
      <div className="review-author">
        <span className="review-avatar" aria-hidden="true" />
        <div>
          <strong>{review.name}</strong>
          <p>
            {review.role}, {review.company} · {review.source}
          </p>
        </div>
      </div>
      <motion.span
        className="review-line"
        aria-hidden="true"
        initial={reduced ? false : { scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ delay: index * 0.12 + 0.4, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
    </motion.article>
  );
}
