import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, ExternalLink, Pencil, RotateCcw } from "lucide-react";
import type { Row } from "@/lib/supabase/database.types";
import { publicPaths, absoluteUrl } from "@/lib/seo";
import { invalidateSiteData } from "@/lib/content/site-data";
import { db, friendlyError } from "./session";
import { FieldGrid, validate, type FieldDef, type Values } from "./fields";
import { Badge, Confirm, ErrorNote, PageHeader, Sheet, SkeletonRows, Spinner } from "./ui";
import { ResourcePage } from "./resource";
import { redirectsConfig } from "./resources";

const labels: Record<string, string> = {
  "/": "Homepage",
  "/work": "Work",
  "/services": "Services",
  "/process": "Process",
  "/about": "About",
  "/24-hour-challenge": "24-hour challenge",
  "/contact": "Contact",
  "/privacy": "Privacy",
};
const fields: FieldDef[] = [
  {
    key: "title",
    label: "Page title",
    type: "text",
    max: 120,
    hint: "Shown in search results and browser tabs. “— BuildCraft” is added automatically. Aim for 50–60 characters.",
  },
  {
    key: "description",
    label: "Meta description",
    type: "textarea",
    max: 320,
    hint: "Aim for 140–160 characters.",
  },
  {
    key: "canonical_url",
    label: "Canonical URL (optional)",
    type: "text",
    hint: "Only set this if the page should point to a different address. Defaults to the page itself.",
  },
  { key: "og_title", label: "Social title (optional)", type: "text", max: 120 },
  { key: "og_description", label: "Social description (optional)", type: "textarea", max: 320 },
  {
    key: "og_image_url",
    label: "Social sharing image",
    type: "image",
    hint: "1200×630. Defaults to the BuildCraft sharing image.",
  },
  { key: "noindex", label: "Hide from search engines (noindex)", type: "boolean" },
];

function Snippet({
  path,
  title,
  description,
}: {
  path: string;
  title: string;
  description: string;
}) {
  const full = title
    ? title.includes("BuildCraft")
      ? title
      : `${title} — BuildCraft`
    : `${labels[path] ?? path} — BuildCraft`;
  return (
    <div className="ad-snippet" aria-label="Search result preview">
      <small>{absoluteUrl(path).replace("https://", "")}</small>
      <strong data-long={full.length > 62 || undefined}>{full}</strong>
      <p data-long={description.length > 160 || undefined}>
        {description || "Uses the page’s built-in description."}
      </p>
      <span className="ad-muted ad-small">
        {full.length} / 60 characters · {description.length} / 160 characters
      </span>
    </div>
  );
}

function EditSheet({
  path,
  row,
  onClose,
}: {
  path: string;
  row: Row<"seo_metadata"> | undefined;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [values, setValues] = useState<Values>(() => ({
    title: "",
    description: "",
    canonical_url: "",
    og_title: "",
    og_description: "",
    og_image_url: "",
    noindex: false,
    ...(row as unknown as Values | undefined),
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => setErrors({}), [path]);
  const save = async () => {
    const found = validate(fields, values);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    const { error } = await db()
      .from("seo_metadata")
      .upsert(
        {
          path,
          title: String(values["title"] ?? ""),
          description: String(values["description"] ?? ""),
          canonical_url: String(values["canonical_url"] ?? ""),
          og_title: String(values["og_title"] ?? ""),
          og_description: String(values["og_description"] ?? ""),
          og_image_url: String(values["og_image_url"] ?? ""),
          noindex: Boolean(values["noindex"]),
        },
        { onConflict: "path" },
      );
    setBusy(false);
    if (error) return void toast.error(friendlyError(error));
    toast.success("SEO settings saved");
    invalidateSiteData();
    void qc.invalidateQueries({ queryKey: ["seo_metadata"] });
    onClose();
  };
  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={`SEO — ${labels[path] ?? path}`}
      description={path}
      footer={
        <>
          {row && (
            <Confirm
              trigger={
                <button type="button" className="ad-btn">
                  <RotateCcw /> Use defaults
                </button>
              }
              title="Remove the custom SEO settings?"
              body="The page goes back to its built-in title and description."
              confirmLabel="Use defaults"
              onConfirm={async () => {
                const { error } = await db().from("seo_metadata").delete().eq("path", path);
                if (error) toast.error(friendlyError(error));
                invalidateSiteData();
                void qc.invalidateQueries({ queryKey: ["seo_metadata"] });
                onClose();
              }}
            />
          )}
          <span className="ad-spacer" />
          <button type="button" className="ad-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="ad-btn ad-btn-primary"
            onClick={() => void save()}
            disabled={busy}
          >
            {busy ? <Spinner /> : <Check />} Save
          </button>
        </>
      }
    >
      <Snippet
        path={path}
        title={String(values["title"] ?? "")}
        description={String(values["description"] ?? "")}
      />
      <FieldGrid
        fields={fields}
        values={values}
        errors={errors}
        onChange={(k, v) => setValues((s) => ({ ...s, [k]: v }))}
      />
    </Sheet>
  );
}

export function SeoPage() {
  const [tab, setTab] = useState<"pages" | "redirects">("pages");
  const [editing, setEditing] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["seo_metadata"],
    queryFn: async () => {
      const { data: rows, error: e } = await db().from("seo_metadata").select("*");
      if (e) throw new Error(friendlyError(e));
      return rows;
    },
  });
  return (
    <>
      <PageHeader
        title="SEO"
        description={
          <>
            Titles, descriptions and sharing images per page. Case studies are edited in Portfolio.{" "}
            <a className="ad-link" href="/sitemap.xml" target="_blank" rel="noopener">
              sitemap.xml
            </a>{" "}
            ·{" "}
            <a className="ad-link" href="/robots.txt" target="_blank" rel="noopener">
              robots.txt
            </a>
          </>
        }
      />
      <div className="ad-segmented ad-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "pages"}
          onClick={() => setTab("pages")}
        >
          Pages
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "redirects"}
          onClick={() => setTab("redirects")}
        >
          Redirects
        </button>
      </div>
      {tab === "redirects" ? (
        <ResourcePage config={redirectsConfig} />
      ) : isLoading ? (
        <SkeletonRows />
      ) : error ? (
        <ErrorNote error={(error as Error).message} />
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>Page</th>
                <th>Title</th>
                <th>Description</th>
                <th>Indexing</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {publicPaths.map((path) => {
                const row = data?.find((r) => r.path === path);
                return (
                  <tr key={path}>
                    <td>
                      <button type="button" className="ad-link" onClick={() => setEditing(path)}>
                        <strong>{labels[path] ?? path}</strong>
                        <small>{path}</small>
                      </button>
                    </td>
                    <td>{row?.title || <span className="ad-muted">Default</span>}</td>
                    <td>
                      <span className="ad-clamp">
                        {row?.description || <span className="ad-muted">Default</span>}
                      </span>
                    </td>
                    <td>
                      {row?.noindex ? (
                        <Badge tone="warn">noindex</Badge>
                      ) : (
                        <Badge tone="lime">Indexed</Badge>
                      )}
                    </td>
                    <td className="ad-col-actions">
                      <div className="ad-row-actions">
                        <a
                          className="ad-icon"
                          href={path}
                          target="_blank"
                          rel="noopener"
                          aria-label="View page"
                        >
                          <ExternalLink />
                        </a>
                        <button
                          type="button"
                          className="ad-icon"
                          aria-label="Edit"
                          onClick={() => setEditing(path)}
                        >
                          <Pencil />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <EditSheet
          key={editing}
          path={editing}
          row={data?.find((r) => r.path === editing)}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
