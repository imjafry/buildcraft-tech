import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import type { ProjectMediaItem } from "@/lib/content/types";
import { Reveal } from "./motion";

/** Editorial gallery: wide/narrow rhythm, images open in a keyboard-friendly lightbox. */
export function MediaGallery({ items, title }: { items: ProjectMediaItem[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const images = items.filter((m) => m.kind === "image");
  const current = open === null ? null : images[open];
  const step = (dir: number) =>
    setOpen((i) => (i === null ? i : (i + dir + images.length) % images.length));
  return (
    <>
      <div className="gallery">
        {items.map((m, i) => (
          <Reveal as="figure" key={m.id} className={`gallery-item ${i % 3 === 0 ? "is-wide" : ""}`}>
            {m.kind === "video" ? (
              <video
                src={m.url}
                muted
                loop
                playsInline
                autoPlay
                controls
                preload="metadata"
                aria-label={m.alt}
              />
            ) : (
              <button
                type="button"
                onClick={() => setOpen(images.indexOf(m))}
                aria-label={`Enlarge: ${m.alt}`}
              >
                <img
                  src={m.url}
                  alt={m.alt}
                  loading="lazy"
                  decoding="async"
                  width={m.width ?? 1600}
                  height={m.height ?? 1000}
                />
                <span className="gallery-zoom" aria-hidden="true">
                  <Maximize2 />
                </span>
              </button>
            )}
            {m.caption && <figcaption>{m.caption}</figcaption>}
          </Reveal>
        ))}
      </div>
      <Dialog.Root
        open={current !== null && current !== undefined}
        onOpenChange={(o) => !o && setOpen(null)}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="lightbox-overlay" />
          <Dialog.Content
            className="lightbox"
            aria-describedby={undefined}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") step(1);
              if (e.key === "ArrowLeft") step(-1);
            }}
          >
            <Dialog.Title className="sr-only">
              {title} — {current?.alt}
            </Dialog.Title>
            {current && <img src={current.url} alt={current.alt} />}
            <div className="lightbox-bar">
              {images.length > 1 && (
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Previous image"
                  onClick={() => step(-1)}
                >
                  <ChevronLeft />
                </button>
              )}
              <span>
                {current?.caption || current?.alt} · {(open ?? 0) + 1} / {images.length}
              </span>
              {images.length > 1 && (
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Next image"
                  onClick={() => step(1)}
                >
                  <ChevronRight />
                </button>
              )}
              <Dialog.Close asChild>
                <button type="button" className="icon-btn" aria-label="Close">
                  <X />
                </button>
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
