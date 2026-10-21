import type { Inquiry } from "@/lib/inquiry";
import type { Client, CrmProject, Invoice, Lead } from "@/data/crm";
import type { StudioReview } from "@/data/studio";
import { requireSupabase } from "./client";
import * as m from "./mappers";

function check<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

/** Generic CRUD for one table, mapping rows to app types. */
function repository<App extends { id: string }, Row>(
  table: string,
  fromRow: (row: Row) => App,
  toRow: (item: App) => object,
  orderBy = "created_at",
) {
  return {
    async list(): Promise<App[]> {
      const rows = check<Row[]>(await requireSupabase().from(table).select("*").order(orderBy, { ascending: false }));
      return rows.map(fromRow);
    },
    async create(item: App): Promise<App> {
      return fromRow(check<Row>(await requireSupabase().from(table).insert(toRow(item)).select().single()));
    },
    async update(item: App): Promise<App> {
      return fromRow(check<Row>(await requireSupabase().from(table).update(toRow(item)).eq("id", item.id).select().single()));
    },
    async remove(id: string): Promise<void> {
      check(await requireSupabase().from(table).delete().eq("id", id));
    },
  };
}

export const leadsRepo = repository<Lead, m.LeadRow>("leads", m.leadFromRow, m.leadToRow);
export const clientsRepo = repository<Client, m.ClientRow>("clients", m.clientFromRow, m.clientToRow);
export const projectsRepo = repository<CrmProject, m.ProjectRow>("projects", m.projectFromRow, m.projectToRow);
export const invoicesRepo = repository<Invoice, m.InvoiceRow>("invoices", m.invoiceFromRow, m.invoiceToRow);
export const reviewsRepo = repository<StudioReview, m.ReviewRow>("reviews", m.reviewFromRow, m.reviewToRow);

export async function listPublishedReviews(): Promise<StudioReview[]> {
  const rows = check<m.ReviewRow[]>(
    await requireSupabase().from("reviews").select("*").eq("published", true).order("created_at", { ascending: false }),
  );
  return rows.map(m.reviewFromRow);
}

/** Public insert; a database trigger also creates the matching "New" lead. */
export async function insertInquiry(inquiry: Inquiry): Promise<void> {
  check(
    await requireSupabase().from("inquiries").insert({
      name: inquiry.name,
      email: inquiry.email,
      company: inquiry.company || null,
      service: inquiry.projectType,
      budget: inquiry.budget,
      timeline: inquiry.timeline,
      message: inquiry.message,
    }),
  );
}

/** Converts a lead into a linked client and marks the lead as Won. */
export async function convertLeadToClient(lead: Lead): Promise<Client> {
  const supabase = requireSupabase();
  const row = check<m.ClientRow>(
    await supabase.from("clients").insert({ ...m.clientToRow({ id: "", name: lead.name, company: lead.company, email: lead.email, source: lead.source }), lead_id: lead.id }).select().single(),
  );
  check(await supabase.from("leads").update({ stage: "Won" }).eq("id", lead.id));
  return m.clientFromRow(row);
}

// ---------- Admin auth ----------
export async function signInAdmin(email: string, password: string) {
  const { error } = await requireSupabase().auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}
export async function signOutAdmin() {
  await requireSupabase().auth.signOut();
}
export async function isCurrentUserAdmin(): Promise<boolean> {
  const supabase = requireSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return false;
  const isAdmin = check<boolean>(await supabase.rpc("has_role", { _user_id: data.user.id, _role: "admin" }));
  return isAdmin === true;
}
