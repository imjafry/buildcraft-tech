import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProjectMedia } from "@/data/crm";
import { checkMediaFile, fileToMedia, MEDIA_ACCEPT, moveItem } from "@/lib/project-media";

function useDrop(onFiles: (files: File[]) => void) {
  const [over, setOver] = useState(false);
  return {
    over,
    props: {
      onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(true); },
      onDragLeave: () => setOver(false),
      onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); onFiles(Array.from(e.dataTransfer.files)); },
    },
  };
}

export function CoverUploader({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const pick = (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const check = checkMediaFile(file, true);
    if (!check.ok) return setError(check.error);
    setError("");
    onChange(URL.createObjectURL(file));
  };
  const drop = useDrop(pick);
  return (
    <div className={`media-cover ${drop.over ? "is-over" : ""}`} {...drop.props}>
      {value ? <img src={value} alt="Project cover" /> : (
        <button type="button" className="media-cover-empty" onClick={() => input.current?.click()}>
          <ImagePlus /> <strong>Upload cover</strong><span>Drag an image here or click · 1:1 works best</span>
        </button>
      )}
      {value && (
        <div className="media-cover-actions">
          <Button type="button" variant="studio" onClick={() => input.current?.click()}><Upload /> Replace</Button>
          <Button type="button" variant="studioIcon" aria-label="Remove cover" onClick={() => onChange("")}><Trash2 /></Button>
        </div>
      )}
      {error && <p className="media-error" role="alert">{error}</p>}
      <input ref={input} type="file" accept="image/*" hidden aria-label="Cover image" onChange={(e) => { pick(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
    </div>
  );
}

export function GalleryEditor({ items, onChange }: { items: ProjectMedia[]; onChange: (items: ProjectMedia[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const add = (files: File[]) => {
    const nextErrors: string[] = [];
    const added: ProjectMedia[] = [];
    files.forEach((file) => {
      const check = checkMediaFile(file);
      if (check.ok) added.push(fileToMedia(file, check.kind));
      else nextErrors.push(check.error);
    });
    setErrors(nextErrors);
    if (added.length) onChange([...items, ...added]);
  };
  const drop = useDrop(add);
  const update = (id: string, caption: string) => onChange(items.map((m) => (m.id === id ? { ...m, caption } : m)));
  return (
    <div className="media-gallery-editor">
      <div className="media-gallery-grid">
        {items.map((m, i) => (
          <figure key={m.id} className="media-tile">
            {m.kind === "video" ? <video src={m.url} muted playsInline controls preload="metadata" /> : <img src={m.url} alt={m.caption || m.name} />}
            <span className="media-kind">{m.kind === "video" ? "VIDEO" : "IMAGE"} · 0{i + 1}</span>
            <input aria-label={`Caption for ${m.name}`} placeholder="Add a caption" value={m.caption} onChange={(e) => update(m.id, e.target.value)} />
            <div className="media-tile-actions">
              <Button type="button" variant="studioIcon" aria-label="Move earlier" disabled={i === 0} onClick={() => onChange(moveItem(items, i, i - 1))}><ArrowLeft /></Button>
              <Button type="button" variant="studioIcon" aria-label="Move later" disabled={i === items.length - 1} onClick={() => onChange(moveItem(items, i, i + 1))}><ArrowRight /></Button>
              <Button type="button" variant="studioIcon" aria-label={`Remove ${m.name}`} onClick={() => onChange(items.filter((x) => x.id !== m.id))}><Trash2 /></Button>
            </div>
          </figure>
        ))}
        <button type="button" className={`media-add ${drop.over ? "is-over" : ""}`} onClick={() => input.current?.click()} {...drop.props}>
          <Upload /><strong>Add images or videos</strong><span>Drop files or click · up to 50 MB each</span>
        </button>
      </div>
      {errors.map((e) => <p key={e} className="media-error" role="alert">{e}</p>)}
      <input ref={input} type="file" accept={MEDIA_ACCEPT} multiple hidden aria-label="Gallery files" onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
    </div>
  );
}
