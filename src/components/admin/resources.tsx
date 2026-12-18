import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowRightLeft, ExternalLink } from "lucide-react";
import type { ResourceConfig } from "./resource";
import type { Values } from "./fields";
import { Badge, fmtDate, fmtMoney } from "./ui";
import { db, friendlyError } from "./session";

const opts = (list: readonly string[]) => list.map((v) => ({ value: v, label: v }));
export const leadStages = ["New", "Contacted", "Proposal Sent", "Won", "Lost"] as const;
export const leadSources = [
  "Website",
  "24-hour challenge",
  "Upwork",
  "LinkedIn",
  "Referral",
  "Other",
] as const;
/** Readable referrers recorded on website enquiries (Patch 14, see attribution_label in SQL). */
export const leadReferrers = [
  "ChatGPT",
  "Perplexity",
  "Claude",
  "Gemini",
  "Copilot",
  "Google",
  "Bing",
  "DuckDuckGo",
  "LinkedIn",
  "Upwork",
  "Clutch",
  "Contra",
  "GitHub",
  "Facebook/Instagram",
  "X",
] as const;
const stageTone = (s: string) =>
  (s === "Won" ? "lime" : s === "Lost" ? "muted" : s === "New" ? "info" : "neutral") as
    "lime" | "muted" | "info" | "neutral";
const bool = (v: unknown, on = "Yes", off = "No") => (
  <Badge tone={v ? "lime" : "muted"}>{v ? on : off}</Badge>
);

export const leadsConfig: ResourceConfig = {
  table: "leads",
  title: "Leads",
  singular: "Lead",
  description: "Inquiries and prospects. Website inquiries arrive here automatically.",
  searchFields: ["name", "email", "company", "notes"],
  filters: [
    { key: "stage", label: "Stages", options: opts(leadStages) },
    { key: "source", label: "Sources", options: opts(leadSources) },
    { key: "referrer", label: "Came from", options: opts(leadReferrers) },
  ],
  exportable: true,
  defaults: {
    stage: "New",
    source: "Website",
    probability: 0,
    value: 0,
    tags: [],
    activities: [],
    attachments: [],
  },
  columns: [
    {
      key: "name",
      label: "Name",
      sortable: true,
      render: (r) => (
        <>
          <strong>{String(r["name"])}</strong>
          <small>{String(r["company"] || r["email"])}</small>
        </>
      ),
    },
    {
      key: "stage",
      label: "Stage",
      sortable: true,
      render: (r) => <Badge tone={stageTone(String(r["stage"]))}>{String(r["stage"])}</Badge>,
    },
    { key: "source", label: "Source", sortable: true },
    {
      key: "referrer",
      label: "Came from",
      sortable: true,
      render: (r) => String(r["referrer"] ?? "") || "—",
    },
    { key: "service", label: "Service" },
    { key: "budget", label: "Budget" },
    {
      key: "follow_up",
      label: "Follow-up",
      sortable: true,
      render: (r) => {
        const due = r["follow_up"] ? new Date(String(r["follow_up"])) : null;
        const late = due && due < new Date(new Date().toDateString());
        return due ? (
          <span className={late ? "ad-warn-text" : ""}>{fmtDate(String(r["follow_up"]))}</span>
        ) : (
          "—"
        );
      },
    },
    {
      key: "created_at",
      label: "Received",
      sortable: true,
      render: (r) => fmtDate(String(r["created_at"])),
    },
  ],
  bulk: [
    {
      key: "stage",
      label: "Move to stage",
      options: leadStages.map((s) => ({ value: s, label: s })),
    },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true, max: 120 },
    { key: "email", label: "Email", type: "email", required: true },
    { key: "company", label: "Company", type: "text" },
    { key: "phone", label: "Phone", type: "text" },
    { key: "stage", label: "Stage", type: "select", options: leadStages, required: true },
    { key: "source", label: "Source", type: "select", options: leadSources, required: true },
    {
      key: "referrer",
      label: "Came from",
      type: "text",
      hint: "Site or AI assistant the visitor arrived from, recorded automatically for website enquiries.",
    },
    { key: "service", label: "Service", type: "text" },
    { key: "budget", label: "Budget", type: "text", hint: "As the client described it." },
    { key: "timeline", label: "Timeline", type: "text" },
    { key: "value", label: "Estimated value (USD)", type: "money", min: 0 },
    { key: "probability", label: "Probability (%)", type: "number", min: 0, max: 100 },
    { key: "follow_up", label: "Follow-up date", type: "date" },
    { key: "assigned_to", label: "Assigned to", type: "profile" },
    { key: "tags", label: "Tags", type: "tags" },
    { key: "notes", label: "Requirements & notes", type: "textarea", span: "full" },
  ],
  rowActions: (row, refresh) =>
    row["stage"] !== "Won" ? (
      <button
        type="button"
        className="ad-icon"
        aria-label="Convert to client"
        title="Convert to client"
        onClick={async () => {
          const supabase = db();
          const { data: client, error } = await supabase
            .from("clients")
            .insert({
              name: String(row["name"]),
              email: String(row["email"]),
              company: String(row["company"] ?? ""),
              source: String(row["source"] ?? ""),
              phone: String(row["phone"] ?? ""),
              lead_id: String(row["id"]),
              status: "Active",
            })
            .select()
            .single();
          if (error || !client) return void toast.error(friendlyError(error));
          const { error: e2 } = await supabase
            .from("leads")
            .update({ stage: "Won" })
            .eq("id", String(row["id"]));
          if (e2) return void toast.error(friendlyError(e2));
          toast.success(`${String(row["name"])} is now a client`);
          refresh();
        }}
      >
        <ArrowRightLeft />
      </button>
    ) : null,
};

