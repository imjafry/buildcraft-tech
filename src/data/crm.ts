export const leadStages = ["New", "Contacted", "Proposal Sent", "Won", "Lost"] as const;
export type LeadStage = (typeof leadStages)[number];
export const leadSources = ["Upwork", "Website", "LinkedIn", "Referral"] as const;
export type LeadSource = (typeof leadSources)[number];
export interface Lead {
  id: string;
  name: string;
  email: string;
  company: string;
  source: LeadSource;
  stage: LeadStage;
  value: number;
  probability: number;
  followUp: string;
  notes: string;
  tags: string[];
  activities: string[];
  tasks: { id: string; text: string; done: boolean }[];
  attachments: string[];
  placeholder?: boolean;
}
export interface Client {
  id: string;
  name: string;
  company: string;
  email: string;
  source: string;
}
export interface ProjectMedia {
  id: string;
  url: string;
  kind: "image" | "video";
  name: string;
  caption: string;
}
export interface ProjectDetails {
  portfolioSlug: string;
  cover: string;
  gallery: ProjectMedia[];
  category: string;
  year: string;
  role: string;
  summary: string;
  tech: string[];
  overview: string;
  contributions: string[];
  technical: string;
  futurePlans: string;
  liveUrl: string;
}
export const emptyProjectDetails: ProjectDetails = {
  portfolioSlug: "",
  cover: "",
  gallery: [],
  category: "Web applications",
  year: "",
  role: "",
  summary: "",
  tech: [],
  overview: "",
  contributions: [],
  technical: "",
  futurePlans: "",
  liveUrl: "",
};
export interface CrmProject {
  id: string;
  title: string;
  clientId: string;
  status: "Planning" | "Active" | "Completed";
  details?: ProjectDetails;
}
export interface Invoice {
  id: string;
  projectId: string;
  amount: number;
  status: "Draft" | "Sent" | "Paid" | "Overdue";
  due: string;
}
export const initialLeads: Lead[] = leadSources.flatMap((source, index) => [
  {
    id: `lead-${index + 1}`,
    name: "[Lead name]",
    email: "[email@domain.com]",
    company: "[Company]",
    source,
    stage: leadStages[index] ?? "New",
    value: 0,
    probability: 0,
    followUp: "",
    notes: "[Scope notes, budget, timeline and next steps for this lead.]",
    tags: [],
    activities: ["Lead created from " + source],
    tasks: [],
    attachments: [],
    placeholder: true,
  },
]);
initialLeads.push(
  ...[5, 6].map((id): Lead => ({
    ...(initialLeads[0] as Lead),
    id: `lead-${id}`,
    source: id === 5 ? "Upwork" : "Website",
    stage: id === 5 ? "Proposal Sent" : "New",
    activities: ["Lead created"],
    tasks: [],
    attachments: [],
  })),
);
export const initialClients: Client[] = [
  {
    id: "client-1",
    name: "[Client name]",
    company: "[Company]",
    email: "[email@domain.com]",
    source: "Upwork",
  },
];
export const initialCrmProjects: CrmProject[] = [
  { id: "crm-project-1", title: "[Project name]", clientId: "client-1", status: "Active" },
];
export const initialInvoices: Invoice[] = [
  { id: "INV-001", projectId: "crm-project-1", amount: 0, status: "Draft", due: "" },
];
export const dashboardRevenue = [18, 27, 23, 36, 31, 45, 40, 53, 42, 57, 49, 60];
export const dashboardTasks = [
  "Send proposal to [Lead name]",
  "Call [Client] about scope",
  "Invoice [Project] milestone",
];
