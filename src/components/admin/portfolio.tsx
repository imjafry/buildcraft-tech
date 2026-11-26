import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ExternalLink,
  Eye,
  ImagePlus,
  Plus,
  Radar,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import type { Row, Update } from "@/lib/supabase/database.types";
import { invalidateSiteData } from "@/lib/content/site-data";
import { checkEmbeddable } from "@/lib/admin.functions";
import { db, friendlyError } from "./session";
import { FieldGrid, slugify, validate, type FieldDef, type Values } from "./fields";
import { MediaPicker, uploadMedia } from "./media";
import {
  Badge,
  Confirm,
  EmptyState,
  ErrorNote,
  PageHeader,
  SkeletonRows,
  Spinner,
  fmtDate,
} from "./ui";

type Project = Row<"portfolio_projects">;
const statusTone = { draft: "warn", published: "lime", archived: "muted" } as const;

export function PortfolioListPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [status, setStatus] = useState<string>("all");
  const { data, isLoading, error } = useQuery({
    queryKey: ["portfolio_projects", "list"],
    queryFn: async () => {
      const [p, c] = await Promise.all([
        db().from("portfolio_projects").select("*").order("position"),
        db().from("project_categories").select("*").order("position"),
      ]);
      if (p.error) throw new Error(friendlyError(p.error));
      return { projects: p.data, categories: c.data ?? [] };
    },
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["portfolio_projects"] });
    invalidateSiteData();
  };
  const list = (data?.projects ?? []).filter((p) => status === "all" || p.status === status);
  const update = async (p: Project, patch: Update<"portfolio_projects">, message: string) => {
    const { error: e } = await db().from("portfolio_projects").update(patch).eq("id", p.id);
    if (e) return void toast.error(friendlyError(e));
    toast.success(message);
    refresh();
  };
  const move = async (index: number, dir: -1 | 1) => {
    const all = data?.projects ?? [];
    const a = all[index];
    const b = all[index + dir];
    if (!a || !b) return;
    const s = db();
    const [r1, r2] = await Promise.all([
      s
        .from("portfolio_projects")
        .update({ position: b.position === a.position ? a.position + dir : b.position })
        .eq("id", a.id),
      s.from("portfolio_projects").update({ position: a.position }).eq("id", b.id),
    ]);
    if (r1.error || r2.error) return void toast.error(friendlyError(r1.error ?? r2.error));
    refresh();
  };
  const create = async () => {
    const position = (data?.projects.reduce((m, p) => Math.max(m, p.position), 0) ?? 0) + 1;
    const slug = `new-project-${Date.now().toString(36)}`;
    const { data: row, error: e } = await db()
      .from("portfolio_projects")
      .insert({ title: "Untitled project", slug, status: "draft", position })
      .select()
      .single();
    if (e || !row) return void toast.error(friendlyError(e));
    refresh();
    void navigate({ to: "/admin/portfolio/$id", params: { id: row.id } });
  };
  return (
    <>
      <PageHeader
        title="Portfolio"
        description="Case studies shown on /work, in this order. Only published projects are public; drafts can be previewed while signed in."
        actions={
          <>
            <Link to="/admin/portfolio/categories" className="ad-btn">
              Categories
            </Link>
            <button type="button" className="ad-btn ad-btn-primary" onClick={() => void create()}>
              <Plus /> New case study
            </button>
          </>
        }
      />
      <div className="ad-toolbar">
        <div className="ad-segmented" role="tablist" aria-label="Status">
          {["all", "published", "draft", "archived"].map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={status === s}
              onClick={() => setStatus(s)}
            >
              {s[0]!.toUpperCase() + s.slice(1)}{" "}
              <small>
                {s === "all"
                  ? (data?.projects.length ?? 0)
                  : (data?.projects.filter((p) => p.status === s).length ?? 0)}
              </small>
            </button>
          ))}
        </div>
      </div>
      {isLoading ? (
        <SkeletonRows />
      ) : error ? (
        <ErrorNote error={(error as Error).message} />
      ) : !list.length ? (
        <EmptyState
          title="No case studies here"
          body="Create a case study to show a project on the website."
        />
      ) : (
        <ol className="ad-portfolio">
          {list.map((p) => {
            const index = data!.projects.indexOf(p);
            const cat = data!.categories.find((c) => c.id === p.category_id);
            const placeholder = p.title.includes("[") || p.summary.includes("[");
            return (
              <li key={p.id}>
                <div className="ad-portfolio-thumb">
                  {p.cover_url ? (
                    <img src={p.cover_url} alt="" />
                  ) : (
                    <ImagePlus aria-hidden="true" />
                  )}
                </div>
                <div className="ad-portfolio-copy">
                  <Link to="/admin/portfolio/$id" params={{ id: p.id }} className="ad-link">
                    <strong>{p.title}</strong>
                  </Link>
                  <small>
                    /work/{p.slug} · {cat?.name ?? "No category"} · updated {fmtDate(p.updated_at)}
                  </small>
                  <span className="ad-row">
                    <Badge tone={statusTone[p.status as keyof typeof statusTone]}>{p.status}</Badge>
                    {p.featured && <Badge tone="info">Featured</Badge>}
                    {placeholder && <Badge tone="danger">Contains placeholder text</Badge>}
                  </span>
                </div>
                <div className="ad-row-actions">
                  <button
                    type="button"
                    className="ad-icon"
                    aria-label="Move up"
                    disabled={index === 0}
                    onClick={() => void move(index, -1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    type="button"
                    className="ad-icon"
                    aria-label="Move down"
                    disabled={index === data!.projects.length - 1}
                    onClick={() => void move(index, 1)}
                  >
                    <ArrowDown />
                  </button>
                  <button
                    type="button"
                    className="ad-icon"
                    aria-label={p.featured ? "Remove from featured" : "Feature on homepage"}
                    aria-pressed={p.featured}
                    onClick={() =>
                      void update(
                        p,
                        { featured: !p.featured },
                        p.featured ? "Removed from featured" : "Featured on the homepage",
                      )
                    }
                  >
                    <Star />
                  </button>
                  <a
                    className="ad-icon"
                    href={`/work/${p.slug}`}
                    target="_blank"
                    rel="noopener"
                    aria-label="Preview"
                  >
                    <Eye />
                  </a>
                  {p.status === "published" ? (
                    <button
                      type="button"
                      className="ad-btn ad-btn-sm"
                      onClick={() => void update(p, { status: "draft" }, "Unpublished")}
                    >
                      Unpublish
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ad-btn ad-btn-sm ad-btn-primary"
                      disabled={placeholder}
                      title={
                        placeholder ? "Replace the placeholder text before publishing" : undefined
                      }
                      onClick={() => void update(p, { status: "published" }, "Published")}
                    >
                      Publish
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

const sections = [
  { id: "basics", label: "Basics" },
  { id: "story", label: "Case study" },
  { id: "tech", label: "Technologies & role" },
  { id: "media", label: "Cover & gallery" },
  { id: "preview", label: "Live preview" },
  { id: "seo", label: "SEO" },
] as const;

function useCategories() {
  return useQuery({
    queryKey: ["project_categories", "options"],
    queryFn: async () => {
      const { data, error } = await db()
        .from("project_categories")
        .select("id,name")
        .order("position");
      if (error) throw error;
      return data;
    },
  });
}

export function PortfolioEditorPage({ id }: { id: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const cats = useCategories();
  const project = useQuery({
    queryKey: ["portfolio_projects", id],
    queryFn: async () => {
      const { data, error } = await db()
        .from("portfolio_projects")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(friendlyError(error));
      return data;
    },
  });
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const loadedAt = useRef<string | null>(null);
  useEffect(() => {
    if (project.data && loadedAt.current !== project.data.updated_at) {
      setValues(project.data as unknown as Values);
      loadedAt.current = project.data.updated_at;
      setDirty(false);
    }
  }, [project.data]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const fields = useMemo(() => {
    const categoryOptions = (cats.data ?? []).map((c) => ({ value: c.id, label: c.name }));
    const basics: FieldDef[] = [
      { key: "title", label: "Project title", type: "text", required: true, max: 120 },
      {
        key: "slug",
        label: "URL slug",
        type: "slug",
        required: true,
        hint: "The page lives at /work/slug. Changing it on a published project adds a redirect automatically.",
      },
      { key: "category_id", label: "Category", type: "select", options: categoryOptions },
      { key: "client_name", label: "Client name (as shown)", type: "text" },
      { key: "year", label: "Year", type: "text", max: 20 },
      { key: "role", label: "Role (short)", type: "text", placeholder: "Full-stack build" },
      { key: "summary", label: "One-sentence summary", type: "textarea", max: 600, required: true },
      {
        key: "client_id",
        label: "Linked client record",
        type: "relation",
        relation: { table: "clients", label: "name" },
      },
      {
        key: "crm_project_id",
        label: "Linked client project",
        type: "relation",
        relation: { table: "projects", label: "title" },
      },
      { key: "featured", label: "Feature on the homepage", type: "boolean" },
    ];
    const story: FieldDef[] = [
      {
        key: "overview",
        label: "Description",
        type: "richtext",
        hint: "What was built, for whom, and how it fits together.",
      },
      {
        key: "key_features",
        label: "Key features",
        type: "repeater",
        itemLabel: "Feature",
        subfields: [
          { key: "title", label: "Feature", required: true },
          { key: "description", label: "What it does for users", type: "textarea" },
        ],
      },
      {
        key: "problems_solved",
        label: "Problems solved",
        type: "repeater",
        itemLabel: "Problem",
        subfields: [
          { key: "title", label: "Problem", required: true },
          { key: "description", label: "How it was solved", type: "textarea" },
        ],
      },
      {
        key: "results",
        label: "Results (only genuine, verifiable figures)",
        type: "repeater",
        itemLabel: "Result",
        subfields: [
          { key: "value", label: "Value", required: true },
          { key: "label", label: "Label", required: true },
        ],
      },
      { key: "future_plans", label: "Future plans", type: "textarea" },
    ];
    const tech: FieldDef[] = [
      {
        key: "tech_groups",
        label: "Technologies",
        type: "repeater",
        itemLabel: "Group",
        subfields: [
          { key: "group", label: "Group (e.g. Frontend)", required: true },
          { key: "items", label: "Technologies", type: "tags" },
        ],
      },
      { key: "role_detail", label: "Role & contributions", type: "textarea" },
      { key: "team", label: "Team & collaboration", type: "textarea" },
      {
        key: "technical_details",
        label: "Technical details",
        type: "repeater",
        itemLabel: "Area",
        subfields: [
          { key: "area", label: "Area (e.g. Backend)", required: true },
          {
            key: "items_text",
            label: "Decisions — one per line, “Decision — why”",
            type: "textarea",
          },
        ],
      },
    ];
    const preview: FieldDef[] = [
      {
        key: "live_url",
        label: "Public website address",
        type: "url",
        hint: "Used for the “Visit” link.",
      },
      { key: "show_external_link", label: "Show a link to the live website", type: "boolean" },
      {
        key: "preview_mode",
        label: "Live preview",
        type: "select",
        required: true,
        options: [
          { value: "none", label: "No preview button" },
          { value: "embed", label: "Interactive (framed website)" },
          { value: "media", label: "Screenshots / video only" },
        ],
      },
      {
        key: "preview_url",
        label: "Address to show in the preview frame",
        type: "url",
        when: { key: "preview_mode", equals: ["embed"] },
      },
      {
        key: "preview_image_url",
        label: "Fallback screenshot",
        type: "image",
        hint: "Shown when the website can’t be framed, or for screenshot previews.",
        when: { key: "preview_mode", equals: ["embed", "media"] },
      },
      {
        key: "preview_video_url",
        label: "Walkthrough video (optional)",
        type: "video",
        when: { key: "preview_mode", equals: ["embed", "media"] },
      },
    ];
    const seo: FieldDef[] = [
      {
        key: "seo_title",
        label: "SEO title",
        type: "text",
        max: 120,
        hint: "Defaults to “Title — Category”.",
      },
      {
        key: "seo_description",
        label: "Meta description",
        type: "textarea",
        max: 320,
        hint: "Defaults to the summary. Aim for 140–160 characters.",
      },
      {
        key: "og_image_url",
        label: "Social sharing image",
        type: "image",
        hint: "1200×630 works best. Defaults to the cover.",
      },
    ];
    return { basics, story, tech, preview, seo };
  }, [cats.data]);
  const allFields = [
    ...fields.basics,
    ...fields.story,
    ...fields.tech,
    ...fields.preview,
    ...fields.seo,
  ];

  if (project.isLoading) return <SkeletonRows rows={10} />;
  if (project.error) return <ErrorNote error={(project.error as Error).message} />;
  const p = project.data;
  if (!p)
    return (
      <EmptyState
        title="Case study not found"
        action={
          <Link to="/admin/portfolio" className="ad-btn">
            Back to portfolio
          </Link>
        }
      />
    );

  // technical_details is stored as [{area, items:[{title, description}]}]; edited as text lines.
  const techForEdit = (v: unknown) =>
    Array.isArray(v)
      ? v.map((a: Values) => ({
          area: a["area"] ?? "",
          items_text: Array.isArray(a["items"])
            ? (a["items"] as Values[])
                .map(
                  (i) =>
                    `${String(i["title"] ?? "")}${i["description"] ? ` — ${String(i["description"])}` : ""}`,
                )
                .join("\n")
            : String(a["items_text"] ?? ""),
        }))
      : [];
  const techForSave = (v: unknown) =>
    Array.isArray(v)
      ? v
          .map((a: Values) => ({
            area: String(a["area"] ?? "").trim(),
            items: String(a["items_text"] ?? "")
              .split("\n")
              .map((l) => l.trim())
              .filter(Boolean)
              .map((l) => {
                const [t, ...d] = l.split(/\s+[—-]\s+/);
                return { title: (t ?? "").trim(), description: d.join(" — ").trim() };
              }),
          }))
          .filter((a) => a.area)
      : [];
  const shown: Values = { ...values, technical_details: techForEdit(values["technical_details"]) };
  const set = (k: string, v: unknown) => {
    setDirty(true);
    setValues((s) => ({ ...s, [k]: v }));
  };

  const save = async (status?: Project["status"]) => {
    const found = validate(allFields, shown);
    if (status === "published") {
      if (String(values["title"]).includes("[") || String(values["summary"]).includes("["))
        found["title"] = "Replace the placeholder text in brackets before publishing.";
      if (!values["cover_url"]) found["cover_url"] = "Add a cover image before publishing.";
    }
    setErrors(found);
    if (Object.keys(found).length) return void toast.error("Fix the highlighted fields first.");
    setSaving(true);
    const v = values;
    const patch: Update<"portfolio_projects"> = {
      title: String(v["title"] ?? "").trim(),
      slug: slugify(String(v["slug"] ?? "")),
      category_id: (v["category_id"] as string) || null,
      client_name: String(v["client_name"] ?? ""),
      client_id: (v["client_id"] as string) || null,
      crm_project_id: (v["crm_project_id"] as string) || null,
      year: String(v["year"] ?? ""),
      role: String(v["role"] ?? ""),
      summary: String(v["summary"] ?? ""),
      featured: Boolean(v["featured"]),
      overview: String(v["overview"] ?? ""),
      key_features: (v["key_features"] ?? []) as never,
      problems_solved: (v["problems_solved"] ?? []) as never,
      results: (v["results"] ?? []) as never,
      tech_groups: (v["tech_groups"] ?? []) as never,
      role_detail: String(v["role_detail"] ?? ""),
      team: String(v["team"] ?? ""),
      technical_details: techForSave(techForEdit(v["technical_details"])) as never,
      future_plans: String(v["future_plans"] ?? ""),
      cover_url: String(v["cover_url"] ?? ""),
      cover_alt: String(v["cover_alt"] ?? ""),
      live_url: String(v["live_url"] ?? ""),
      show_external_link: Boolean(v["show_external_link"]),
      preview_mode: String(v["preview_mode"] ?? "none"),
      preview_url: String(v["preview_url"] ?? ""),
      preview_image_url: String(v["preview_image_url"] ?? ""),
      preview_video_url: String(v["preview_video_url"] ?? ""),
      seo_title: String(v["seo_title"] ?? ""),
      seo_description: String(v["seo_description"] ?? ""),
      og_image_url: String(v["og_image_url"] ?? ""),
      ...(status ? { status } : {}),
      ...(String(v["preview_url"] ?? "") !== p.preview_url
        ? { preview_embeddable: null, preview_checked_at: null }
        : {}),
    };
    const { error } = await db().from("portfolio_projects").update(patch).eq("id", p.id);
    setSaving(false);
    if (error) return void toast.error(friendlyError(error));
    toast.success(
      status === "published"
        ? "Published"
        : status === "draft"
          ? "Moved to drafts"
          : status === "archived"
            ? "Archived"
            : "Saved",
    );
    setDirty(false);
    invalidateSiteData();
    void qc.invalidateQueries({ queryKey: ["portfolio_projects"] });
  };
  const remove = async () => {
    const { error } = await db().from("portfolio_projects").delete().eq("id", p.id);
    if (error) return void toast.error(friendlyError(error));
    toast.success("Case study deleted");
    invalidateSiteData();
    void qc.invalidateQueries({ queryKey: ["portfolio_projects"] });
    void navigate({ to: "/admin/portfolio" });
  };

  return (
    <>
      <PageHeader
        back={
          <Link to="/admin/portfolio" className="ad-back">
            <ArrowLeft /> Portfolio
          </Link>
        }
        title={String(values["title"] || "Untitled project")}
        description={
          <>
            <Badge tone={statusTone[p.status as keyof typeof statusTone]}>{p.status}</Badge>{" "}
            <span className="mono">/work/{p.slug}</span>
            {p.published_at ? ` · first published ${fmtDate(p.published_at)}` : ""}
          </>
        }
        actions={
          <a className="ad-btn" href={`/work/${p.slug}`} target="_blank" rel="noopener">
            <Eye /> Preview
          </a>
        }
      />
      <div className="ad-editor">
        <nav className="ad-editor-nav" aria-label="Editor sections">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`}>
              {s.label}
            </a>
          ))}
        </nav>
        <form
          className="ad-editor-body"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <section id="basics" className="ad-card">
            <h2>Basics</h2>
            <FieldGrid fields={fields.basics} values={shown} errors={errors} onChange={set} />
          </section>
          <section id="story" className="ad-card">
            <h2>Case study</h2>
            <p className="ad-muted">
              These follow the order of the public case-study page. Empty sections are hidden on the
              site.
            </p>
            <FieldGrid fields={fields.story} values={shown} errors={errors} onChange={set} />
          </section>
          <section id="tech" className="ad-card">
            <h2>Technologies & role</h2>
            <FieldGrid fields={fields.tech} values={shown} errors={errors} onChange={set} />
          </section>
          <section id="media" className="ad-card">
            <h2>Cover & gallery</h2>
            <FieldGrid
              fields={[
                {
                  key: "cover_url",
                  label: "Cover image",
                  type: "image",
                  hint: "Square or 16:10 screenshots work best (at least 1600 px wide).",
                },
                { key: "cover_alt", label: "Cover alt text", type: "text", span: "full" },
              ]}
              values={shown}
              errors={errors}
              onChange={set}
            />
            <GalleryEditor projectId={p.id} title={String(values["title"] ?? "")} />
          </section>
          <section id="preview" className="ad-card">
            <h2>Live preview</h2>
            <p className="ad-muted">
              Websites are framed only if they allow it. Sites that send X-Frame-Options or a
              restrictive Content-Security-Policy show the fallback screenshot or video instead.
            </p>
            <FieldGrid fields={fields.preview} values={shown} errors={errors} onChange={set} />
            {values["preview_mode"] === "embed" && (
              <EmbedCheck
                projectId={p.id}
                url={String(values["preview_url"] ?? "")}
                lastResult={p.preview_embeddable}
                checkedAt={p.preview_checked_at}
              />
            )}
          </section>
          <section id="seo" className="ad-card">
            <h2>SEO</h2>
            <FieldGrid fields={fields.seo} values={shown} errors={errors} onChange={set} />
          </section>
          <section className="ad-card ad-danger-zone">
            <h2>Remove</h2>
            <div className="ad-row">
              {p.status !== "archived" && (
                <button type="button" className="ad-btn" onClick={() => void save("archived")}>
                  Archive (hide without deleting)
                </button>
              )}
              <Confirm
                trigger={
                  <button type="button" className="ad-btn ad-btn-danger">
                    <Trash2 /> Delete case study
                  </button>
                }
                title="Delete this case study?"
                body="The case study and its gallery entries are removed permanently. Uploaded files stay in the media library."
                onConfirm={remove}
              />
            </div>
          </section>
          <div className="ad-savebar" data-dirty={dirty || undefined}>
            <span>{dirty ? "Unsaved changes" : "All changes saved"}</span>
            <button type="submit" className="ad-btn" disabled={saving}>
              {saving ? <Spinner /> : <Check />} Save
            </button>
            {p.status === "published" ? (
              <button
                type="button"
                className="ad-btn"
                disabled={saving}
                onClick={() => void save("draft")}
              >
                Unpublish
              </button>
            ) : (
              <button
                type="button"
                className="ad-btn ad-btn-primary"
                disabled={saving}
                onClick={() => void save("published")}
              >
                <Upload /> Save & publish
              </button>
            )}
          </div>
        </form>
      </div>
    </>
  );
}

function EmbedCheck({
  projectId,
  url,
  lastResult,
  checkedAt,
}: {
  projectId: string;
  url: string;
  lastResult: boolean | null;
  checkedAt: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ embeddable: boolean; reason: string } | null>(null);
  const qc = useQueryClient();
  const run = async () => {
    if (!/^https?:\/\//.test(url)) return void toast.error("Enter the preview address first.");
    setBusy(true);
    const r = await checkEmbeddable({ data: { url, projectId } }).catch((e: unknown) => ({
      ok: false as const,
      error: friendlyError(e),
    }));
    setBusy(false);
    if (!r.ok) return void toast.error(r.error);
    setResult({ embeddable: r.embeddable, reason: r.reason });
    void qc.invalidateQueries({ queryKey: ["portfolio_projects", projectId] });
  };
  const state =
    result ??
    (lastResult === null
      ? null
      : { embeddable: lastResult, reason: `Last checked ${fmtDate(checkedAt, true)}.` });
  return (
    <div className="ad-embed-check">
      <button type="button" className="ad-btn" onClick={() => void run()} disabled={busy}>
        {busy ? <Spinner /> : <Radar />} Check whether it can be embedded
      </button>
      {state && (
        <p className={state.embeddable ? "ad-ok-text" : "ad-warn-text"} role="status">
          {state.embeddable
            ? "Can be embedded. "
            : "Can’t be embedded — the fallback will be shown. "}
          {state.reason}
        </p>
      )}
      {!state && (
        <p className="ad-muted">
          Not checked yet. Visitors see the fallback until the frame loads.
        </p>
      )}
    </div>
  );
}

function GalleryEditor({ projectId, title }: { projectId: string; title: string }) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState(false);
  const key = ["portfolio_media", projectId];
  const { data, isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data: rows, error } = await db()
        .from("portfolio_media")
        .select("*")
        .eq("project_id", projectId)
        .order("position");
      if (error) throw error;
      return rows;
    },
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: key });
    invalidateSiteData();
  };
  const add = async (
    url: string,
    kind: "image" | "video",
    width: number | null,
    height: number | null,
    alt = "",
  ) => {
    const position = (data?.reduce((m, r) => Math.max(m, r.position), 0) ?? 0) + 1;
    const { error } = await db()
      .from("portfolio_media")
      .insert({
        project_id: projectId,
        url,
        kind,
        width,
        height,
        alt: alt || `${title} screen`,
        position,
      });
    if (error) toast.error(friendlyError(error));
  };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    for (const file of Array.from(files)) {
      try {
        const asset = await uploadMedia(file, "projects");
        await add(
          asset.public_url,
          file.type.startsWith("video/") ? "video" : "image",
          asset.width,
          asset.height,
          asset.alt,
        );
      } catch (error) {
        toast.error(friendlyError(error));
      }
    }
    setBusy(false);
    if (input.current) input.current.value = "";
    refresh();
  };
  const patch = async (id: string, change: Update<"portfolio_media">) => {
    const { error } = await db().from("portfolio_media").update(change).eq("id", id);
    if (error) return void toast.error(friendlyError(error));
    refresh();
  };
  const move = async (i: number, d: -1 | 1) => {
    const a = data?.[i];
    const b = data?.[i + d];
    if (!a || !b) return;
    await Promise.all([
      patch(a.id, { position: b.position === a.position ? a.position + d : b.position }),
      patch(b.id, { position: a.position }),
    ]);
  };
  return (
    <div className="ad-gallery">
      <div className="ad-row">
        <h3>Gallery</h3>
        <span className="ad-spacer" />
        <button
          type="button"
          className="ad-btn ad-btn-sm"
          onClick={() => input.current?.click()}
          disabled={busy}
        >
          {busy ? <Spinner /> : <Upload />} Upload
        </button>
        <button type="button" className="ad-btn ad-btn-sm" onClick={() => setPicker(true)}>
          From library
        </button>
      </div>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4,video/webm"
        onChange={(e) => void upload(e.target.files)}
      />
      {isLoading ? (
        <Spinner />
      ) : !data?.length ? (
        <p className="ad-muted">No gallery images yet.</p>
      ) : (
        <ol className="ad-gallery-list">
          {data.map((m, i) => (
            <li key={m.id}>
              {m.kind === "video" ? (
                <video src={m.url} muted preload="metadata" />
              ) : (
                <img src={m.url} alt="" />
              )}
              <div className="ad-gallery-fields">
                <label>
                  Alt text
                  <input
                    defaultValue={m.alt}
                    onBlur={(e) =>
                      e.target.value !== m.alt && void patch(m.id, { alt: e.target.value })
                    }
                  />
                </label>
                <label>
                  Caption
                  <input
                    defaultValue={m.caption}
                    onBlur={(e) =>
                      e.target.value !== m.caption && void patch(m.id, { caption: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="ad-row-actions">
                <button
                  type="button"
                  className="ad-icon"
                  aria-label="Move up"
                  disabled={i === 0}
                  onClick={() => void move(i, -1)}
                >
                  <ArrowUp />
                </button>
                <button
                  type="button"
                  className="ad-icon"
                  aria-label="Move down"
                  disabled={i === data.length - 1}
                  onClick={() => void move(i, 1)}
                >
                  <ArrowDown />
                </button>
                <a
                  className="ad-icon"
                  href={m.url}
                  target="_blank"
                  rel="noopener"
                  aria-label="Open file"
                >
                  <ExternalLink />
                </a>
                <Confirm
                  trigger={
                    <button
                      type="button"
                      className="ad-icon ad-icon-danger"
                      aria-label="Remove from gallery"
                    >
                      <Trash2 />
                    </button>
                  }
                  title="Remove this item from the gallery?"
                  body="The file stays in the media library."
                  confirmLabel="Remove"
                  onConfirm={async () => {
                    const { error } = await db().from("portfolio_media").delete().eq("id", m.id);
                    if (error) toast.error(friendlyError(error));
                    refresh();
                  }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
      <MediaPicker
        open={picker}
        onOpenChange={setPicker}
        accept="any"
        folder="projects"
        onPick={(a) =>
          void add(
            a.public_url,
            a.mime_type.startsWith("video/") ? "video" : "image",
            a.width,
            a.height,
            a.alt,
          ).then(refresh)
        }
      />
    </div>
  );
}