export const clientsConfig: ResourceConfig = {
  table: "clients",
  title: "Clients",
  singular: "Client",
  description: "Client profiles, linked to their projects and invoices.",
  searchFields: ["name", "email", "company", "country"],
  filters: [
    { key: "status", label: "Statuses", options: opts(["Active", "Prospect", "Inactive"]) },
  ],
  exportable: true,
  defaults: { status: "Active", tags: [] },
  columns: [
    {
      key: "name",
      label: "Name",
      sortable: true,
      render: (r) => (
        <>
          <strong>{String(r["name"])}</strong>
          <small>{String(r["email"])}</small>
        </>
      ),
    },
    { key: "company", label: "Company", sortable: true },
    {
      key: "status",
      label: "Status",
      render: (r) => (
        <Badge tone={r["status"] === "Active" ? "lime" : "muted"}>{String(r["status"])}</Badge>
      ),
    },
    { key: "country", label: "Country" },
    { key: "source", label: "Source" },
    {
      key: "created_at",
      label: "Added",
      sortable: true,
      render: (r) => fmtDate(String(r["created_at"])),
    },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true },
    { key: "email", label: "Email", type: "email", required: true },
    { key: "company", label: "Company", type: "text" },
    { key: "phone", label: "Phone", type: "text" },
    { key: "country", label: "Country", type: "text" },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: ["Active", "Prospect", "Inactive"],
      required: true,
    },
    { key: "source", label: "Source", type: "text" },
    {
      key: "lead_id",
      label: "Original lead",
      type: "relation",
      relation: { table: "leads", label: "name" },
    },
    { key: "tags", label: "Tags", type: "tags" },
    { key: "notes", label: "Notes", type: "textarea" },
  ],
};

export const crmProjectsConfig: ResourceConfig = {
  table: "projects",
  title: "Client projects",
  singular: "Project",
  description: "Internal delivery tracking. Public case studies live under Portfolio.",
  searchFields: ["title", "description", "notes"],
  filters: [
    { key: "status", label: "Statuses", options: opts(["Planning", "Active", "Completed"]) },
  ],
  exportable: true,
  defaults: { status: "Planning" },
  columns: [
    {
      key: "title",
      label: "Project",
      sortable: true,
      render: (r) => <strong>{String(r["title"])}</strong>,
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (r) => (
        <Badge
          tone={
            r["status"] === "Active" ? "lime" : r["status"] === "Completed" ? "info" : "neutral"
          }
        >
          {String(r["status"])}
        </Badge>
      ),
    },
    {
      key: "budget",
      label: "Budget",
      sortable: true,
      render: (r) => fmtMoney(r["budget"] as number | null),
    },
    {
      key: "start_date",
      label: "Start",
      sortable: true,
      render: (r) => fmtDate(r["start_date"] as string | null),
    },
    {
      key: "due_date",
      label: "Due",
      sortable: true,
      render: (r) => fmtDate(r["due_date"] as string | null),
    },
  ],
  fields: [
    { key: "title", label: "Project title", type: "text", required: true },
    {
      key: "client_id",
      label: "Client",
      type: "relation",
      relation: { table: "clients", label: "name" },
      required: true,
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: ["Planning", "Active", "Completed"],
      required: true,
    },
    { key: "budget", label: "Budget (USD)", type: "money", min: 0 },
    { key: "start_date", label: "Start date", type: "date" },
    { key: "due_date", label: "Due date", type: "date" },
    { key: "description", label: "Scope", type: "textarea" },
    { key: "notes", label: "Internal notes", type: "textarea" },
  ],
};

