import { useEffect, useRef, useState } from "react";
import type { ProjectSummary } from "@/lib/content/types";
import { fullPreviews } from "@/data/full-previews";
import { ProjectCover } from "./project-index";

/** Rendered pixels per second while scrolling down a preview. */
const SPEED = 420;
const MIN_DOWN_MS = 2600;
const MAX_DOWN_MS = 14000;
const HOLD_BOTTOM_MS = 1300;
const HOLD_TOP_MS = 700;
const EASE = "cubic-bezier(0.45, 0, 0.25, 1)";

function prefersReduced() {
  return (
    typeof window !== "undefined" &&
    (document.documentElement.classList.contains("reduced") ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  );
}

function currentY(el: HTMLElement) {
  const t = getComputedStyle(el).transform;
  if (!t || t === "none") return 0;
  return new DOMMatrixReadOnly(t).m42;
}

/**
 * A project shown in a browser frame. When the visitor hovers the surrounding card (or, on
 * touch screens, while the card is in view) the full-page capture scrolls from top to bottom
 * at a pace set by the page's length, pauses, and eases back. Leaving the card returns it to
 * the top. The frame never captures clicks: the card's own link still handles navigation.
 * Projects without a full-page capture fall back to their static cover.
 */
export function ScrollPreview({
  project,
  priority = false,
  sizes,
  className = "",
}: {
  project: ProjectSummary;
  priority?: boolean;
  sizes?: string;
  className?: string;
}) {
  const capture = fullPreviews[project.slug];
  const root = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const frame = root.current;
    const image = img.current;
    if (!frame || !image || !capture) return;
    const trigger = (frame.closest("a, [data-preview-trigger]") as HTMLElement | null) ?? frame;
    const viewport = frame.querySelector<HTMLElement>(".sp-viewport");
    if (!viewport) return;

    let active = false;
    let anim: Animation | null = null;
    let timer = 0;

    const distance = () => Math.max(0, image.offsetHeight - viewport.offsetHeight);
    const stop = () => {
      window.clearTimeout(timer);
      anim?.cancel();
      anim = null;
    };
    const move = (from: number, to: number, duration: number, then?: () => void) => {
      anim = image.animate(
        [
          { transform: `translate3d(0, ${from}px, 0)` },
          { transform: `translate3d(0, ${to}px, 0)` },
        ],
        { duration, easing: EASE, fill: "forwards" },
      );
      anim.onfinish = () => then?.();
    };
    const cycle = (from = 0) => {
      if (!active) return;
      const d = distance();
      if (d < 8) return;
      const down = Math.min(MAX_DOWN_MS, Math.max(MIN_DOWN_MS, ((d + from) / SPEED) * 1000));
      move(from, -d, down, () => {
        timer = window.setTimeout(() => {
          if (!active) return;
          move(-d, 0, Math.min(1600, 500 + d / 6), () => {
            timer = window.setTimeout(() => cycle(0), HOLD_TOP_MS);
          });
        }, HOLD_BOTTOM_MS);
      });
    };
    const start = () => {
      if (active || prefersReduced()) return;
      active = true;
      setPlaying(true);
      const go = () => {
        const y = currentY(image);
        stop();
        cycle(y);
      };
      if (image.complete && image.naturalHeight) go();
      else image.addEventListener("load", go, { once: true });
    };
    const end = () => {
      if (!active) return;
      active = false;
      setPlaying(false);
      const y = currentY(image);
      stop();
      if (y < -1) move(y, 0, Math.min(900, 350 + Math.abs(y) / 8));
    };

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let io: IntersectionObserver | null = null;
    const bind = () => {
      trigger.removeEventListener("pointerenter", start);
      trigger.removeEventListener("pointerleave", end);
      trigger.removeEventListener("focusin", start);
      trigger.removeEventListener("focusout", end);
      io?.disconnect();
      io = null;
      if (fine.matches) {
        trigger.addEventListener("pointerenter", start);
        trigger.addEventListener("pointerleave", end);
        trigger.addEventListener("focusin", start);
        trigger.addEventListener("focusout", end);
      } else if ("IntersectionObserver" in window) {
        // Touch screens: play while the frame is mostly on screen.
        io = new IntersectionObserver(
          ([entry]) => (entry && entry.intersectionRatio >= 0.75 ? start() : end()),
          { threshold: [0, 0.75] },
        );
        io.observe(frame);
      }
    };
    bind();
    fine.addEventListener("change", bind);
    const onVisibility = () => document.hidden && end();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      active = false;
      stop();
      io?.disconnect();
      fine.removeEventListener("change", bind);
      document.removeEventListener("visibilitychange", onVisibility);
      trigger.removeEventListener("pointerenter", start);
      trigger.removeEventListener("pointerleave", end);
      trigger.removeEventListener("focusin", start);
      trigger.removeEventListener("focusout", end);
    };
  }, [capture]);

  return (
    <div
      ref={root}
      className={`sp ${className}`}
      data-playing={playing || undefined}
      data-static={capture ? undefined : true}
    >
      <div className="sp-bar" aria-hidden="true">
        <span className="sp-dots">
          <i />
          <i />
          <i />
        </span>
        <span className="sp-address">{project.title}</span>
        {capture && <span className="sp-hint">Full page</span>}
      </div>
      {capture ? (
        <div className="sp-viewport">
          <img
            ref={img}
            src={capture.src}
            alt={project.coverAlt || `${project.title} — full homepage`}
            width={capture.width}
            height={capture.height}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            sizes={sizes}
            draggable={false}
          />
        </div>
      ) : (
        <ProjectCover project={project} priority={priority} {...(sizes ? { sizes } : {})} />
      )}
    </div>
  );
}
