import { Link } from "@tanstack/react-router";
import type { MouseEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { portfolioProjects, type StudioProject } from "@/data/studio";
export { ProcessSection } from "./process-section";
export { ServiceSection } from "./service-section";
import { Reveal } from "./motion";
import { useCrm } from "./crm-provider";
export function PlaceholderImage({ label, className = "" }: { label: string; className?: string }) {
  return (
    <div className={`placeholder-image ${className}`} role="img" aria-label={label}>
      <span>{label}</span>
      <div className="scanline" />
    </div>
  );
}
export function ProjectCard({ project, index }: { project: StudioProject; index: number }) {
  return (
    <Link to="/work/$slug" params={{ slug: project.slug }} className="project-card">
      <PlaceholderImage label={`[PROJECT ${index + 1} · SCREENSHOT]`} />
      <div className="project-card-copy">
        <h3>
          {project.title}
          <ArrowUpRight />
        </h3>
        <p>[Result metric] · {project.tech[0]}</p>
      </div>
    </Link>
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
  return (
    <section className="reviews-section page-width section-space">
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
      <div className="review-grid">
        {published.map((review, index) => (
          <ReviewCard key={review.id} review={review} index={index} />
        ))}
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
