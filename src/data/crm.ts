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
  phone?: string;
  country?: string;
  status?: "Active" | "Prospect" | "Inactive";
  notes?: string;
  tags?: string[];
  createdAt?: string;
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
  issued?: string;
  currency?: string;
  notes?: string;
  lineItems?: InvoiceLine[];
}
export interface InvoiceLine {
  id: string;
  description: string;
  quantity: number;
  rate: number;
}
export const taskPriorities = ["Low", "Medium", "High"] as const;
export const taskStatuses = ["To do", "In progress", "Done"] as const;
export interface CrmTask {
  id: string;
  title: string;
  due: string;
  priority: (typeof taskPriorities)[number];
  status: (typeof taskStatuses)[number];
  related: string;
}
export const initialTasks: CrmTask[] = [
  { id: "task-1", title: "Send proposal to [Lead name]", due: "", priority: "High", status: "To do", related: "Lead" },
  { id: "task-2", title: "Call [Client] about scope", due: "", priority: "Medium", status: "In progress", related: "Client" },
  { id: "task-3", title: "Invoice [Project] milestone", due: "", priority: "Low", status: "To do", related: "Invoice" },
];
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
    status: "Active",
    country: "[Country]",
    tags: [],
    createdAt: "2026-01-01",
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
