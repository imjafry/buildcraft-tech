import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { services, portfolioProjects, processSteps, type StudioProject } from "@/data/studio";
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
export function ServiceSection() {
  return (
    <section className="services-section page-width" id="services">
      <Reveal className="section-heading">
        <div>
          <p className="section-label">/ 01 — SERVICES</p>
          <h2>What we build</h2>
        </div>
      </Reveal>
      <div className="service-list">
        {services.map((service) => (
          <Reveal key={service.number}>
            <Link to="/contact" className="service-row">
              <span className="service-number">{service.number}</span>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              <ArrowUpRight className="service-hover-arrow" />
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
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
export function ProcessSection() {
  return (
    <section className="process-section page-width section-space" id="process">
      <Reveal>
        <p className="section-label">/ 04 — PROCESS</p>
        <div className="process-grid">
          {processSteps.map((step, index) => (
            <div key={step.title}>
              <p>STEP 0{index + 1}</p>
              <h3>{step.title}</h3>
              <span>{step.description}</span>
            </div>
          ))}
        </div>
      </Reveal>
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
        {published.map((review) => (
          <Reveal className="review-card" key={review.id}>
            <span className="stars" aria-label={`${review.rating} stars`}>
              {"★".repeat(review.rating)}
            </span>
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
          </Reveal>
        ))}
      </div>
      {!published.length && <p className="empty-state">No featured reviews.</p>}
    </section>
  );
}
