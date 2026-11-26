import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, ExternalLink, RotateCcw } from "lucide-react";
import { contentDefaults } from "@/data/defaults";
import { invalidateSiteData } from "@/lib/content/site-data";
import { mergeDoc } from "@/lib/content/fallback";
import type { ContentKey } from "@/lib/content/types";
import { db, friendlyError } from "./session";
import { FieldGrid, validate, type FieldDef, type Values } from "./fields";
import { Confirm, ErrorNote, PageHeader, SkeletonRows, Spinner, fmtDate } from "./ui";

/** Fields stored as string[] of paragraphs, edited as a list of text areas. */
const paragraphLists = new Set(["story", "working"]);

const docs: {
  key: ContentKey;
  label: string;
  page: string;
  description: string;
  fields: FieldDef[];
}[] = [
  {
    key: "site",
    label: "Studio & contact",
    page: "/",
    description:
      "Identity, contact details and social links used across the site, footer and structured data.",
    fields: [
      { key: "name", label: "Studio name", type: "text", required: true },
      { key: "domain", label: "Domain", type: "text" },
      { key: "founder", label: "Founder", type: "text", required: true },
      { key: "founderRole", label: "Founder role", type: "text" },
      {
        key: "email",
        label: "Public email",
        type: "email",
        hint: "Leave empty to hide email links (the contact form still works).",
      },
      { key: "location", label: "Location", type: "text" },
      { key: "availability", label: "Availability line", type: "text" },
      { key: "availabilityOpen", label: "Show as available (green dot)", type: "boolean" },
      { key: "bookingUrl", label: "Booking link (optional)", type: "url" },
      {
        key: "description",
        label: "Short description",
        type: "textarea",
        required: true,
        max: 300,
      },
      {
        key: "socials",
        label: "Social links",
        type: "repeater",
        itemLabel: "Link",
        subfields: [
          { key: "label", label: "Label", required: true },
          { key: "href", label: "URL", required: true },
        ],
      },
    ],
  },
  {
    key: "navigation",
    label: "Navigation",
    page: "/",
    description: "Main menu links, in order. Use site paths such as /work.",
    fields: [
      {
        key: "items",
        label: "Menu items",
        type: "repeater",
        itemLabel: "Item",
        subfields: [
          { key: "label", label: "Label", required: true },
          { key: "href", label: "Path (starts with /)", required: true },
        ],
      },
    ],
  },
  {
    key: "home",
    label: "Homepage",
    page: "/",
    description: "Hero, section headings and supporting copy on the homepage.",
    fields: [
      {
        key: "heroLines",
        label: "Hero headline lines",
        type: "tags",
        hint: "Each entry is one line of the headline.",
      },
      { key: "heroIntro", label: "Hero description", type: "textarea", required: true },
      { key: "heroAudience", label: "Who you work with", type: "text", span: "full" },
      { key: "primaryCta", label: "Primary button", type: "text", required: true },
      { key: "secondaryCta", label: "Secondary button", type: "text", required: true },
      {
        key: "stats",
        label: "Statistics (optional)",
        type: "repeater",
        itemLabel: "Statistic",
        hint: "Only add real, verifiable figures. The strip is hidden when empty.",
        subfields: [
          { key: "value", label: "Value", required: true },
          { key: "label", label: "Label", required: true },
        ],
      },
      { key: "capabilitiesTitle", label: "Services heading", type: "text", span: "full" },
      { key: "capabilitiesIntro", label: "Services intro", type: "textarea" },
      { key: "workTitle", label: "Work heading", type: "text" },
      { key: "workIntro", label: "Work intro", type: "text" },
      { key: "approachTitle", label: "Approach heading", type: "text", span: "full" },
      {
        key: "approachPoints",
        label: "Approach points",
        type: "repeater",
        itemLabel: "Point",
        subfields: [
          { key: "title", label: "Title", required: true },
          { key: "body", label: "Text", type: "textarea", required: true },
        ],
      },
      { key: "stackTitle", label: "Technology heading", type: "text", span: "full" },
      {
        key: "stack",
        label: "Technology layers",
        type: "repeater",
        itemLabel: "Layer",
        subfields: [
          { key: "layer", label: "Layer", required: true },
          { key: "items", label: "Technologies", type: "tags" },
        ],
      },
      { key: "reviewsTitle", label: "Testimonials heading", type: "text", span: "full" },
      { key: "studioTitle", label: "Studio heading", type: "text" },
      { key: "studioBody", label: "Studio introduction", type: "textarea" },
      {
        key: "challengeTeaserTitle",
        label: "Challenge teaser heading",
        type: "text",
        span: "full",
      },
      { key: "challengeTeaserBody", label: "Challenge teaser text", type: "textarea" },
    ],
  },
  {
    key: "about",
    label: "About page",
    page: "/about",
    description:
      "Founder introduction, figures, offers, career, client words, stack and how a project runs.",
    fields: [
      { key: "headline", label: "Headline", type: "text", required: true },
      { key: "tagline", label: "Line under your name", type: "text", span: "full" },
      { key: "intro", label: "Introduction", type: "textarea", required: true },
      {
        key: "stats",
        label: "Figures",
        type: "repeater",
        itemLabel: "Figure",
        hint: "Only figures you can point to, such as your Upwork profile. Numbers count up on the page.",
        subfields: [
          { key: "value", label: "Value", required: true },
          { key: "label", label: "Label", required: true },
        ],
      },
      { key: "statsNote", label: "Source note under the figures", type: "text", span: "full" },
      {
        key: "offers",
        label: "What clients bring me",
        type: "repeater",
        itemLabel: "Offer",
        subfields: [
          { key: "title", label: "Title", required: true },
          { key: "body", label: "Text", type: "textarea", required: true },
        ],
      },
      {
        key: "timeline",
        label: "Career timeline",
        type: "repeater",
        itemLabel: "Entry",
        hint: "Most recent first.",
        subfields: [
          { key: "period", label: "Period", required: true },
          { key: "title", label: "Role", required: true },
          { key: "org", label: "Company or school", required: true },
          { key: "body", label: "What you did", type: "textarea" },
        ],
      },
      {
        key: "quotes",
        label: "Client words",
        type: "repeater",
        itemLabel: "Quote",
        hint: "Copy feedback word for word and say where it came from.",
        subfields: [
          { key: "quote", label: "Quote", type: "textarea", required: true },
          { key: "source", label: "Source", required: true },
        ],
      },
      { key: "aiNote", label: "How I use AI", type: "textarea" },
      {
        key: "stack",
        label: "Stack",
        type: "repeater",
        itemLabel: "Group",
        subfields: [
          { key: "group", label: "Group", required: true },
          { key: "items", label: "Tools, separated by commas", required: true },
        ],
      },
      {
        key: "portraitUrl",
        label: "Founder photo",
        type: "image",
        hint: "Portrait orientation (4:5) works best.",
      },
      { key: "portraitAlt", label: "Photo alt text", type: "text", span: "full" },
      {
        key: "story",
        label: "Story paragraphs",
        type: "repeater",
        itemLabel: "Paragraph",
        subfields: [{ key: "text", label: "Paragraph", type: "textarea", required: true }],
      },
      {
        key: "principles",
        label: "How a project runs",
        type: "repeater",
        itemLabel: "Principle",
        subfields: [
          { key: "title", label: "Title", required: true },
          { key: "body", label: "Text", type: "textarea", required: true },
        ],
      },
      { key: "toolkit", label: "Toolkit", type: "tags" },
      { key: "workingTitle", label: "Working-together heading", type: "text", span: "full" },
      {
        key: "working",
        label: "Working-together points",
        type: "repeater",
        itemLabel: "Point",
        subfields: [{ key: "text", label: "Point", type: "textarea", required: true }],
      },
    ],
  },
  {
    key: "challenge",
    label: "24-hour challenge",
    page: "/24-hour-challenge",
    description: "All copy on the challenge page. FAQs are managed under FAQs.",
    fields: [
      { key: "headline", label: "Headline", type: "text", required: true, span: "full" },
      { key: "intro", label: "Introduction", type: "textarea", required: true },
      { key: "cta", label: "Button label", type: "text", required: true },
      { key: "terms", label: "Timing conditions", type: "textarea", required: true },
      {
        key: "steps",
        label: "How it works",
        type: "repeater",
        itemLabel: "Step",
        subfields: [
          { key: "title", label: "Title", required: true },
          { key: "body", label: "Text", type: "textarea", required: true },
        ],
      },
      { key: "included", label: "Included", type: "tags" },
      { key: "excluded", label: "Not included", type: "tags" },
      { key: "whyTitle", label: "Why heading", type: "text", span: "full" },
      {
        key: "why",
        label: "Why points",
        type: "repeater",
        itemLabel: "Point",
        subfields: [
          { key: "title", label: "Title", required: true },
          { key: "body", label: "Text", type: "textarea", required: true },
        ],
      },
      { key: "comparisonBeforeLabel", label: "Comparison: before label", type: "text" },
      { key: "comparisonAfterLabel", label: "Comparison: after label", type: "text" },
      { key: "comparisonNote", label: "Comparison caption", type: "text", span: "full" },
      { key: "industries", label: "Industry options", type: "tags" },
      { key: "finalTitle", label: "Closing heading", type: "text" },
      { key: "finalBody", label: "Closing text", type: "text" },
    ],
  },
  {
    key: "footer",
    label: "Footer",
    page: "/",
    description: "Closing call to action shown at the bottom of every page.",
    fields: [
      { key: "headline", label: "Headline", type: "text", required: true },
      { key: "body", label: "Text", type: "textarea", required: true },
    ],
  },
];

