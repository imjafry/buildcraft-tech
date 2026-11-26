import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Laptop,
  Maximize2,
  Minimize2,
  Monitor,
  Play,
  RotateCw,
  Smartphone,
  Tablet,
  X,
} from "lucide-react";
import type { ProjectDetail } from "@/lib/content/types";
import { liveUrlOrNull } from "@/lib/project-links";
import { easeOut } from "./motion";

const viewports = [
  { id: "desktop", label: "Desktop", width: 1440, icon: Monitor },
  { id: "laptop", label: "Laptop", width: 1180, icon: Laptop },
  { id: "tablet", label: "Tablet", width: 820, icon: Tablet },
  { id: "mobile", label: "Mobile", width: 390, icon: Smartphone },
] as const;
type ViewportId = (typeof viewports)[number]["id"];

/** Whether this project has anything to preview. */
export function hasPreview(project: ProjectDetail) {
  const p = project.preview;
  if (p.mode === "embed") return Boolean(liveUrlOrNull(p.url)) || Boolean(p.imageUrl || p.videoUrl);
  if (p.mode === "media")
    return Boolean(p.imageUrl || p.videoUrl || project.media.length || project.coverUrl);
  return false;
}

/**
 * Full-screen preview of a project inside a browser-style frame, without an address bar.
 * Sites are framed only when they allow it (checked in the admin from X-Frame-Options / CSP);
 * otherwise, or if the frame fails to load, the approved screenshot or walkthrough video is shown.
 */
export function LivePreview({
  project,
  open,
  onOpenChange,
}: {
  project: ProjectDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const reduced = useReducedMotion();
  const [viewport, setViewport] = useState<ViewportId>("desktop");
  const [expanded, setExpanded] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const embedUrl =
    project.preview.mode === "embed" && project.preview.embeddable !== false
      ? liveUrlOrNull(project.preview.url)
      : null;
  const showEmbed = Boolean(embedUrl) && !failed;
  const external = project.showExternalLink
    ? liveUrlOrNull(project.liveUrl || project.preview.url)
    : null;
  const width = viewports.find((v) => v.id === viewport)?.width ?? 1440;
  const fallbackImage =
    project.preview.imageUrl ||
    project.coverUrl ||
    project.media.find((m) => m.kind === "image")?.url ||
    "";

  useEffect(() => {
    if (!open) return;
    setLoaded(false);
    setFailed(false);
    // A frame that never fires "load" (blocked, offline) falls back after a timeout.
    const timer = window.setTimeout(() => setFailed((f) => f || !loadedRef.current), 12000);
    return () => window.clearTimeout(timer);
  }, [open, reloadKey]);
  const loadedRef = useRef(false);
  useEffect(() => {
    loadedRef.current = loaded;
  }, [loaded]);

  useEffect(() => {
    const el = stage.current;
    if (!el || !open) return;
    const fit = () => setScale(Math.min(1, (el.clientWidth - 32) / width));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, width, expanded]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="lp-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby="lp-desc">
              <motion.div
                className="lp"
                data-expanded={expanded || undefined}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.98 }}
                transition={{ duration: 0.5, ease: easeOut }}
              >
                <div className="lp-bar">
                  <div className="lp-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </div>
                  <Dialog.Title className="lp-title">
                    {project.title}
                    <span> — live preview</span>
                  </Dialog.Title>
                  <p id="lp-desc" className="sr-only">
                    {showEmbed
                      ? "An interactive preview of the website. Press Escape to close."
                      : "Screenshots of the website. Press Escape to close."}
                  </p>
                  {showEmbed && (
                    <div className="lp-viewports" role="radiogroup" aria-label="Preview size">
                      {viewports.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          role="radio"
                          aria-checked={viewport === v.id}
                          aria-label={v.label}
                          title={v.label}
                          onClick={() => setViewport(v.id)}
                        >
                          <v.icon />
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="lp-actions">
                    {showEmbed && (
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="Reload preview"
                        onClick={() => setReloadKey((k) => k + 1)}
                      >
                        <RotateCw />
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={expanded ? "Exit full screen" : "Full screen"}
                      onClick={() => setExpanded((e) => !e)}
                    >
                      {expanded ? <Minimize2 /> : <Maximize2 />}
                    </button>
                    <Dialog.Close asChild>
                      <button type="button" className="icon-btn" aria-label="Close preview">
                        <X />
                      </button>
                    </Dialog.Close>
                  </div>
                </div>
                <div className="lp-stage" ref={stage}>
                  {showEmbed ? (
                    <div className="lp-frame-wrap" style={{ width: width * scale }}>
                      {!loaded && (
                        <div className="lp-loading" role="status">
                          <span className="lp-spinner" aria-hidden="true" />
                          Loading preview…
                        </div>
                      )}
                      <iframe
                        key={reloadKey}
                        src={embedUrl ?? undefined}
                        title={`${project.title} — interactive preview`}
                        className="lp-frame"
                        style={{ width, height: `${100 / scale}%`, transform: `scale(${scale})` }}
                        loading="lazy"
                        referrerPolicy="strict-origin-when-cross-origin"
                        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                        onLoad={() => setLoaded(true)}
                        onError={() => setFailed(true)}
                      />
                    </div>
                  ) : (
                    <MediaFallback project={project} image={fallbackImage} />
                  )}
                </div>
                <div className="lp-foot">
                  <span>
                    {showEmbed
                      ? "You’re browsing the live site inside BuildCraft."
                      : embedUrl && failed
                        ? "This site can’t be shown inside another page, so here is an approved walkthrough instead."
                        : "Approved screenshots and walkthrough."}
                  </span>
                  {external && (
                    <a
                      href={external}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-link"
                    >
                      Open the website in a new tab <ArrowUpRight aria-hidden="true" />
                    </a>
                  )}
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

function MediaFallback({ project, image }: { project: ProjectDetail; image: string }) {
  const video = project.preview.videoUrl;
  const [playing, setPlaying] = useState(false);
  if (video) {
    return (
      <div className="lp-media">
        {playing ? (
          <video
            src={video}
            controls
            autoPlay
            playsInline
            poster={image || undefined}
            aria-label={`${project.title} walkthrough`}
          />
        ) : (
          <button
            type="button"
            className="lp-poster"
            onClick={() => setPlaying(true)}
            aria-label="Play the walkthrough video"
          >
            {image && <img src={image} alt="" />}
            <span className="lp-play">
              <Play />
            </span>
          </button>
        )}
      </div>
    );
  }
  const shots = [
    image,
    ...project.media.filter((m) => m.kind === "image").map((m) => m.url),
  ].filter((u, i, a) => u && a.indexOf(u) === i);
  if (!shots.length)
    return <p className="lp-empty">A preview hasn’t been added for this project yet.</p>;
  return (
    <div className="lp-scroll" tabIndex={0} aria-label="Project screenshots">
      {shots.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={`${project.title} — screen ${i + 1}`}
          loading={i ? "lazy" : "eager"}
        />
      ))}
    </div>
  );
}
