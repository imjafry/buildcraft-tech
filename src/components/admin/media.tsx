import { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Copy, FileText, ImagePlus, Search, Trash2, Upload, X } from "lucide-react";
import type { Row } from "@/lib/supabase/database.types";
import { db, friendlyError } from "./session";
import { Confirm, EmptyState, PageHeader, SkeletonRows, Spinner } from "./ui";

export const MEDIA_BUCKET = "project-media";
export const mediaFolders = ["general", "projects", "founder", "documents", "seo"] as const;
export type MediaFolder = (typeof mediaFolders)[number];
const ACCEPT =
  "image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif,video/mp4,video/webm,application/pdf";
const MAX_BYTES = 25 * 1024 * 1024;

function imageSize(file: File): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml")
    return Promise.resolve(null);
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

/** Uploads one file to Supabase Storage and records it in the media library. */
export async function uploadMedia(
  file: File,
  folder: MediaFolder = "general",
  alt = "",
): Promise<Row<"media_assets">> {
  if (!ACCEPT.split(",").includes(file.type))
    throw new Error(`${file.name}: this file type isn’t supported.`);
  if (file.size > MAX_BYTES) throw new Error(`${file.name}: files must be 25 MB or smaller.`);
  const supabase = db();
  const ext = file.name.includes(".")
    ? file.name
        .split(".")
        .pop()!
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
    : "bin";
  const base =
    file.name
      .replace(/\.[^.]+$/, "")
      .normalize("NFKD")
      .replace(/[^A-Za-z0-9_-]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 50) || "file";
  const path = `${folder}/${new Date().toISOString().slice(0, 7)}/${Date.now().toString(36)}-${base}.${ext}`;
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
  if (error) throw new Error(friendlyError(error));
  const publicUrl = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
  const size = await imageSize(file);
  const { data: user } = await supabase.auth.getUser();
  const { data, error: insertError } = await supabase
    .from("media_assets")
    .insert({
      bucket: MEDIA_BUCKET,
      path,
      public_url: publicUrl,
      file_name: file.name,
      mime_type: file.type,
      size_bytes: file.size,
      width: size?.width ?? null,
      height: size?.height ?? null,
      alt,
      folder,
      created_by: user.user?.id ?? null,
    })
    .select()
    .single();
  if (insertError || !data) throw new Error(friendlyError(insertError));
  return data;
}

function useMedia(folder: string, search: string) {
  return useQuery({
    queryKey: ["media_assets", folder, search],
    queryFn: async () => {
      let q = db()
        .from("media_assets")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (folder !== "all") q = q.eq("folder", folder);
      if (search.trim())
        q = q.or(
          `file_name.ilike.*${search.trim().replace(/[,()*]/g, " ")}*,alt.ilike.*${search.trim().replace(/[,()*]/g, " ")}*`,
        );
      const { data, error } = await q;
      if (error) throw new Error(friendlyError(error));
      return data;
    },
  });
}

function UploadButton({
  folder,
  onUploaded,
  label = "Upload files",
}: {
  folder: MediaFolder;
  onUploaded?: (rows: Row<"media_assets">[]) => void;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const run = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const done: Row<"media_assets">[] = [];
    for (const file of Array.from(files)) {
      try {
        done.push(await uploadMedia(file, folder));
      } catch (error) {
        toast.error(friendlyError(error));
      }
    }
    setBusy(false);
    if (done.length) {
      toast.success(`Uploaded ${done.length} file${done.length > 1 ? "s" : ""}`);
      void qc.invalidateQueries({ queryKey: ["media_assets"] });
      onUploaded?.(done);
    }
    if (input.current) input.current.value = "";
  };
  return (
    <>
      <button
        type="button"
        className="ad-btn ad-btn-primary"
        onClick={() => input.current?.click()}
        disabled={busy}
      >
        {busy ? <Spinner /> : <Upload />} {busy ? "Uploading…" : label}
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        hidden
        onChange={(e) => void run(e.target.files)}
      />
    </>
  );
}

function MediaThumb({ asset }: { asset: Row<"media_assets"> }) {
  if (asset.mime_type.startsWith("image/"))
    return <img src={asset.public_url} alt={asset.alt || asset.file_name} loading="lazy" />;
  if (asset.mime_type.startsWith("video/"))
    return <video src={asset.public_url} muted preload="metadata" />;
  return (
    <span className="ad-media-file">
      <FileText /> {asset.mime_type.split("/")[1]?.toUpperCase()}
    </span>
  );
}

