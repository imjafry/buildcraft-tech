import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Plus, ArrowUpRight, Check, Eye, EyeOff, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useCrm } from "./crm-provider";
import { CrmHeading } from "./crm-dashboard";
import { Field } from "./contact-page";
import type { CrmProject, Invoice } from "@/data/crm";
import type { StudioReview } from "@/data/studio";
type RecordPage = "clients" | "projects" | "invoices";
export function RecordsPage({ kind }: { kind: RecordPage }) {
  const { clients, setClients, projects, setProjects, invoices, setInvoices } = useCrm();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const records =
    kind === "clients"
      ? clients.map((client) => ({
          id: client.id,
          name: client.name,
          detail: client.company,
          status: client.source,
        }))
      : kind === "projects"
        ? projects.map((project) => ({
            id: project.id,
            name: project.title,
            detail: clients.find((c) => c.id === project.clientId)?.name ?? "[Client]",
            status: project.status,
          }))
        : invoices.map((invoice) => ({
            id: invoice.id,
            name: invoice.id,
            detail: projects.find((p) => p.id === invoice.projectId)?.title ?? "[Project]",
            status: invoice.status,
          }));
  const record = records.find((item) => item.id === selected);
  const invoice = invoices.find((item) => item.id === selected);
  const title = kind[0]?.toUpperCase() + kind.slice(1);
  return (
    <>
      <CrmHeading
        title={title}
        onAdd={() => {
          if (kind === "projects") return void navigate({ to: "/admin/projects/new" });
          setSelected(null);
          setDialog(true);
        }}
        label={`Add ${kind.slice(0, -1)}`}
      />
      <div className="records-toolbar">
        <input
          aria-label={`Search ${kind}`}
          placeholder={`Search ${kind}…`}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <span>
          {records.length} {kind}
        </span>
      </div>
      <div className="crm-card records-table">
        <div className="table-scroll">
          <table className="crm-table">
            <thead>
              <tr>
                <th>{kind === "invoices" ? "Invoice" : "Name"}</th>
                <th>{kind === "clients" ? "Company" : "Client / project"}</th>
                <th>Status / source</th>
                <th>{kind === "invoices" ? "Amount" : "Details"}</th>
              </tr>
            </thead>
            <tbody>
              {records
                .filter((item) =>
                  (item.name + " " + item.detail).toLowerCase().includes(search.toLowerCase()),
                )
                .map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Button
                        variant="link"
                        onClick={() => {
                          if (kind === "projects")
                            return void navigate({ to: "/admin/projects/$projectId", params: { projectId: item.id } });
                          setSelected(item.id);
                          setDialog(true);
                        }}
                      >
                        {item.name}
                      </Button>
                    </td>
                    <td>{item.detail}</td>
                    <td>
                      <span className="tag">{item.status}</span>
                    </td>
                    <td>
                      {kind === "invoices" ? (
                        "$" + (invoices.find((i) => i.id === item.id)?.amount ?? 0).toLocaleString()
                      ) : (
                        <Button
                          variant="studioIcon"
                          aria-label={`Open ${item.name}`}
                          onClick={() => {
                            if (kind === "projects")
                              return void navigate({ to: "/admin/projects/$projectId", params: { projectId: item.id } });
                            setSelected(item.id);
                            setDialog(true);
                          }}
                        >
                          <ArrowUpRight />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {!records.length && <p className="empty-state">No {kind} yet.</p>}
      </div>
      <Dialog open={dialog && kind !== "projects"} onOpenChange={setDialog}>
        <DialogContent className="studio-dialog">
          <DialogTitle>{record?.name ?? `Add ${kind.slice(0, -1)}`}</DialogTitle>
          <DialogDescription>
            {selected ? "Details and related records" : "Frontend preview"}
          </DialogDescription>
          {selected ? (
            <div className="record-detail">
              <p>{record?.detail}</p>
              <span className="tag">{record?.status}</span>
              {kind === "clients" && (
                <>
                  <h3>Projects</h3>
                  {projects
                    .filter((p) => p.clientId === selected)
                    .map((p) => (
                      <p key={p.id}>
                        {p.title} · {p.status}
                      </p>
                    ))}
                  <Button variant="studioOutline" asChild>
                    <Link to="/admin/projects">
                      Manage projects
                      <ArrowUpRight />
                    </Link>
                  </Button>
                </>
              )}
              {kind === "projects" && (
                <>
                  <Field label="Project status">
                    <select
                      value={projects.find((p) => p.id === selected)?.status}
                      onChange={(event) =>
                        setProjects((current) =>
                          current.map((p) =>
                            p.id === selected
                              ? { ...p, status: event.target.value as CrmProject["status"] }
                              : p,
                          ),
                        )
                      }
                    >
                      {["Planning", "Active", "Completed"].map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  </Field>
                  <h3>Invoices</h3>
                  {invoices
                    .filter((i) => i.projectId === selected)
                    .map((i) => (
                      <p key={i.id}>
                        {i.id} · {i.status}
                      </p>
                    ))}
                  <Button variant="studioOutline" asChild>
                    <Link to="/admin/invoices">
                      Manage invoices
                      <ArrowUpRight />
                    </Link>
                  </Button>
                </>
              )}
              {kind === "invoices" && invoice && (
                <>
                  <strong className="invoice-total">${invoice.amount.toLocaleString()}</strong>
                  <Field label="Invoice status">
                    <select
                      value={invoice.status}
                      onChange={(event) =>
                        setInvoices((current) =>
                          current.map((i) =>
                            i.id === selected
                              ? { ...i, status: event.target.value as Invoice["status"] }
                              : i,
                          ),
                        )
                      }
                    >
                      {["Draft", "Sent", "Paid", "Overdue"].map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  </Field>
                  <p>Due: {invoice.due || "[Date]"}</p>
                  <p>
                    {invoice.status === "Paid"
                      ? "Payment recorded in preview."
                      : "No payment recorded."}
                  </p>
                  <Button
                    variant="studio"
                    disabled={invoice.status === "Paid"}
                    onClick={() =>
                      setInvoices((current) =>
                        current.map((i) => (i.id === selected ? { ...i, status: "Paid" } : i)),
                      )
                    }
                  >
                    <Check />
                    Mark as paid
                  </Button>
                </>
              )}
            </div>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                const id = crypto.randomUUID();
                if (kind === "clients")
                  setClients((current) => [
                    ...current,
                    {
                      id,
                      name: String(data.get("name")),
                      company: String(data.get("company")),
                      email: String(data.get("email")),
                      source: "Website",
                    },
                  ]);
                if (kind === "projects")
                  setProjects((current) => [
                    ...current,
                    {
                      id,
                      title: String(data.get("name")),
                      clientId: String(data.get("clientId")),
                      status: "Planning",
                    },
                  ]);
                if (kind === "invoices")
                  setInvoices((current) => [
                    ...current,
                    {
                      id: `INV-${String(invoices.length + 1).padStart(3, "0")}`,
                      projectId: String(data.get("projectId")),
                      amount: Number(data.get("amount")),
                      status: "Draft",
                      due: String(data.get("due")),
                    },
                  ]);
                setDialog(false);
              }}
            >
              {kind !== "invoices" && (
                <Field label="Name">
                  <input name="name" required />
                </Field>
              )}
              {kind === "clients" && (
                <>
                  <Field label="Company">
                    <input name="company" />
                  </Field>
                  <Field label="Email">
                    <input name="email" type="email" required />
                  </Field>
                </>
              )}
              {kind === "projects" && (
                <Field label="Client">
                  <select name="clientId" required>
                    <option value="">Choose client</option>
                    {clients.map((client) => (
                      <option value={client.id} key={client.id}>
                        {client.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              {kind === "invoices" && (
                <>
                  <Field label="Project">
                    <select name="projectId" required>
                      <option value="">Choose project</option>
                      {projects.map((project) => (
                        <option value={project.id} key={project.id}>
                          {project.title}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Amount ($)">
                    <input type="number" min="0" name="amount" required />
                  </Field>
                  <Field label="Due date">
                    <input type="date" name="due" required />
                  </Field>
                </>
              )}
              <Button variant="studio" type="submit">
                <Plus />
                Create {kind.slice(0, -1)}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
export function AdminReviewsPage() {
  const { reviews, setReviews } = useCrm();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StudioReview | null>(null);
  const update = (id: string, patch: Partial<StudioReview>) =>
    setReviews((current) =>
      current.map((review) => (review.id === id ? { ...review, ...patch } : review)),
    );
  return (
    <>
      <CrmHeading
        title="Reviews"
        label="Add review"
        onAdd={() => {
          setEditing(null);
          setOpen(true);
        }}
      />
      <div className="admin-review-grid">
        {reviews.map((review) => (
          <article className="review-card" key={review.id}>
            <span className="stars">{"★".repeat(review.rating)}</span>
            <blockquote>“{review.quote}”</blockquote>
            <strong>{review.name}</strong>
            <p>
              {review.role} · {review.company}
            </p>
            <div className="review-actions">
              <Button
                variant="studioOutline"
                onClick={() => {
                  setEditing(review);
                  setOpen(true);
                }}
              >
                Edit
              </Button>
              <Button
                variant="studioIcon"
                aria-label={review.published ? "Hide review" : "Publish review"}
                title={review.published ? "Hide review" : "Publish review"}
                onClick={() => update(review.id, { published: !review.published })}
              >
                {review.published ? <Eye /> : <EyeOff />}
              </Button>
              <Button
                variant="studioIcon"
                className={review.featured ? "featured-review" : ""}
                aria-label={review.featured ? "Unfeature review" : "Feature review"}
                title={review.featured ? "Unfeature review" : "Feature review"}
                onClick={() => update(review.id, { featured: !review.featured })}
              >
                <Star />
              </Button>
            </div>
          </article>
        ))}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="studio-dialog">
          <DialogTitle>{editing ? "Edit review" : "Add review"}</DialogTitle>
          <DialogDescription>
            Published and featured reviews appear on the home page during this preview.
          </DialogDescription>
          <form
            key={editing?.id ?? "new"}
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const review: StudioReview = {
                id: editing?.id ?? crypto.randomUUID(),
                name: String(data.get("name")),
                role: String(data.get("role")),
                company: String(data.get("company")),
                quote: String(data.get("quote")),
                rating: Number(data.get("rating")),
                source: String(data.get("source")),
                published: editing?.published ?? true,
                featured: editing?.featured ?? true,
              };
              if (editing) update(editing.id, review);
              else setReviews((current) => [...current, review]);
              setOpen(false);
            }}
          >
            <Field label="Client name">
              <input name="name" defaultValue={editing?.name} required />
            </Field>
            <div className="form-columns">
              <Field label="Role">
                <input name="role" defaultValue={editing?.role} />
              </Field>
              <Field label="Company">
                <input name="company" defaultValue={editing?.company} />
              </Field>
            </div>
            <Field label="Quote">
              <textarea name="quote" rows={4} defaultValue={editing?.quote} required />
            </Field>
            <div className="form-columns">
              <Field label="Rating">
                <select name="rating" defaultValue={editing?.rating ?? 5}>
                  {[5, 4, 3, 2, 1].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </Field>
              <Field label="Source">
                <input name="source" defaultValue={editing?.source ?? "Upwork"} />
              </Field>
            </div>
            <Button type="submit" variant="studio">
              Save review
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
export function SettingsPage() {
  const [tab, setTab] = useState("Profile");
  const [saved, setSaved] = useState(false);
  return (
    <>
      <CrmHeading title="Settings" />
      <div className="filter-tabs">
        {["Profile", "Notifications", "Email templates", "Integrations"].map((value) => (
          <Button
            variant={tab === value ? "studio" : "studioOutline"}
            key={value}
            onClick={() => {
              setTab(value);
              setSaved(false);
            }}
          >
            {value}
          </Button>
        ))}
      </div>
      <div className="settings-panel crm-card">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSaved(true);
          }}
        >
          {tab === "Profile" && (
            <>
              <h2>Studio profile</h2>
              <Field label="Owner">
                <input defaultValue="Jafry Mondol Deep" />
              </Field>
              <Field label="Company">
                <input defaultValue="[COMPANY]" />
              </Field>
              <Field label="Contact email">
                <input placeholder="[YOUR EMAIL]" type="email" />
              </Field>
              <Field label="Location">
                <input defaultValue="Dhaka, Bangladesh" />
              </Field>
            </>
          )}
          {tab === "Notifications" && (
            <>
              <h2>Notification preferences</h2>
              {[
                "New inquiry alerts",
                "Follow-up reminders",
                "Invoice reminders",
                "Weekly summary",
              ].map((label) => (
                <label className="task-row" key={label}>
                  <input type="checkbox" defaultChecked />
                  {label}
                </label>
              ))}
            </>
          )}
          {tab === "Email templates" && (
            <>
              <h2>Inquiry auto-reply</h2>
              <Field label="Subject">
                <input defaultValue="Thanks for your project inquiry" />
              </Field>
              <Field label="Message">
                <textarea rows={8} defaultValue="[Your auto-reply message]" />
              </Field>
            </>
          )}
          {tab === "Integrations" ? (
            <>
              <h2>Integrations</h2>
              {["Lovable Cloud", "Resend", "Cal.com / Calendly", "Slack / Telegram"].map(
                (service) => (
                  <div className="integration-row" key={service}>
                    <strong>{service}</strong>
                    <span className="tag">Not connected</span>
                  </div>
                ),
              )}
              <p className="preview-note">
                Connections will be added later. No keys are needed for this frontend preview.
              </p>
            </>
          ) : (
            <>
              <Button type="submit" variant="studio">
                Save preview
              </Button>
              {saved && (
                <p role="status" className="text-primary">
                  Preview updated. Changes are not saved permanently.
                </p>
              )}
            </>
          )}
        </form>
      </div>
    </>
  );
}
