import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { emptyProjectDetails, type CrmProject } from "@/data/crm";
import { services } from "@/data/studio";
import { Field } from "./contact-page";
import { useCrm } from "./crm-provider";

const sections = [
  { id: "pe-overview", label: "Overview" },
  { id: "pe-tech", label: "Technologies" },
  { id: "pe-role", label: "Role & contributions" },
  { id: "pe-technical", label: "Technical details" },
  { id: "pe-future", label: "Future plans" },
] as const;

const statuses: CrmProject["status"][] = ["Planning", "Active", "Completed"];
const lines = (value: FormDataEntryValue | null, sep: RegExp) =>
  String(value ?? "").split(sep).map((s) => s.trim()).filter(Boolean);

function Section({ id, index, title, children }: { id: string; index: number; title: string; children: React.ReactNode }) {
  return (
    <section className="project-editor-section" id={id}>
      <header><h3>{title}</h3><span>/ 0{index + 1}</span></header>
      {children}
    </section>
  );
}

export function ProjectEditor({ open, onOpenChange, projectId }: { open: boolean; onOpenChange: (open: boolean) => void; projectId: string | null }) {
  const { clients, projects, setProjects, invoices } = useCrm();
  const project = projects.find((p) => p.id === projectId);
  const d = project?.details ?? emptyProjectDetails;
  const related = invoices.filter((i) => i.projectId === projectId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="studio-dialog project-editor">
        <form
          key={projectId ?? "new"}
          className="project-editor-grid"
          onSubmit={(event) => {
            event.preventDefault();
            const f = new FormData(event.currentTarget);
            const next: CrmProject = {
              id: project?.id ?? crypto.randomUUID(),
              title: String(f.get("title")),
              clientId: String(f.get("clientId")),
              status: String(f.get("status")) as CrmProject["status"],
              details: {
                category: String(f.get("category")),
                year: String(f.get("year")),
                role: String(f.get("role")),
                summary: String(f.get("summary")),
                tech: lines(f.get("tech"), /,/),
                overview: String(f.get("overview")),
                contributions: lines(f.get("contributions"), /\n/),
                technical: String(f.get("technical")),
                futurePlans: String(f.get("futurePlans")),
                liveUrl: String(f.get("liveUrl")),
              },
            };
            setProjects((current) =>
              project ? current.map((p) => (p.id === project.id ? next : p)) : [...current, next],
            );
            onOpenChange(false);
          }}
        >
          <nav className="project-editor-nav" aria-label="Project sections">
            <p>CASE STUDY</p>
            {sections.map((s, i) => (
              <a key={s.id} href={`#${s.id}`}><span>0{i + 1}</span>{s.label}</a>
            ))}
          </nav>
          <div className="project-editor-body">
            <div className="project-editor-head">
              <DialogTitle>{project ? "Edit project" : "New project"}</DialogTitle>
              <DialogDescription>Structured like the public project details page.</DialogDescription>
            </div>

            <Section id="pe-overview" index={0} title="Overview">
              <Field label="Project name"><input name="title" defaultValue={project?.title} required /></Field>
              <div className="form-columns">
                <Field label="Client">
                  <select name="clientId" defaultValue={project?.clientId ?? ""} required>
                    <option value="">Choose client</option>
                    {clients.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}
                  </select>
                </Field>
                <Field label="Status">
                  <select name="status" defaultValue={project?.status ?? "Planning"}>
                    {statuses.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </Field>
              </div>
              <div className="form-columns three">
                <Field label="Category">
                  <select name="category" defaultValue={d.category}>
                    {services.map((s) => <option key={s.title}>{s.title}</option>)}
                  </select>
                </Field>
                <Field label="Year"><input name="year" defaultValue={d.year} placeholder="2026" /></Field>
                <Field label="Live URL"><input name="liveUrl" type="url" defaultValue={d.liveUrl} placeholder="https://" /></Field>
              </div>
              <Field label="One-line summary"><input name="summary" defaultValue={d.summary} /></Field>
              <Field label="Overview"><textarea name="overview" rows={4} defaultValue={d.overview} /></Field>
            </Section>

            <Section id="pe-tech" index={1} title="Technologies">
              <Field label="Stack (comma separated)">
                <input name="tech" defaultValue={d.tech.join(", ")} placeholder="React, Next.js, TypeScript" />
              </Field>
              {d.tech.length > 0 && (
                <div className="project-tech-chips">{d.tech.map((t) => <span className="tag" key={t}>{t}</span>)}</div>
              )}
            </Section>

            <Section id="pe-role" index={2} title="Role & contributions">
              <Field label="Role"><input name="role" defaultValue={d.role} placeholder="Full-stack build" /></Field>
              <Field label="Contributions (one per line)">
                <textarea name="contributions" rows={4} defaultValue={d.contributions.join("\n")} />
              </Field>
            </Section>

            <Section id="pe-technical" index={3} title="Technical details">
              <Field label="Architecture, integrations and performance"><textarea name="technical" rows={4} defaultValue={d.technical} /></Field>
              {project && (
                <div className="project-editor-related">
                  {related.length ? related.map((i) => <span className="tag" key={i.id}>{i.id} · {i.status}</span>) : <span>No invoices yet.</span>}
                  <Button variant="link" asChild><Link to="/admin/invoices">Manage invoices <ArrowUpRight size={13} /></Link></Button>
                </div>
              )}
            </Section>

            <Section id="pe-future" index={4} title="Future plans">
              <Field label="Next phases"><textarea name="futurePlans" rows={3} defaultValue={d.futurePlans} /></Field>
            </Section>

            <div className="project-editor-actions">
              {project ? (
                <Button type="button" variant="studioOutline" onClick={() => { setProjects((c) => c.filter((p) => p.id !== project.id)); onOpenChange(false); }}>
                  <Trash2 /> Delete
                </Button>
              ) : <span />}
              <Button variant="studio" type="submit"><Check /> {project ? "Save changes" : "Create project"}</Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
