import { useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import type { ProjectMedia } from "@/data/crm";
import { Reveal } from "./motion";

/** Editorial gallery: first item spans full width, the rest alternate in a two-column rhythm; opens a lightbox. */
export function ProjectMediaGallery({ items }: { items: ProjectMedia[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const current = open === null ? null : items[open];
  const step = (dir: number) => setOpen((i) => (i === null ? i : (i + dir + items.length) % items.length));
  return (
    <>
      <div className="case-media-grid">
        {items.map((m, i) => (
          <Reveal key={m.id} className={`case-media-item ${i === 0 || i % 3 === 0 ? "is-wide" : ""}`}>
            <figure>
              {m.kind === "video" ? (
                <video src={m.url} muted loop playsInline autoPlay controls preload="metadata" aria-label={m.caption || m.name} />
              ) : (
                <button type="button" onClick={() => setOpen(i)} aria-label={`Open ${m.caption || m.name}`}>
                  <img src={m.url} alt={m.caption || m.name} loading="lazy" />
                  <span className="case-media-zoom"><Maximize2 size={14} /></span>
                </button>
              )}
              {m.caption && <figcaption><span>0{i + 1}</span>{m.caption}</figcaption>}
            </figure>
          </Reveal>
        ))}
      </div>
      <Dialog open={current !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="studio-dialog case-lightbox" onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}>
          <DialogTitle className="sr-only">{current?.caption || current?.name}</DialogTitle>
          <DialogDescription className="sr-only">Project media viewer</DialogDescription>
          {current && (current.kind === "video"
            ? <video src={current.url} controls autoPlay playsInline />
            : <img src={current.url} alt={current.caption || current.name} />)}
          <div className="case-lightbox-bar">
            <Button variant="studioIcon" aria-label="Previous" onClick={() => step(-1)}><ChevronLeft /></Button>
            <span>{current?.caption || current?.name} · {(open ?? 0) + 1} / {items.length}</span>
            <Button variant="studioIcon" aria-label="Next" onClick={() => step(1)}><ChevronRight /></Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
