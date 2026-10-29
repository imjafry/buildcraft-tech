import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  Download,
  LayoutGrid,
  List,
  Mail,
  Plus,
  Printer,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCrm } from "./crm-provider";
import { CrmHeading } from "./crm-dashboard";
import { Field } from "./contact-page";
import { Reveal } from "./motion";
import {
  taskPriorities,
  taskStatuses,
  type Client,
  type CrmProject,
  type CrmTask,
  type Invoice,
  type InvoiceLine,
} from "@/data/crm";

const money = (value: number) => "$" + value.toLocaleString(undefined, { maximumFractionDigits: 2 });
const today = () => new Date().toISOString().slice(0, 10);

export function invoiceTotal(invoice: Invoice) {
  if (!invoice.lineItems?.length) return invoice.amount;
  return invoice.lineItems.reduce((sum, line) => sum + line.quantity * line.rate, 0);
}

export function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function StatStrip({ items }: { items: [string, string][] }) {
  return (
    <div className="kpi-grid">
      {items.map(([label, value], index) => (
        <Reveal className={`kpi-card kpi-${index}`} key={label}>
          <p>{label}</p>
          <strong className="workspace-stat">{value}</strong>
          <div className={`kpi-progress progress-${index}`} />
        </Reveal>
      ))}
    </div>
  );
}

function Toolbar({
  search,
  onSearch,
  placeholder,
  children,
}: {
  search: string;
  onSearch: (value: string) => void;
  placeholder: string;
  children?: ReactNode;
}) {
  return (
    <div className="workspace-toolbar">
      <label className="workspace-search">
        <Search size={15} />
        <input
          aria-label={placeholder}
          placeholder={placeholder}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
      </label>
      <div className="workspace-toolbar-actions">{children}</div>
    </div>
  );
}

function Drawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="workspace-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="workspace-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={reduced ? false : { x: "100%" }}
            animate={{ x: 0 }}
            exit={reduced ? { opacity: 0 } : { x: "100%" }}
            transition={{ type: "spring", stiffness: 260, damping: 32 }}
          >
            <header>
              <div>
                <h2>{title}</h2>
                {subtitle && <p>{subtitle}</p>}
              </div>
              <Button variant="studioIcon" aria-label="Close panel" onClick={onClose}>
                <X />
              </Button>
            </header>
            <div className="workspace-drawer-body">{children}</div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div className="workspace-segmented" role="tablist" aria-label={label}>
      {options.map((option) => (
        <button
          type="button"
          role="tab"
          aria-selected={value === option}
          key={option}
          className={value === option ? "is-active" : ""}
          onClick={() => onChange(option)}
        >
          {value === option && <motion.span layoutId={`seg-${label}`} className="segmented-pill" />}
          <span>{option}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------------- Clients ---------------- */
const clientStatuses = ["All", "Active", "Prospect", "Inactive"] as const;
export function ClientsPage() {
  const { clients, setClients, projects, invoices } = useCrm();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<(typeof clientStatuses)[number]>("All");
  const [view, setView] = useState<"grid" | "table">("grid");
  const [openId, setOpenId] = useState<string | "new" | null>(null);
  const revenueFor = (id: string) =>
    invoices
      .filter((i) => i.status === "Paid" && projects.find((p) => p.id === i.projectId)?.clientId === id)
      .reduce((sum, i) => sum + invoiceTotal(i), 0);
  const filtered = clients.filter(
    (c) =>
      (status === "All" || (c.status ?? "Active") === status) &&
      `${c.name} ${c.company} ${c.email}`.toLowerCase().includes(search.toLowerCase()),
  );
  const editing = clients.find((c) => c.id === openId);
  const totalRevenue = clients.reduce((sum, c) => sum + revenueFor(c.id), 0);
  const save = (data: FormData) => {
    const record: Client = {
      id: editing?.id ?? crypto.randomUUID(),
      name: String(data.get("name")),
      company: String(data.get("company")),
      email: String(data.get("email")),
      phone: String(data.get("phone")),
      country: String(data.get("country")),
      source: String(data.get("source")),
      status: (String(data.get("status")) as NonNullable<Client["status"]>) || "Active",
      notes: String(data.get("notes")),
      tags: String(data.get("tags"))
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      createdAt: editing?.createdAt ?? today(),
    };
    setClients((current) =>
      editing ? current.map((c) => (c.id === editing.id ? record : c)) : [...current, record],
    );
    setOpenId(null);
  };
  return (
    <>
      <CrmHeading title="Clients" label="Add client" onAdd={() => setOpenId("new")} />
      <StatStrip
        items={[
          ["Total clients", String(clients.length)],
          ["Active", String(clients.filter((c) => (c.status ?? "Active") === "Active").length)],
          ["Lifetime revenue", money(totalRevenue)],
          ["Avg. per client", money(clients.length ? totalRevenue / clients.length : 0)],
        ]}
      />
      <Toolbar search={search} onSearch={setSearch} placeholder="Search clients">
        <Segmented label="Client status" value={status} options={clientStatuses} onChange={setStatus} />
        <Button
          variant="studioIcon"
          aria-label={view === "grid" ? "Show as table" : "Show as cards"}
          onClick={() => setView(view === "grid" ? "table" : "grid")}
        >
          {view === "grid" ? <List /> : <LayoutGrid />}
        </Button>
        <Button
          variant="studioOutline"
          onClick={() =>
            downloadCsv("clients.csv", [
              ["Name", "Company", "Email", "Phone", "Country", "Source", "Status", "Revenue"],
              ...filtered.map((c) => [c.name, c.company, c.email, c.phone ?? "", c.country ?? "", c.source, c.status ?? "Active", revenueFor(c.id)]),
            ])
          }
        >
          <Download /> Export
        </Button>
      </Toolbar>
      {view === "grid" ? (
        <div className="client-grid">
          {filtered.map((client, index) => (
            <motion.button
              type="button"
              className="client-card"
              key={client.id}
              onClick={() => setOpenId(client.id)}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04 }}
            >
              <div className="client-card-top">
                <span className="client-avatar">{client.name.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || "CL"}</span>
                <span className={`status-chip status-${(client.status ?? "Active").toLowerCase()}`}>{client.status ?? "Active"}</span>
              </div>
              <strong>{client.name}</strong>
              <p>{client.company}</p>
              <dl>
                <div><dt>Projects</dt><dd>{projects.filter((p) => p.clientId === client.id).length}</dd></div>
                <div><dt>Revenue</dt><dd>{money(revenueFor(client.id))}</dd></div>
                <div><dt>Source</dt><dd>{client.source}</dd></div>
              </dl>
              <ArrowUpRight className="client-card-arrow" size={16} />
            </motion.button>
          ))}
        </div>
      ) : (
        <div className="crm-card records-table">
          <div className="table-scroll">
            <table className="crm-table">
              <thead>
                <tr><th>Name</th><th>Company</th><th>Email</th><th>Status</th><th>Revenue</th></tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id}>
                    <td><Button variant="link" onClick={() => setOpenId(c.id)}>{c.name}</Button></td>
                    <td>{c.company}</td>
                    <td>{c.email}</td>
                    <td><span className="tag">{c.status ?? "Active"}</span></td>
                    <td>{money(revenueFor(c.id))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {!filtered.length && <p className="empty-state">No clients match these filters.</p>}
      <Drawer
        open={openId !== null}
        title={editing ? editing.name : "New client"}
        subtitle={editing ? `Client since ${editing.createdAt ?? "—"}` : "Add a client record"}
        onClose={() => setOpenId(null)}
      >
        <form
          key={openId ?? "none"}
          className="workspace-form"
          onSubmit={(event) => {
            event.preventDefault();
            save(new FormData(event.currentTarget));
          }}
        >
          <div className="form-columns">
            <Field label="Name"><input name="name" required defaultValue={editing?.name} /></Field>
            <Field label="Company"><input name="company" defaultValue={editing?.company} /></Field>
          </div>
          <div className="form-columns">
            <Field label="Email"><input name="email" type="email" required defaultValue={editing?.email} /></Field>
            <Field label="Phone"><input name="phone" type="tel" defaultValue={editing?.phone} /></Field>
          </div>
          <div className="form-columns">
            <Field label="Country"><input name="country" defaultValue={editing?.country} /></Field>
            <Field label="Source">
              <select name="source" defaultValue={editing?.source ?? "Website"}>
                {["Upwork", "Website", "LinkedIn", "Referral"].map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Status">
            <select name="status" defaultValue={editing?.status ?? "Active"}>
              {clientStatuses.slice(1).map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Tags (comma separated)"><input name="tags" defaultValue={editing?.tags?.join(", ")} /></Field>
          <Field label="Notes"><textarea name="notes" rows={4} defaultValue={editing?.notes} /></Field>
          {editing && (
            <section className="drawer-related">
              <h3>Projects</h3>
              {projects.filter((p) => p.clientId === editing.id).map((p) => (
                <Link key={p.id} to="/admin/projects/$projectId" params={{ projectId: p.id }}>
                  {p.title} <span className="tag">{p.status}</span>
                </Link>
              ))}
              {!projects.some((p) => p.clientId === editing.id) && <p>No projects yet.</p>}
              <h3>Invoices</h3>
              {invoices
                .filter((i) => projects.find((p) => p.id === i.projectId)?.clientId === editing.id)
                .map((i) => (
                  <p key={i.id}>{i.id} · {money(invoiceTotal(i))} · {i.status}</p>
                ))}
            </section>
          )}
          <div className="drawer-actions">
            <Button type="submit" variant="studio"><Check /> Save client</Button>
            {editing && (
              <>
                <Button variant="studioOutline" asChild>
                  <a href={`mailto:${editing.email}`}><Mail /> Email</a>
                </Button>
                <Button
                  type="button"
                  variant="studioIcon"
                  aria-label="Delete client"
                  onClick={() => {
                    setClients((current) => current.filter((c) => c.id !== editing.id));
                    setOpenId(null);
                  }}
                >
                  <Trash2 />
                </Button>
              </>
            )}
          </div>
        </form>
      </Drawer>
    </>
  );
}

/* ---------------- Projects ---------------- */
const projectStatuses = ["Planning", "Active", "Completed"] as const;
export function ProjectsPage() {
  const { projects, setProjects, clients, invoices } = useCrm();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"Board" | "List">("Board");
  const [dragging, setDragging] = useState<string | null>(null);
  const filtered = projects.filter((p) => p.title.toLowerCase().includes(search.toLowerCase()));
  const billed = (id: string) => invoices.filter((i) => i.projectId === id).reduce((s, i) => s + invoiceTotal(i), 0);
  const move = (id: string, status: CrmProject["status"]) =>
    setProjects((current) => current.map((p) => (p.id === id ? { ...p, status } : p)));
  const open = (id: string) => navigate({ to: "/admin/projects/$projectId", params: { projectId: id } });
  return (
    <>
      <CrmHeading title="Projects" label="Add project" onAdd={() => navigate({ to: "/admin/projects/new" })} />
      <StatStrip
        items={[
          ["Total projects", String(projects.length)],
          ["Active", String(projects.filter((p) => p.status === "Active").length)],
          ["Completed", String(projects.filter((p) => p.status === "Completed").length)],
          ["Billed", money(projects.reduce((s, p) => s + billed(p.id), 0))],
        ]}
      />
      <Toolbar search={search} onSearch={setSearch} placeholder="Search projects">
        <Segmented label="Project view" value={view} options={["Board", "List"] as const} onChange={setView} />
      </Toolbar>
      {view === "Board" ? (
        <div className="project-board">
          {projectStatuses.map((status) => (
            <section
              key={status}
              className="project-column"
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => dragging && move(dragging, status)}
            >
              <header>
                <span>{status}</span>
                <span className="tag">{filtered.filter((p) => p.status === status).length}</span>
              </header>
              {filtered
                .filter((p) => p.status === status)
                .map((project) => (
                  <motion.article
                    layout
                    key={project.id}
                    className="project-tile"
                    draggable
                    onDragStart={() => setDragging(project.id)}
                    onDragEnd={() => setDragging(null)}
                  >
                    <button type="button" onClick={() => open(project.id)}>
                      <strong>{project.title}</strong>
                      <p>{clients.find((c) => c.id === project.clientId)?.name ?? "No client"}</p>
                    </button>
                    <div className="project-tile-meta">
                      <span>{project.details?.category ?? "Web applications"}</span>
                      <span>{money(billed(project.id))}</span>
                    </div>
                    <div className="project-progress">
                      <span style={{ width: status === "Completed" ? "100%" : status === "Active" ? "55%" : "12%" }} />
                    </div>
                    <label className="project-move">
                      <span className="sr-only">Move {project.title}</span>
                      <select value={project.status} onChange={(e) => move(project.id, e.target.value as CrmProject["status"])}>
                        {projectStatuses.map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </label>
                  </motion.article>
                ))}
            </section>
          ))}
        </div>
      ) : (
        <div className="crm-card records-table">
          <div className="table-scroll">
            <table className="crm-table">
              <thead><tr><th>Project</th><th>Client</th><th>Status</th><th>Billed</th><th /></tr></thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td><Button variant="link" onClick={() => open(p.id)}>{p.title}</Button></td>
                    <td>{clients.find((c) => c.id === p.clientId)?.name ?? "—"}</td>
                    <td><span className="tag">{p.status}</span></td>
                    <td>{money(billed(p.id))}</td>
                    <td><Button variant="studioIcon" aria-label={`Open ${p.title}`} onClick={() => open(p.id)}><ArrowUpRight /></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {!filtered.length && <p className="empty-state">No projects found.</p>}
    </>
  );
}

/* ---------------- Invoices ---------------- */
const invoiceTabs = ["All", "Draft", "Sent", "Paid", "Overdue"] as const;
export function InvoicesPage() {
  const { invoices, setInvoices, projects, clients } = useCrm();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<(typeof invoiceTabs)[number]>("All");
  const [openId, setOpenId] = useState<string | "new" | null>(null);
  const editing = invoices.find((i) => i.id === openId);
  const [lines, setLines] = useState<InvoiceLine[]>([]);
  const clientOf = (invoice: Invoice) =>
    clients.find((c) => c.id === projects.find((p) => p.id === invoice.projectId)?.clientId);
  const filtered = invoices.filter(
    (i) =>
      (tab === "All" || i.status === tab) &&
      `${i.id} ${projects.find((p) => p.id === i.projectId)?.title ?? ""}`.toLowerCase().includes(search.toLowerCase()),
  );
  const sum = (status?: Invoice["status"]) =>
    invoices.filter((i) => !status || i.status === status).reduce((s, i) => s + invoiceTotal(i), 0);
  const openDrawer = (id: string | "new") => {
    const invoice = invoices.find((i) => i.id === id);
    setLines(
      invoice?.lineItems?.length
        ? invoice.lineItems
        : [{ id: crypto.randomUUID(), description: "", quantity: 1, rate: invoice?.amount ?? 0 }],
    );
    setOpenId(id);
  };
  const lineTotal = lines.reduce((s, l) => s + l.quantity * l.rate, 0);
  const setStatus = (id: string, status: Invoice["status"]) =>
    setInvoices((current) => current.map((i) => (i.id === id ? { ...i, status } : i)));
  return (
    <>
      <CrmHeading title="Invoices" label="New invoice" onAdd={() => openDrawer("new")} />
      <StatStrip
        items={[
          ["Outstanding", money(sum("Sent") + sum("Overdue"))],
          ["Paid", money(sum("Paid"))],
          ["Overdue", money(sum("Overdue"))],
          ["Drafts", String(invoices.filter((i) => i.status === "Draft").length)],
        ]}
      />
      <Toolbar search={search} onSearch={setSearch} placeholder="Search invoices">
        <Segmented label="Invoice status" value={tab} options={invoiceTabs} onChange={setTab} />
        <Button
          variant="studioOutline"
          onClick={() =>
            downloadCsv("invoices.csv", [
              ["Invoice", "Project", "Client", "Issued", "Due", "Status", "Total"],
              ...filtered.map((i) => [i.id, projects.find((p) => p.id === i.projectId)?.title ?? "", clientOf(i)?.name ?? "", i.issued ?? "", i.due, i.status, invoiceTotal(i)]),
            ])
          }
        >
          <Download /> Export
        </Button>
      </Toolbar>
      <div className="crm-card records-table">
        <div className="table-scroll">
          <table className="crm-table">
            <thead><tr><th>Invoice</th><th>Client</th><th>Due</th><th>Status</th><th>Total</th><th>Actions</th></tr></thead>
            <tbody>
              {filtered.map((invoice) => (
                <tr key={invoice.id}>
                  <td><Button variant="link" onClick={() => openDrawer(invoice.id)}>{invoice.id}</Button></td>
                  <td>{clientOf(invoice)?.name ?? "—"}</td>
                  <td>{invoice.due || "—"}</td>
                  <td><span className={`status-chip status-${invoice.status.toLowerCase()}`}>{invoice.status}</span></td>
                  <td>{money(invoiceTotal(invoice))}</td>
                  <td className="row-actions">
                    <Button variant="studioIcon" aria-label={`Send ${invoice.id}`} title="Mark as sent" disabled={invoice.status !== "Draft"} onClick={() => setStatus(invoice.id, "Sent")}><Send /></Button>
                    <Button variant="studioIcon" aria-label={`Mark ${invoice.id} paid`} title="Mark as paid" disabled={invoice.status === "Paid"} onClick={() => setStatus(invoice.id, "Paid")}><Check /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && <p className="empty-state">No invoices here.</p>}
      </div>
      <Drawer
        open={openId !== null}
        title={editing ? editing.id : "New invoice"}
        subtitle={editing ? `${editing.status} · ${clientOf(editing)?.name ?? "No client"}` : "Build an invoice with line items"}
        onClose={() => setOpenId(null)}
      >
        <form
          key={openId ?? "none"}
          className="workspace-form"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const record: Invoice = {
              id: editing?.id ?? `INV-${String(invoices.length + 1).padStart(3, "0")}`,
              projectId: String(data.get("projectId")),
              issued: String(data.get("issued")),
              due: String(data.get("due")),
              status: (data.get("status") as Invoice["status"]) ?? "Draft",
              notes: String(data.get("notes")),
              currency: "USD",
              lineItems: lines.filter((l) => l.description || l.rate),
              amount: lineTotal,
            };
            setInvoices((current) =>
              editing ? current.map((i) => (i.id === editing.id ? record : i)) : [...current, record],
            );
            setOpenId(null);
          }}
        >
          <Field label="Project">
            <select name="projectId" required defaultValue={editing?.projectId ?? ""}>
              <option value="">Choose project</option>
              {projects.map((p) => <option value={p.id} key={p.id}>{p.title}</option>)}
            </select>
          </Field>
          <div className="form-columns">
            <Field label="Issued"><input type="date" name="issued" defaultValue={editing?.issued ?? today()} /></Field>
            <Field label="Due"><input type="date" name="due" required defaultValue={editing?.due} /></Field>
          </div>
          <Field label="Status">
            <select name="status" defaultValue={editing?.status ?? "Draft"}>
              {invoiceTabs.slice(1).map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <section className="line-items">
            <h3>Line items</h3>
            {lines.map((line, index) => (
              <div className="line-item" key={line.id}>
                <input aria-label={`Line ${index + 1} description`} placeholder="Description" value={line.description} onChange={(e) => setLines((ls) => ls.map((l) => (l.id === line.id ? { ...l, description: e.target.value } : l)))} />
                <input aria-label={`Line ${index + 1} quantity`} type="number" min="0" value={line.quantity} onChange={(e) => setLines((ls) => ls.map((l) => (l.id === line.id ? { ...l, quantity: Number(e.target.value) } : l)))} />
                <input aria-label={`Line ${index + 1} rate`} type="number" min="0" value={line.rate} onChange={(e) => setLines((ls) => ls.map((l) => (l.id === line.id ? { ...l, rate: Number(e.target.value) } : l)))} />
                <Button type="button" variant="studioIcon" aria-label={`Remove line ${index + 1}`} onClick={() => setLines((ls) => ls.filter((l) => l.id !== line.id))}><X /></Button>
              </div>
            ))}
            <Button type="button" variant="studioOutline" onClick={() => setLines((ls) => [...ls, { id: crypto.randomUUID(), description: "", quantity: 1, rate: 0 }])}>
              <Plus /> Add line
            </Button>
            <div className="line-total"><span>Total</span><strong>{money(lineTotal)}</strong></div>
          </section>
          <Field label="Notes / payment terms"><textarea name="notes" rows={3} defaultValue={editing?.notes} /></Field>
          <div className="drawer-actions">
            <Button type="submit" variant="studio"><Check /> Save invoice</Button>
            {editing && (
              <>
                <Button type="button" variant="studioOutline" onClick={() => window.print()}><Printer /> Print</Button>
                <Button type="button" variant="studioIcon" aria-label="Delete invoice" onClick={() => { setInvoices((c) => c.filter((i) => i.id !== editing.id)); setOpenId(null); }}><Trash2 /></Button>
              </>
            )}
          </div>
        </form>
      </Drawer>
    </>
  );
}

/* ---------------- Tasks ---------------- */
export function TasksPage() {
  const { tasks, setTasks } = useCrm();
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState<"All" | CrmTask["priority"]>("All");
  const [title, setTitle] = useState("");
  const filtered = useMemo(
    () =>
      tasks.filter(
        (t) => (priority === "All" || t.priority === priority) && t.title.toLowerCase().includes(search.toLowerCase()),
      ),
    [tasks, priority, search],
  );
  const update = (id: string, patch: Partial<CrmTask>) =>
    setTasks((current) => current.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  const done = tasks.filter((t) => t.status === "Done").length;
  return (
    <>
      <CrmHeading title="Tasks" />
      <StatStrip
        items={[
          ["Open tasks", String(tasks.length - done)],
          ["In progress", String(tasks.filter((t) => t.status === "In progress").length)],
          ["High priority", String(tasks.filter((t) => t.priority === "High" && t.status !== "Done").length)],
          ["Completion", `${tasks.length ? Math.round((done / tasks.length) * 100) : 0}%`],
        ]}
      />
      <form
        className="task-composer"
        onSubmit={(event) => {
          event.preventDefault();
          if (!title.trim()) return;
          setTasks((c) => [...c, { id: crypto.randomUUID(), title: title.trim(), due: today(), priority: "Medium", status: "To do", related: "General" }]);
          setTitle("");
        }}
      >
        <input aria-label="New task" placeholder="Add a task and press Enter…" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Button type="submit" variant="studio"><Plus /> Add task</Button>
      </form>
      <Toolbar search={search} onSearch={setSearch} placeholder="Search tasks">
        <Segmented label="Task priority" value={priority} options={["All", ...taskPriorities] as const} onChange={setPriority} />
      </Toolbar>
      <div className="project-board">
        {taskStatuses.map((status) => (
          <section className="project-column" key={status}>
            <header><span>{status}</span><span className="tag">{filtered.filter((t) => t.status === status).length}</span></header>
            <AnimatePresence>
              {filtered.filter((t) => t.status === status).map((task) => (
                <motion.article layout key={task.id} className={`project-tile task-tile priority-${task.priority.toLowerCase()}`} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
                  <label className="task-check">
                    <input type="checkbox" checked={task.status === "Done"} onChange={(e) => update(task.id, { status: e.target.checked ? "Done" : "To do" })} />
                    <strong>{task.title}</strong>
                  </label>
                  <div className="project-tile-meta">
                    <span className="status-chip">{task.priority}</span>
                    <input type="date" aria-label={`Due date for ${task.title}`} value={task.due} onChange={(e) => update(task.id, { due: e.target.value })} />
                  </div>
                  <div className="task-controls">
                    <select aria-label={`Status for ${task.title}`} value={task.status} onChange={(e) => update(task.id, { status: e.target.value as CrmTask["status"] })}>
                      {taskStatuses.map((s) => <option key={s}>{s}</option>)}
                    </select>
                    <select aria-label={`Priority for ${task.title}`} value={task.priority} onChange={(e) => update(task.id, { priority: e.target.value as CrmTask["priority"] })}>
                      {taskPriorities.map((s) => <option key={s}>{s}</option>)}
                    </select>
                    <Button variant="studioIcon" aria-label={`Delete ${task.title}`} onClick={() => setTasks((c) => c.filter((t) => t.id !== task.id))}><Trash2 /></Button>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </section>
        ))}
      </div>
    </>
  );
}
