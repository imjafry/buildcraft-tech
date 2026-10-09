import type { Lead, LeadStage, Client } from "@/data/crm";
export function moveLead(leads: Lead[], id: string, stage: LeadStage): Lead[] {
  return leads.map((lead) =>
    lead.id === id
      ? { ...lead, stage, activities: [...lead.activities, `Moved to ${stage}`] }
      : lead,
  );
}
export function leadToClient(lead: Lead): Client {
  return {
    id: `client-${lead.id}`,
    name: lead.name,
    company: lead.company,
    email: lead.email,
    source: lead.source,
  };
}
export function exportLeadsCsv(leads: Lead[]): string {
  const cell = (value: string | number) =>
    `"${String(value)
      .replace(/^[=+@-]/, "'$&")
      .replaceAll('"', '""')}"`;
  return [
    "Name,Email,Source,Stage,Value,Follow-up",
    ...leads.map((lead) =>
      [lead.name, lead.email, lead.source, lead.stage, lead.value, lead.followUp]
        .map(cell)
        .join(","),
    ),
  ].join("\n");
}
