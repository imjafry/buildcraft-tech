import { createContext, useContext, useState, type ReactNode } from "react";
import {
  initialLeads,
  initialClients,
  initialCrmProjects,
  initialInvoices,
  initialTasks,
  type CrmTask,
  type Lead,
  type Client,
  type CrmProject,
  type Invoice,
} from "@/data/crm";
import { initialReviews, type StudioReview } from "@/data/studio";
import type { Dispatch, SetStateAction } from "react";
interface CrmState {
  leads: Lead[];
  setLeads: Dispatch<SetStateAction<Lead[]>>;
  clients: Client[];
  setClients: Dispatch<SetStateAction<Client[]>>;
  projects: CrmProject[];
  setProjects: Dispatch<SetStateAction<CrmProject[]>>;
  invoices: Invoice[];
  setInvoices: Dispatch<SetStateAction<Invoice[]>>;
  tasks: CrmTask[];
  setTasks: Dispatch<SetStateAction<CrmTask[]>>;
  reviews: StudioReview[];
  setReviews: Dispatch<SetStateAction<StudioReview[]>>;
}
const CrmContext = createContext<CrmState | null>(null);
export function CrmProvider({ children }: { children: ReactNode }) {
  const [leads, setLeads] = useState(initialLeads);
  const [clients, setClients] = useState(initialClients);
  const [projects, setProjects] = useState(initialCrmProjects);
  const [invoices, setInvoices] = useState(initialInvoices);
  const [tasks, setTasks] = useState(initialTasks);
  const [reviews, setReviews] = useState(initialReviews);
  return (
    <CrmContext.Provider
      value={{
        leads,
        setLeads,
        clients,
        setClients,
        projects,
        setProjects,
        invoices,
        setInvoices,
        tasks,
        setTasks,
        reviews,
        setReviews,
      }}
    >
      {children}
    </CrmContext.Provider>
  );
}
export function useCrm() {
  const value = useContext(CrmContext);
  if (!value) throw new Error("CRM provider is required");
  return value;
}
