import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import type { Review } from "@/lib/content/types";

/** Scroll-snap carousel of approved client reviews with previous/next controls. */
export function ReviewsCarousel({ reviews }: { reviews: Review[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const go = (dir: number) => {
    const el = track.current;
    if (!el) return;
    const next = Math.max(0, Math.min(reviews.length - 1, index + dir));
    const card = el.children[next] as HTMLElement | undefined;
    if (card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft, behavior: "smooth" });
    setIndex(next);
  };
  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const cards = Array.from(el.children) as HTMLElement[];
    const i = cards.findIndex((c) => c.offsetLeft - el.offsetLeft >= el.scrollLeft - 8);
    if (i >= 0 && i !== index) setIndex(i);
  };
  return (
    <div
      className="reviews-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Client reviews"
    >
      <ul className="reviews-track" ref={track} onScroll={onScroll}>
        {reviews.map((r, i) => (
          <li
            key={r.id}
            className="review"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${reviews.length}`}
          >
            <figure>
              <p className="review-rating" role="img" aria-label={`Rated ${r.rating} out of 5`}>
                {Array.from({ length: 5 }, (_, n) => (
                  <span key={n} data-on={n < r.rating || undefined} aria-hidden="true" />
                ))}
              </p>
              <blockquote>
                <p>“{r.quote}”</p>
              </blockquote>
              <figcaption>
                <strong>{r.name}</strong>
                <span>{[r.role, r.company].filter(Boolean).join(", ")}</span>
                {r.source &&
                  (r.sourceUrl ? (
                    <a
                      href={r.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="review-source"
                    >
                      {r.source} <ArrowUpRight aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="review-source">{r.source}</span>
                  ))}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
      {reviews.length > 1 && (
        <div className="reviews-controls">
          <span className="mono" aria-live="polite">
            {index + 1} / {reviews.length}
          </span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => go(-1)}
            disabled={index === 0}
            aria-label="Previous review"
          >
            <ArrowLeft />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => go(1)}
            disabled={index === reviews.length - 1}
            aria-label="Next review"
          >
            <ArrowRight />
          </button>
        </div>
      )}
    </div>
  );
}