/** Dialog for choosing (or uploading) an image from the media library. */
export function MediaPicker({
  open,
  onOpenChange,
  onPick,
  folder = "projects",
  accept = "image",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (asset: Row<"media_assets">) => void;
  folder?: MediaFolder;
  accept?: "image" | "video" | "any";
}) {
  const [search, setSearch] = useState("");
  const { data, isLoading, error } = useMedia("all", search);
  const list = (data ?? []).filter((a) => accept === "any" || a.mime_type.startsWith(`${accept}/`));
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ad-sheet-overlay" />
        <Dialog.Content className="ad-picker" aria-describedby={undefined}>
          <div className="ad-sheet-head">
            <Dialog.Title>Choose from media</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="ad-icon" aria-label="Close">
                <X />
              </button>
            </Dialog.Close>
          </div>
          <div className="ad-toolbar">
            <label className="ad-search">
              <Search aria-hidden="true" />
              <span className="sr-only">Search media</span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search files"
              />
            </label>
            <UploadButton
              folder={folder}
              label="Upload new"
              onUploaded={(rows) => {
                if (rows[0]) {
                  onPick(rows[0]);
                  onOpenChange(false);
                }
              }}
            />
          </div>
          <div className="ad-picker-grid">
            {isLoading && <SkeletonRows rows={3} cols={3} />}
            {error && <p className="ad-error">{(error as Error).message}</p>}
            {!isLoading && !list.length && (
              <EmptyState title="No media yet" body="Upload a file to use it here." />
            )}
            {list.map((a) => (
              <button
                key={a.id}
                type="button"
                className="ad-media-tile"
                onClick={() => {
                  onPick(a);
                  onOpenChange(false);
                }}
              >
                <MediaThumb asset={a} />
                <span>{a.file_name}</span>
              </button>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** URL field with preview, upload and library picker. */
export function ImageField({
  id,
  label,
  value,
  onChange,
  folder = "projects",
  accept = "image",
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (url: string, asset?: Row<"media_assets">) => void;
  folder?: MediaFolder;
  accept?: "image" | "video";
  hint?: string | undefined;
}) {
  const [picker, setPicker] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const asset = await uploadMedia(file, folder);
      onChange(asset.public_url, asset);
      toast.success("Uploaded");
    } catch (error) {
      toast.error(friendlyError(error));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  return (
    <div className="ad-field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="ad-hint">{hint}</p>}
      <div className="ad-image-field">
        <div className="ad-image-preview">
          {value ? (
            accept === "video" ? (
              <video src={value} muted preload="metadata" />
            ) : (
              <img src={value} alt="" />
            )
          ) : (
            <ImagePlus aria-hidden="true" />
          )}
        </div>
        <div className="ad-image-controls">
          <input
            id={id}
            type="url"
            value={value}
            placeholder="https://…"
            onChange={(e) => onChange(e.target.value)}
          />
          <div className="ad-row">
            <button
              type="button"
              className="ad-btn ad-btn-sm"
              onClick={() => input.current?.click()}
              disabled={busy}
            >
              {busy ? <Spinner /> : <Upload />} Upload
            </button>
            <button type="button" className="ad-btn ad-btn-sm" onClick={() => setPicker(true)}>
              Library
            </button>
            {value && (
              <button
                type="button"
                className="ad-btn ad-btn-sm ad-btn-ghost"
                onClick={() => onChange("")}
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept={
          accept === "video"
            ? "video/mp4,video/webm"
            : "image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif"
        }
        onChange={(e) => void upload(e.target.files?.[0])}
      />
      <MediaPicker
        open={picker}
        onOpenChange={setPicker}
        onPick={(a) => onChange(a.public_url, a)}
        folder={folder}
        accept={accept}
      />
    </div>
  );
}

/** Media library page: upload, browse by folder, edit alt text, copy URL, delete. */
export function MediaLibraryPage() {
  const [folder, setFolder] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Row<"media_assets"> | null>(null);
  const { data, isLoading, error } = useMedia(folder, search);
  const qc = useQueryClient();
  const [alt, setAlt] = useState("");
  const [assetFolder, setAssetFolder] = useState<MediaFolder>("general");
  const [saving, setSaving] = useState(false);
  const select = (a: Row<"media_assets">) => {
    setSelected(a);
    setAlt(a.alt);
    setAssetFolder(a.folder as MediaFolder);
  };
  const save = async () => {
    if (!selected) return;
    setSaving(true);
    const { error: e } = await db()
      .from("media_assets")
      .update({ alt, folder: assetFolder })
      .eq("id", selected.id);
    setSaving(false);
    if (e) return void toast.error(friendlyError(e));
    toast.success("Saved");
    void qc.invalidateQueries({ queryKey: ["media_assets"] });
  };
  const remove = async () => {
    if (!selected) return;
    const supabase = db();
    const { error: se } = await supabase.storage.from(selected.bucket).remove([selected.path]);
    if (se) return void toast.error(friendlyError(se));
    const { error: de } = await supabase.from("media_assets").delete().eq("id", selected.id);
    if (de) return void toast.error(friendlyError(de));
    toast.success("Deleted");
    setSelected(null);
    void qc.invalidateQueries({ queryKey: ["media_assets"] });
  };
  return (
    <>
      <PageHeader
        title="Media library"
        description="Images, screenshots, founder photos, videos and documents stored in Supabase Storage."
        actions={<UploadButton folder={folder === "all" ? "general" : (folder as MediaFolder)} />}
      />
      <div className="ad-toolbar">
        <label className="ad-search">
          <Search aria-hidden="true" />
          <span className="sr-only">Search media</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or alt text"
          />
        </label>
        <div className="ad-segmented" role="tablist" aria-label="Folder">
          {["all", ...mediaFolders].map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={folder === f}
              onClick={() => setFolder(f)}
            >
              {f[0]!.toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <div className="ad-media-layout">
        <div className="ad-media-grid">
          {isLoading && <SkeletonRows rows={4} cols={4} />}
          {error && <p className="ad-error">{(error as Error).message}</p>}
          {!isLoading && !data?.length && (
            <EmptyState
              title="No files here"
              body="Upload images or documents to use them across the site."
            />
          )}
          {data?.map((a) => (
            <button
              key={a.id}
              type="button"
              className="ad-media-tile"
              aria-pressed={selected?.id === a.id}
              onClick={() => select(a)}
            >
              <MediaThumb asset={a} />
              <span>{a.file_name}</span>
              {!a.alt && a.mime_type.startsWith("image/") && (
                <small className="ad-warn-text">No alt text</small>
              )}
            </button>
          ))}
        </div>
        {selected && (
          <aside className="ad-media-detail" aria-label="File details">
            <div className="ad-media-detail-preview">
              <MediaThumb asset={selected} />
            </div>
            <dl className="ad-dl">
              <div>
                <dt>File</dt>
                <dd>{selected.file_name}</dd>
              </div>
              <div>
                <dt>Type</dt>
                <dd>{selected.mime_type}</dd>
              </div>
              <div>
                <dt>Size</dt>
                <dd>
                  {(selected.size_bytes / 1024).toFixed(0)} KB
                  {selected.width ? ` · ${selected.width}×${selected.height}` : ""}
                </dd>
              </div>
            </dl>
            <div className="ad-field">
              <label htmlFor="media-alt">Alt text</label>
              <p className="ad-hint">Describe the image for screen readers and search engines.</p>
              <textarea
                id="media-alt"
                rows={3}
                value={alt}
                onChange={(e) => setAlt(e.target.value)}
              />
            </div>
            <div className="ad-field">
              <label htmlFor="media-folder">Folder</label>
              <select
                id="media-folder"
                value={assetFolder}
                onChange={(e) => setAssetFolder(e.target.value as MediaFolder)}
              >
                {mediaFolders.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="ad-row">
              <button
                type="button"
                className="ad-btn ad-btn-primary"
                onClick={() => void save()}
                disabled={saving}
              >
                {saving ? <Spinner /> : <Check />} Save
              </button>
              <button
                type="button"
                className="ad-btn"
                onClick={() => {
                  void navigator.clipboard.writeText(selected.public_url);
                  toast.success("URL copied");
                }}
              >
                <Copy /> Copy URL
              </button>
              <Confirm
                trigger={
                  <button type="button" className="ad-btn ad-btn-danger">
                    <Trash2 /> Delete
                  </button>
                }
                title="Delete this file?"
                body="The file is removed from storage permanently. Pages that still use its URL will show a broken image."
                onConfirm={remove}
              />
            </div>
          </aside>
        )}
      </div>
    </>
  );
}