export const tasksConfig: ResourceConfig = {
  table: "tasks",
  title: "Tasks",
  singular: "Task",
  searchFields: ["title", "description"],
  filters: [
    { key: "status", label: "Statuses", options: opts(["To do", "In progress", "Done"]) },
    { key: "priority", label: "Priorities", options: opts(["Low", "Medium", "High"]) },
  ],
  defaultSort: { key: "due", ascending: true },
  defaults: { status: "To do", priority: "Medium", related: "General" },
  columns: [
    {
      key: "title",
      label: "Task",
      sortable: true,
      render: (r) => <strong>{String(r["title"])}</strong>,
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (r) => (
        <Badge
          tone={
            r["status"] === "Done" ? "lime" : r["status"] === "In progress" ? "info" : "neutral"
          }
        >
          {String(r["status"])}
        </Badge>
      ),
    },
    {
      key: "priority",
      label: "Priority",
      sortable: true,
      render: (r) => (
        <Badge tone={r["priority"] === "High" ? "warn" : "muted"}>{String(r["priority"])}</Badge>
      ),
    },
    {
      key: "due",
      label: "Due",
      sortable: true,
      render: (r) => {
        const late =
          r["due"] &&
          r["status"] !== "Done" &&
          new Date(String(r["due"])) < new Date(new Date().toDateString());
        return (
          <span className={late ? "ad-warn-text" : ""}>{fmtDate(r["due"] as string | null)}</span>
        );
      },
    },
    { key: "related", label: "Related to" },
  ],
  bulk: [
    {
      key: "status",
      label: "Set status",
      options: ["To do", "In progress", "Done"].map((s) => ({ value: s, label: s })),
    },
  ],
  toRow: (v) => ({ ...v, completed_at: v["status"] === "Done" ? new Date().toISOString() : null }),
  fields: [
    { key: "title", label: "Title", type: "text", required: true, max: 200 },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: ["To do", "In progress", "Done"],
      required: true,
    },
    {
      key: "priority",
      label: "Priority",
      type: "select",
      options: ["Low", "Medium", "High"],
      required: true,
    },
    { key: "due", label: "Deadline", type: "date" },
    { key: "assigned_to", label: "Assigned to", type: "profile" },
    {
      key: "related",
      label: "Related to",
      type: "select",
      options: ["General", "Lead", "Client", "Project", "Invoice", "Challenge"],
      required: true,
    },
    {
      key: "lead_id",
      label: "Lead",
      type: "relation",
      relation: { table: "leads", label: "name" },
      when: { key: "related", equals: ["Lead"] },
    },
    {
      key: "client_id",
      label: "Client",
      type: "relation",
      relation: { table: "clients", label: "name" },
      when: { key: "related", equals: ["Client", "Invoice"] },
    },
    {
      key: "project_id",
      label: "Project",
      type: "relation",
      relation: { table: "projects", label: "title" },
      when: { key: "related", equals: ["Project", "Invoice"] },
    },
    {
      key: "challenge_submission_id",
      label: "Challenge",
      type: "relation",
      relation: { table: "challenge_submissions", label: "company" },
      when: { key: "related", equals: ["Challenge"] },
    },
    { key: "description", label: "Description", type: "textarea" },
  ],
};

