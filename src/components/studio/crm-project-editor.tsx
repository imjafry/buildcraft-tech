import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight, Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { emptyProjectDetails, type CrmProject } from "@/data/crm";
import { portfolioProjects, services } from "@/data/studio";
import { CoverUploader, GalleryEditor } from "./project-media-editor";
import { useCrm } from "./crm-provider";
import { RichTextEditor } from "./rich-text-editor";

const sections = [
  { id: "overview", label: "Overview" },
  { id: "media", label: "Gallery" },
  { id: "technologies", label: "Technologies" },
  { id: "role", label: "Role & contributions" },
  { id: "technical", label: "Technical details" },
  { id: "future", label: "Future plans" },
] as const;

const statuses: CrmProject["status"][] = ["Planning", "Active", "Completed"];
const split = (value: FormDataEntryValue | null, sep: RegExp) =>
  String(value ?? "").split(sep).map((s) => s.trim()).filter(Boolean);

function useActiveSection() {
  const [active, setActive] = useState<string>(sections[0].id);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-35% 0px -55% 0px" },
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);
  return active;
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="case-block case-edit-block">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export function ProjectEditorPage({ projectId }: { projectId: string | null }) {
  const { clients, projects, setProjects, invoices } = useCrm();
  const navigate = useNavigate();
  const active = useActiveSection();
  const project = projectId ? projects.find((p) => p.id === projectId) : undefined;
  const d = project?.details ?? emptyProjectDetails;
  const related = invoices.filter((i) => i.projectId === projectId);
  const [cover, setCover] = useState(d.cover);
  const [gallery, setGallery] = useState(d.gallery);
  useEffect(() => { setCover(d.cover); setGallery(d.gallery); }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps
  const back = () => navigate({ to: "/admin/projects" });

  if (projectId && !project)
    return (
      <div className="crm-card empty-state">
        <p>Project not found.</p>
        <Button variant="studioOutline" asChild><Link to="/admin/projects">Back to projects</Link></Button>
      </div>
    );

  return (
    <form
      key={projectId ?? "new"}
      className="case-page case-edit"
      onSubmit={(event) => {
        event.preventDefault();
        const f = new FormData(event.currentTarget);
        const next: CrmProject = {
          id: project?.id ?? crypto.randomUUID(),
          title: String(f.get("title")),
          clientId: String(f.get("clientId")),
          status: String(f.get("status")) as CrmProject["status"],
          details: {
            portfolioSlug: String(f.get("portfolioSlug")),
            cover,
            gallery,
            category: String(f.get("category")),
            year: String(f.get("year")),
            role: String(f.get("role")),
            summary: String(f.get("summary")),
            tech: split(f.get("tech"), /,/),
            overview: String(f.get("overview")),
            contributions: split(f.get("contributions"), /\n/),
            technical: String(f.get("technical")),
            futurePlans: String(f.get("futurePlans")),
            liveUrl: String(f.get("liveUrl")),
          },
        };
        setProjects((current) =>
          project ? current.map((p) => (p.id === project.id ? next : p)) : [...current, next],
        );
        back();
      }}
    >
      <div className="case-edit-bar">
        <Link to="/admin/projects" className="case-back"><ArrowLeft size={16} /> All projects</Link>
        <div>
          {project && (
            <Button type="button" variant="studioOutline" onClick={() => { setProjects((c) => c.filter((p) => p.id !== project.id)); back(); }}>
              <Trash2 /> Delete
            </Button>
          )}
          <Button variant="studio" type="submit"><Check /> {project ? "Save changes" : "Create project"}</Button>
        </div>
      </div>

      <header className="case-hero">
        <div className="case-hero-media"><CoverUploader value={cover} onChange={setCover} /></div>
        <div className="case-hero-copy">
          <p className="section-label">
            /{" "}
            <select name="category" aria-label="Category" defaultValue={d.category} className="case-edit-inline">
              {services.map((s) => <option key={s.title}>{s.title}</option>)}
            </select>
          </p>
          <h1><input name="title" aria-label="Project name" placeholder="[Project name]" defaultValue={project?.title} required className="case-edit-title" /></h1>
          <p className="case-client">
            <select name="clientId" aria-label="Client" defaultValue={project?.clientId ?? ""} required className="case-edit-inline">
              <option value="">Choose client</option>
              {clients.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}
            </select>
          </p>
          <textarea name="summary" aria-label="One-line summary" rows={2} placeholder="[One-sentence summary of what you built and the result.]" defaultValue={d.summary} className="case-summary case-edit-field" />
          <dl className="case-meta">
            <div><dt>Year</dt><dd><input name="year" aria-label="Year" placeholder="2026" defaultValue={d.year} className="case-edit-field" /></dd></div>
            <div><dt>Status</dt><dd>
              <select name="status" aria-label="Status" defaultValue={project?.status ?? "Planning"} className="case-edit-field">
                {statuses.map((s) => <option key={s}>{s}</option>)}
              </select>
            </dd></div>
            <div><dt>Public page</dt><dd>
              <select name="portfolioSlug" aria-label="Show on public page" defaultValue={d.portfolioSlug} className="case-edit-field">
                <option value="">Not linked</option>
                {portfolioProjects.map((p) => <option key={p.slug} value={p.slug}>/work/{p.slug}</option>)}
              </select>
            </dd></div>
            <div><dt>Live URL</dt><dd><input name="liveUrl" type="text" inputMode="url" aria-label="Live URL" placeholder="https://example.com" defaultValue={d.liveUrl} className="case-edit-field" /></dd></div>
          </dl>
        </div>
      </header>

      <div className="case-body">
        <nav className="case-nav" aria-label="Project sections">
          {sections.map((s, i) => (
            <a key={s.id} href={`#${s.id}`} className={active === s.id ? "is-active" : ""} aria-current={active === s.id ? "true" : undefined}>
              <span>0{i + 1}</span> {s.label}
            </a>
          ))}
        </nav>
        <div className="case-content">
          <section id="overview" className="case-section">
            <h2>Overview</h2>
            <Block title="Description">
              <RichTextEditor name="overview" label="Description" placeholder="[Describe the product, who it was built for and how its parts connect.]" defaultValue={d.overview} />
            </Block>
          </section>
          <section id="media" className="case-section">
            <h2>Gallery</h2>
            <p className="case-edit-hint">Images and videos appear on the public project page in this order.</p>
            <GalleryEditor items={gallery} onChange={setGallery} />
          </section>
          <section id="technologies" className="case-section">
            <h2>Technologies</h2>
            <Block title="Stack (comma separated)">
              <input name="tech" placeholder="React, Next.js, TypeScript" defaultValue={d.tech.join(", ")} className="case-edit-field" />
            </Block>
            {d.tech.length > 0 && <div className="case-tech-group"><div>{d.tech.map((t) => <span key={t} className="tech-tag">{t}</span>)}</div></div>}
          </section>
          <section id="role" className="case-section">
            <h2>Role &amp; contributions</h2>
            <Block title="Role">
              <input name="role" placeholder="[Full-stack build]" defaultValue={d.role} className="case-edit-field" />
            </Block>
            <Block title="Contributions (one per line)">
              <textarea name="contributions" rows={4} placeholder="[Architecture, frontend, integrations…]" defaultValue={d.contributions.join("\n")} className="case-edit-field" />
            </Block>
          </section>
          <section id="technical" className="case-section">
            <h2>Technical details</h2>
            <Block title="Architecture, integrations and performance">
              <RichTextEditor name="technical" label="Technical details" placeholder="[Decision — why it was chosen and the benefit]" defaultValue={d.technical} />
            </Block>
            {project && (
              <div className="case-edit-related">
                {related.length ? related.map((i) => <span className="tag" key={i.id}>{i.id} · {i.status}</span>) : <span>No invoices yet.</span>}
                <Button variant="link" asChild><Link to="/admin/invoices">Manage invoices <ArrowUpRight size={13} /></Link></Button>
              </div>
            )}
          </section>
          <section id="future" className="case-section">
            <h2>Future plans</h2>
            <Block title="Roadmap">
              <RichTextEditor name="futurePlans" label="Roadmap" placeholder="[What comes next for this product.]" defaultValue={d.futurePlans} />
            </Block>
          </section>
        </div>
      </div>
    </form>
  );
}
