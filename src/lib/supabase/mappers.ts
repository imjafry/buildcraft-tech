import type { Client, CrmProject, Invoice, Lead, LeadSource, LeadStage } from "@/data/crm";
import type { StudioReview } from "@/data/studio";

export interface LeadRow {
  id: string;
  name: string;
  email: string;
  company: string;
  source: string;
  stage: LeadStage;
  value: number;
  probability: number;
  follow_up: string | null;
  notes: string;
  tags: string[];
  activities: string[];
  tasks: Lead["tasks"];
  attachments: string[];
}
export interface ClientRow { id: string; name: string; company: string; email: string; source: string; lead_id?: string | null }
export interface ProjectRow { id: string; client_id: string; title: string; status: CrmProject["status"]; details?: CrmProject["details"] | null }
export interface InvoiceRow { id: string; project_id: string; amount: number; status: Invoice["status"]; due: string | null }
export interface ReviewRow { id: string; name: string; role: string; company: string; quote: string; rating: number; source: string; published: boolean }

export const leadFromRow = (r: LeadRow): Lead => ({
  id: r.id,
  name: r.name,
  email: r.email,
  company: r.company,
  source: r.source as LeadSource,
  stage: r.stage,
  value: Number(r.value),
  probability: r.probability,
  followUp: r.follow_up ?? "",
  notes: r.notes,
  tags: r.tags,
  activities: r.activities,
  tasks: r.tasks,
  attachments: r.attachments,
});
export const leadToRow = (l: Lead): Omit<LeadRow, "id"> => ({
  name: l.name,
  email: l.email,
  company: l.company,
  source: l.source,
  stage: l.stage,
  value: l.value,
  probability: l.probability,
  follow_up: l.followUp || null,
  notes: l.notes,
  tags: l.tags,
  activities: l.activities,
  tasks: l.tasks,
  attachments: l.attachments,
});

export const clientFromRow = (r: ClientRow): Client => ({ id: r.id, name: r.name, company: r.company, email: r.email, source: r.source });
export const clientToRow = (c: Client) => ({ name: c.name, company: c.company, email: c.email, source: c.source });

export const projectFromRow = (r: ProjectRow): CrmProject => ({ id: r.id, title: r.title, clientId: r.client_id, status: r.status, ...(r.details ? { details: r.details } : {}) });
export const projectToRow = (p: CrmProject) => ({ title: p.title, client_id: p.clientId, status: p.status, details: p.details ?? null });

export const invoiceFromRow = (r: InvoiceRow): Invoice => ({ id: r.id, projectId: r.project_id, amount: Number(r.amount), status: r.status, due: r.due ?? "" });
export const invoiceToRow = (i: Invoice) => ({ project_id: i.projectId, amount: i.amount, status: i.status, due: i.due || null });

export const reviewFromRow = (r: ReviewRow): StudioReview => ({ ...r }) as StudioReview;
export const reviewToRow = (r: StudioReview) => ({
  name: r.name,
  role: r.role,
  company: r.company,
  quote: r.quote,
  rating: r.rating,
  source: r.source,
  published: r.published,
});