export const servicesConfig: ResourceConfig = {
  table: "services",
  title: "Services",
  singular: "Service",
  description: "Shown on the homepage and the services page, in this order.",
  orderable: "position",
  publicContent: true,
  defaults: {
    published: true,
    visual: "application",
    capabilities: [],
    technologies: [],
    deliverables: [],
  },
  columns: [
    {
      key: "title",
      label: "Service",
      render: (r) => (
        <>
          <strong>{String(r["title"])}</strong>
          <small>{String(r["kicker"])}</small>
        </>
      ),
    },
    { key: "summary", label: "Value proposition" },
    {
      key: "published",
      label: "Visible",
      render: (r) => bool(r["published"], "Visible", "Hidden"),
    },
  ],
  rowActions: (r) => (
    <Link
      to="/services"
      hash={String(r["slug"])}
      target="_blank"
      className="ad-icon"
      aria-label="View on site"
    >
      <ExternalLink />
    </Link>
  ),
  fields: [
    { key: "title", label: "Title", type: "text", required: true, max: 80 },
    {
      key: "slug",
      label: "URL anchor",
      type: "slug",
      required: true,
      slugFrom: "title",
      hint: "Used for /services#anchor links.",
    },
    {
      key: "kicker",
      label: "Kicker",
      type: "text",
      hint: "Short category line, e.g. “Product engineering”.",
    },
    {
      key: "visual",
      label: "Illustration",
      type: "select",
      options: [
        { value: "application", label: "Application" },
        { value: "analytics", label: "Analytics dashboard" },
        { value: "commerce", label: "Storefront" },
        { value: "infrastructure", label: "API / infrastructure" },
      ],
      required: true,
    },
    { key: "summary", label: "Value proposition", type: "textarea", required: true, max: 240 },
    { key: "description", label: "Detailed description", type: "textarea" },
    { key: "capabilities", label: "Capabilities", type: "tags" },
    { key: "deliverables", label: "Deliverables", type: "tags" },
    { key: "technologies", label: "Technologies", type: "tags" },
    { key: "published", label: "Visible on the site", type: "boolean" },
    { key: "seo_title", label: "SEO title (optional)", type: "text", max: 120 },
    { key: "seo_description", label: "SEO description (optional)", type: "textarea", max: 320 },
  ],
};

export const processConfig: ResourceConfig = {
  table: "process_stages",
  title: "Process stages",
  singular: "Stage",
  description: "The stages on the homepage and the process page, in this order.",
  orderable: "position",
  publicContent: true,
  defaults: { published: true, outputs: [], visual_labels: [] },
  columns: [
    { key: "title", label: "Stage", render: (r) => <strong>{String(r["title"])}</strong> },
    { key: "summary", label: "Summary" },
    {
      key: "published",
      label: "Visible",
      render: (r) => bool(r["published"], "Visible", "Hidden"),
    },
  ],
  fields: [
    { key: "title", label: "Title", type: "text", required: true, max: 60 },
    { key: "summary", label: "One-line summary", type: "text", required: true, span: "full" },
    { key: "detail", label: "Explanation", type: "textarea", required: true },
    { key: "visual_labels", label: "Milestones", type: "tags" },
    { key: "outputs", label: "Deliverables", type: "tags" },
    { key: "published", label: "Visible on the site", type: "boolean" },
  ],
};

export const faqsConfig: ResourceConfig = {
  table: "faqs",
  title: "FAQs",
  singular: "FAQ",
  description: "Questions on the 24-hour challenge page (and elsewhere by scope).",
  orderable: "position",
  publicContent: true,
  filters: [
    {
      key: "scope",
      label: "Pages",
      options: [
        { value: "challenge", label: "24-hour challenge" },
        { value: "general", label: "General" },
        { value: "services", label: "Services" },
      ],
    },
  ],
  defaults: { scope: "challenge", published: true },
  columns: [
    { key: "question", label: "Question", render: (r) => <strong>{String(r["question"])}</strong> },
    { key: "scope", label: "Page" },
    {
      key: "published",
      label: "Visible",
      render: (r) => bool(r["published"], "Visible", "Hidden"),
    },
  ],
  fields: [
    { key: "question", label: "Question", type: "text", required: true, max: 240, span: "full" },
    { key: "answer", label: "Answer", type: "textarea", required: true, max: 3000 },
    {
      key: "scope",
      label: "Page",
      type: "select",
      options: [
        { value: "challenge", label: "24-hour challenge" },
        { value: "general", label: "General" },
        { value: "services", label: "Services" },
      ],
      required: true,
    },
    { key: "published", label: "Visible on the site", type: "boolean" },
  ],
};

