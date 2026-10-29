import type { ProjectMedia } from "@/data/crm";

export const MAX_MEDIA_BYTES = 50 * 1024 * 1024;
export const MEDIA_ACCEPT = "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime";

export type MediaCheck = { ok: true; kind: ProjectMedia["kind"] } | { ok: false; error: string };

export function checkMediaFile(file: Pick<File, "type" | "size" | "name">, imagesOnly = false): MediaCheck {
  const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : null;
  if (!kind || (imagesOnly && kind !== "image"))
    return { ok: false, error: `${file.name}: ${imagesOnly ? "use a PNG, JPG, WebP or GIF image" : "use an image or MP4/WebM/MOV video"}.` };
  if (file.size > MAX_MEDIA_BYTES) return { ok: false, error: `${file.name}: files must be 50 MB or smaller.` };
  return { ok: true, kind };
}

/** Preview-only: object URLs live until reload; swap for a storage upload when the backend is connected. */
export function fileToMedia(file: File, kind: ProjectMedia["kind"]): ProjectMedia {
  return { id: crypto.randomUUID(), url: URL.createObjectURL(file), kind, name: file.name, caption: "" };
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
}