const toForm = (key: ContentKey, doc: unknown): Values => {
  if (key === "navigation") return { items: doc };
  const v = { ...(doc as Values) };
  for (const k of paragraphLists)
    if (Array.isArray(v[k])) v[k] = (v[k] as string[]).map((text) => ({ text }));
  return v;
};
const fromForm = (key: ContentKey, values: Values): unknown => {
  if (key === "navigation")
    return (values["items"] as Values[]).map((i) => ({
      label: String(i["label"] ?? "").trim(),
      href: String(i["href"] ?? "").trim(),
    }));
  const v = { ...values };
  for (const k of paragraphLists)
    if (Array.isArray(v[k]))
      v[k] = (v[k] as Values[]).map((i) => String(i["text"] ?? "").trim()).filter(Boolean);
  return v;
};

export function ContentPage({ section }: { section?: string | undefined }) {
  const [active, setActive] = useState<ContentKey>(
    (docs.find((d) => d.key === section)?.key ?? "site") as ContentKey,
  );
  const doc = docs.find((d) => d.key === active)!;
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["site_content"],
    queryFn: async () => {
      const { data: rows, error: e } = await db().from("site_content").select("*");
      if (e) throw new Error(friendlyError(e));
      return rows;
    },
  });
  const stored = data?.find((r) => r.key === active);
  const merged = useMemo(() => {
    const fallback = contentDefaults[active];
    if (active === "navigation") return Array.isArray(stored?.value) ? stored.value : fallback;
    return mergeDoc(fallback as object, stored?.value);
  }, [active, stored?.updated_at, data]);
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setValues(toForm(active, merged));
    setErrors({});
  }, [merged, active]);

  const save = async (
    value: unknown,
    message = "Saved — the live site updates within a minute",
  ) => {
    if (active === "navigation") {
      const bad = (value as { href: string }[]).find((i) => !i.href.startsWith("/"));
      if (bad) return void toast.error(`“${bad.href}” must start with /`);
    }
    setSaving(true);
    const { data: u } = await db().auth.getUser();
    const { error: e } = await db()
      .from("site_content")
      .upsert(
        { key: active, value: value as never, updated_by: u.user?.id ?? null },
        { onConflict: "key" },
      );
    setSaving(false);
    if (e) return void toast.error(friendlyError(e));
    toast.success(message);
    invalidateSiteData();
    void qc.invalidateQueries({ queryKey: ["site_content"] });
  };
  const submit = () => {
    const found = validate(doc.fields, values);
    setErrors(found);
    if (Object.keys(found).length) return void toast.error("Fix the highlighted fields first.");
    void save(fromForm(active, values));
  };
  return (
    <>
      <PageHeader
        title="Website content"
        description="Edit the copy on every public page without touching code."
      />
      <div className="ad-segmented ad-tabs" role="tablist" aria-label="Content sections">
        {docs.map((d) => (
          <button
            key={d.key}
            type="button"
            role="tab"
            aria-selected={active === d.key}
            onClick={() => setActive(d.key)}
          >
            {d.label}
          </button>
        ))}
      </div>
      {isLoading ? (
        <SkeletonRows rows={8} />
      ) : error ? (
        <ErrorNote error={(error as Error).message} />
      ) : (
        <form
          className="ad-card"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="ad-card-head">
            <div>
              <h2>{doc.label}</h2>
              <p className="ad-muted">{doc.description}</p>
            </div>
            <a href={doc.page} target="_blank" rel="noopener" className="ad-btn ad-btn-sm">
              <ExternalLink /> View page
            </a>
          </div>
          <FieldGrid
            fields={doc.fields}
            values={values}
            errors={errors}
            onChange={(k, v) => setValues((s) => ({ ...s, [k]: v }))}
          />
          <div className="ad-form-foot">
            <span className="ad-muted">
              {stored
                ? `Last saved ${fmtDate(stored.updated_at, true)}`
                : "Showing the built-in defaults (not saved yet)."}
            </span>
            <span className="ad-spacer" />
            {stored && (
              <Confirm
                trigger={
                  <button type="button" className="ad-btn">
                    <RotateCcw /> Restore defaults
                  </button>
                }
                title="Restore the default content?"
                body="Your saved text for this section is replaced by the original defaults."
                confirmLabel="Restore"
                tone="primary"
                onConfirm={() => save(contentDefaults[active], "Defaults restored")}
              />
            )}
            <button type="submit" className="ad-btn ad-btn-primary" disabled={saving}>
              {saving ? <Spinner /> : <Check />} Save {doc.label.toLowerCase()}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