export const guidesConfig: ResourceConfig = {
  table: "guides",
  title: "Guides",
  singular: "Guide",
  description:
    "Answer-first articles at /guides/slug: cost guides, comparisons, service explainers. Body uses Markdown (## headings, lists, | tables |, [links](https://…)).",
  orderable: "position",
  publicContent: true,
  searchFields: ["title", "slug", "summary"],
  filters: [
    {
      key: "status",
      label: "Status",
      options: [
        { value: "draft", label: "Draft" },
        { value: "published", label: "Published" },
      ],
    },
  ],
  defaults: { status: "draft", faqs: [], sources: [] },
  columns: [
    {
      key: "title",
      label: "Guide",
      render: (r) => (
        <span>
          <strong>{String(r["title"])}</strong>
          <br />
          <a
            href={`/guides/${String(r["slug"])}`}
            target="_blank"
            rel="noreferrer"
            className="ad-muted"
          >
            /guides/{String(r["slug"])} <ExternalLink size={12} aria-hidden="true" />
          </a>
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (r) =>
        r["status"] === "published" ? (
          <Badge tone="lime">Published</Badge>
        ) : (
          <Badge tone="muted">Draft</Badge>
        ),
    },
    {
      key: "last_checked",
      label: "Last checked",
      sortable: true,
      render: (r) => (r["last_checked"] ? fmtDate(String(r["last_checked"])) : "—"),
    },
  ],
  fields: [
    { key: "title", label: "Title (H1)", type: "text", required: true, max: 160, span: "full" },
    {
      key: "slug",
      label: "URL slug",
      type: "slug",
      required: true,
      slugFrom: "title",
      hint: "The page lives at /guides/slug. Lowercase letters, numbers and dashes.",
    },
    {
      key: "status",
      label: "Status",
      type: "select",
      options: [
        { value: "draft", label: "Draft (admins only)" },
        { value: "published", label: "Published" },
      ],
      required: true,
    },
    {
      key: "seo_title",
      label: "SEO title",
      type: "text",
      max: 160,
      hint: "Defaults to the title.",
    },
    {
      key: "last_checked",
      label: "Facts last checked",
      type: "date",
      hint: "Shown on the page and used as dateModified. Update it whenever you re-check prices or facts.",
    },
    {
      key: "meta_description",
      label: "Meta description",
      type: "textarea",
      max: 320,
      hint: "Defaults to the short answer.",
    },
    {
      key: "summary",
      label: "Short answer",
      type: "textarea",
      max: 1200,
      hint: "2–4 sentences that answer the question on their own. Shown first on the page.",
    },
    {
      key: "body",
      label: "Body (Markdown)",
      type: "textarea",
      max: 60000,
      span: "full",
      hint: "## Section, ### Sub-section, - list, 1. list, > quote, | table |, **bold**, [link](https://…). Don't add a # title: the page shows it.",
    },
    {
      key: "faqs",
      label: "FAQs",
      type: "repeater",
      itemLabel: "Question",
      subfields: [
        { key: "question", label: "Question", required: true },
        { key: "answer", label: "Answer", type: "textarea", required: true },
      ],
    },
    {
      key: "sources",
      label: "Sources",
      type: "repeater",
      itemLabel: "Source",
      subfields: [
        {
          key: "label",
          label: "Name, e.g. “Clutch, Web Design Pricing Guide 2026”",
          required: true,
        },
        { key: "url", label: "URL (https://…)" },
        { key: "note", label: "Note, e.g. “read December 2026”" },
      ],
    },
  ],
};

export const reviewsConfig: ResourceConfig = {
  table: "reviews",
  title: "Testimonials",
  singular: "Testimonial",
  description:
    "Genuine client feedback. Only approved and published testimonials appear on the site.",
  orderable: "position",
  publicContent: true,
  searchFields: ["name", "company", "quote"],
  filters: [
    {
      key: "approved",
      label: "Approval",
      options: [
        { value: "true", label: "Approved" },
        { value: "false", label: "Awaiting approval" },
      ],
    },
    {
      key: "published",
      label: "Publishing",
      options: [
        { value: "true", label: "Published" },
        { value: "false", label: "Unpublished" },
      ],
    },
  ],
  defaults: { rating: 5, approved: false, published: false, featured: false, source: "" },
  columns: [
    {
      key: "name",
      label: "Client",
      render: (r) => (
        <>
          <strong>{String(r["name"])}</strong>
          <small>{[r["role"], r["company"]].filter(Boolean).join(", ")}</small>
        </>
      ),
    },
    {
      key: "quote",
      label: "Quote",
      render: (r) => <span className="ad-clamp">{String(r["quote"])}</span>,
    },
    { key: "approved", label: "Approved", render: (r) => bool(r["approved"]) },
    { key: "published", label: "Published", render: (r) => bool(r["published"]) },
    { key: "featured", label: "Homepage", render: (r) => bool(r["featured"], "Featured", "—") },
  ],
  bulk: [
    {
      key: "approved",
      label: "Approval",
      options: [
        { value: true, label: "Approve" },
        { value: false, label: "Unapprove" },
      ],
    },
    {
      key: "published",
      label: "Publishing",
      options: [
        { value: true, label: "Publish" },
        { value: false, label: "Unpublish" },
      ],
    },
  ],
  fields: [
    { key: "name", label: "Client name", type: "text", required: true },
    { key: "role", label: "Role", type: "text" },
    { key: "company", label: "Company", type: "text" },
    { key: "rating", label: "Rating (1–5)", type: "number", min: 1, max: 5, required: true },
    { key: "quote", label: "Quote", type: "textarea", required: true },
    {
      key: "source",
      label: "Source",
      type: "text",
      hint: "Where the review was given, e.g. Upwork.",
    },
    { key: "source_url", label: "Link to the original review", type: "url" },
    {
      key: "portfolio_project_id",
      label: "Show on case study",
      type: "relation",
      relation: { table: "portfolio_projects", label: "title" },
    },
    {
      key: "client_id",
      label: "Client record",
      type: "relation",
      relation: { table: "clients", label: "name" },
    },
    { key: "approved", label: "Approved (confirmed genuine)", type: "boolean" },
    { key: "published", label: "Published", type: "boolean" },
    { key: "featured", label: "Feature on homepage", type: "boolean" },
  ],
};

export const categoriesConfig: ResourceConfig = {
  table: "project_categories",
  title: "Portfolio categories",
  singular: "Category",
  orderable: "position",
  publicContent: true,
  columns: [
    { key: "name", label: "Name", render: (r) => <strong>{String(r["name"])}</strong> },
    { key: "slug", label: "Filter slug" },
  ],
  fields: [
    { key: "name", label: "Name", type: "text", required: true },
    {
      key: "slug",
      label: "Slug",
      type: "slug",
      required: true,
      slugFrom: "name",
      hint: "Matching a service slug links projects to that service.",
    },
  ],
};

export const redirectsConfig: ResourceConfig = {
  table: "redirects",
  title: "Redirects",
  singular: "Redirect",
  description:
    "Permanent redirects keep old URLs working. Renaming a published case study adds one automatically.",
  searchFields: ["from_path", "to_path"],
  defaults: { status_code: 301 },
  columns: [
    { key: "from_path", label: "From", sortable: true },
    { key: "to_path", label: "To", sortable: true },
    {
      key: "status_code",
      label: "Type",
      render: (r) =>
        r["status_code"] === 302 ? "Temporary (302)" : `Permanent (${String(r["status_code"])})`,
    },
  ],
  fields: [
    {
      key: "from_path",
      label: "From path",
      type: "text",
      required: true,
      placeholder: "/old-page",
    },
    { key: "to_path", label: "To path", type: "text", required: true, placeholder: "/new-page" },
    {
      key: "status_code",
      label: "Type",
      type: "select",
      options: [
        { value: "301", label: "Permanent (301)" },
        { value: "308", label: "Permanent (308)" },
        { value: "302", label: "Temporary (302)" },
      ],
      required: true,
    },
  ],
  toRow: (v: Values) => ({ ...v, status_code: Number(v["status_code"] ?? 301) }),
};
