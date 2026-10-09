import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, X, Plus, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { leadStages, leadSources, type Lead, type LeadStage } from "@/data/crm";
import { exportLeadsCsv, leadToClient, moveLead } from "@/lib/crm-logic";
import { useCrm } from "./crm-provider";
import { CrmHeading, Kpis } from "./crm-dashboard";
import { LeadDialog } from "./lead-dialog";
import { Field } from "./contact-page";
export function LeadDetail({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const { setLeads, clients, setClients } = useCrm();
  const [task, setTask] = useState("");
  const [tag, setTag] = useState("");
  const update = (patch: Partial<Lead>) =>
    setLeads((current) =>
      current.map((item) => (item.id === lead.id ? { ...item, ...patch } : item)),
    );
  const converted = clients.some((client) => client.id === `client-${lead.id}`);
  return (
    <aside className="lead-detail crm-card" aria-label="Lead details">
      <div className="lead-detail-heading">
        <div>
          <h2>{lead.name}</h2>
          <p>
            {lead.company || "[Company]"} · {lead.email}
          </p>
        </div>
        <Button variant="studioIcon" onClick={onClose} aria-label="Close lead details">
          <X />
        </Button>
      </div>
      <Field label="Stage">
        <select
          aria-label="Lead stage"
          value={lead.stage}
          onChange={(event) =>
            setLeads((current) => moveLead(current, lead.id, event.target.value as LeadStage))
          }
        >
          {leadStages.map((stage) => (
            <option key={stage}>{stage}</option>
          ))}
        </select>
      </Field>
      <div className="lead-detail-metrics">
        <Field label="Deal value">
          <input
            aria-label="Deal value"
            type="number"
            min="0"
            value={lead.value}
            onChange={(event) => update({ value: Number(event.target.value), placeholder: false })}
          />
        </Field>
        <Field label="Probability (%)">
          <input
            type="number"
            min="0"
            max="100"
            value={lead.probability}
            onChange={(event) =>
              update({ probability: Math.min(100, Math.max(0, Number(event.target.value))) })
            }
          />
        </Field>
      </div>
      <Field label="Notes">
        <textarea
          rows={3}
          aria-label="Lead notes"
          value={lead.notes}
          onChange={(event) => update({ notes: event.target.value })}
        />
      </Field>
      <h3>Activity</h3>
      <ol className="lead-timeline">
        {[...lead.activities].reverse().map((activity, index) => (
          <li key={`${index}-${activity}`}>
            <span className="status-dot" />
            <div>
              {activity}
              <small>[Date]</small>
            </div>
          </li>
        ))}
      </ol>
      <div className="lead-convert">
        {converted ? (
          <Button variant="studioOutline" asChild>
            <Link to="/admin/clients">View client</Link>
          </Button>
        ) : (
          <Button
            variant="studio"
            onClick={() => {
              setClients((current) => [...current, leadToClient(lead)]);
              setLeads((current) => moveLead(current, lead.id, "Won"));
            }}
          >
            Convert to client
          </Button>
        )}
      </div>
      <details className="lead-extra">
        <summary>Tasks, reminders & files</summary>
        <Field label="Follow-up date">
          <input
            type="date"
            value={lead.followUp}
            onChange={(event) => update({ followUp: event.target.value })}
          />
        </Field>
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!task.trim()) return;
            update({
              tasks: [...lead.tasks, { id: crypto.randomUUID(), text: task, done: false }],
            });
            setTask("");
          }}
        >
          <input
            aria-label="New task"
            placeholder="Add a task…"
            value={task}
            onChange={(event) => setTask(event.target.value)}
          />
          <Button type="submit" variant="studioIcon" aria-label="Add task">
            <Plus />
          </Button>
        </form>
        {lead.tasks.map((item) => (
          <label className="task-row" key={item.id}>
            <input
              type="checkbox"
              checked={item.done}
              onChange={(event) =>
                update({
                  tasks: lead.tasks.map((t) =>
                    t.id === item.id ? { ...t, done: event.target.checked } : t,
                  ),
                })
              }
            />
            {item.text}
          </label>
        ))}
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!tag.trim()) return;
            update({ tags: [...new Set([...lead.tags, tag])] });
            setTag("");
          }}
        >
          <input
            placeholder="Add a tag…"
            aria-label="New tag"
            value={tag}
            onChange={(event) => setTag(event.target.value)}
          />
          <Button variant="studioIcon" aria-label="Add tag">
            <Plus />
          </Button>
        </form>
        <div className="tech-chips">
          {lead.tags.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
        <Field label="Attachments">
          <span className="file-input">
            <Paperclip size={14} />
            <input
              type="file"
              multiple
              onChange={(event) =>
                update({
                  attachments: [
                    ...lead.attachments,
                    ...Array.from(event.target.files ?? []).map((file) => file.name),
                  ],
                })
              }
            />
          </span>
        </Field>
        {lead.attachments.map((name, index) => (
          <p key={`${name}-${index}`} className="file-name">
            {name}
          </p>
        ))}
      </details>
    </aside>
  );
}
export function LeadsPage() {
  const { leads } = useCrm();
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("All stages");
  const [source, setSource] = useState("All sources");
  const [selected, setSelected] = useState<string | null>(null);
  const [add, setAdd] = useState(false);
  const filtered = leads.filter(
    (lead) =>
      (lead.name + " " + lead.email + " " + lead.company)
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (stage === "All stages" || lead.stage === stage) &&
      (source === "All sources" || lead.source === source),
  );
  const detail = leads.find((lead) => lead.id === selected);
  const exportCsv = () => {
    const url = URL.createObjectURL(
      new Blob([exportLeadsCsv(filtered)], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "leads.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <CrmHeading title="Leads" onAdd={() => setAdd(true)} />
      <div className={`leads-layout ${detail ? "with-detail" : ""}`}>
        <div className="leads-table-container crm-card">
          <div className="table-toolbar">
            <input
              placeholder="Search leads…"
              aria-label="Search leads"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select
              aria-label="Filter by stage"
              value={stage}
              onChange={(event) => setStage(event.target.value)}
            >
              <option>All stages</option>
              {leadStages.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <select
              aria-label="Filter by source"
              value={source}
              onChange={(event) => setSource(event.target.value)}
            >
              <option>All sources</option>
              {leadSources.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <Button variant="studioOutline" onClick={exportCsv}>
              <Download />
              Export CSV
            </Button>
          </div>
          <div className="table-scroll">
            <table className="crm-table">
              <thead>
                <tr>
                  {["Name", "Source", "Stage", "Value", "Follow-up"].map((label) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((lead) => (
                  <tr
                    key={lead.id}
                    className={selected === lead.id ? "selected-row" : ""}
                    onClick={() => setSelected(lead.id)}
                  >
                    <td>
                      <Button variant="link" onClick={() => setSelected(lead.id)}>
                        {lead.name}
                      </Button>
                      <small>{lead.email}</small>
                    </td>
                    <td>{lead.source}</td>
                    <td>
                      <span
                        className={`tag ${lead.stage === "Won" || lead.stage === "Proposal Sent" ? "tag-lime" : ""}`}
                      >
                        {lead.stage}
                      </span>
                    </td>
                    <td>{lead.placeholder ? "$[0,000]" : "$" + lead.value.toLocaleString()}</td>
                    <td>{lead.followUp || "[Oct 00]"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!filtered.length && <p className="empty-state">No leads match your filters.</p>}
        </div>
        {detail && <LeadDetail lead={detail} onClose={() => setSelected(null)} />}
      </div>
      <LeadDialog open={add} onOpenChange={setAdd} />
    </>
  );
}
export function PipelinePage() {
  const { leads, setLeads } = useCrm();
  const [add, setAdd] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const detail = leads.find((lead) => lead.id === selected);
  return (
    <>
      <CrmHeading title="Pipeline" onAdd={() => setAdd(true)} />
      <Kpis pipeline />
      <div className="kanban-scroll">
        <div className="kanban-board">
          {leadStages.map((stage) => (
            <section
              className={`kanban-column ${stage === "Won" ? "won-column" : ""}`}
              key={stage}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const id = event.dataTransfer.getData("text/plain") || dragged;
                if (id) setLeads((current) => moveLead(current, id, stage));
                setDragged(null);
              }}
              aria-label={`${stage} column`}
            >
              <h2>
                {stage}
                <span>{leads.filter((lead) => lead.stage === stage).length}</span>
              </h2>
              {leads
                .filter((lead) => lead.stage === stage)
                .map((lead) => (
                  <div
                    className="kanban-card"
                    draggable
                    key={lead.id}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", lead.id);
                      setDragged(lead.id);
                    }}
                  >
                    <Button variant="link" onClick={() => setSelected(lead.id)}>
                      {lead.name}
                    </Button>
                    <p>
                      {lead.source.toUpperCase()} ·{" "}
                      {lead.placeholder ? "$[0,000]" : "$" + lead.value.toLocaleString()}
                    </p>
                    <select
                      aria-label={`Move ${lead.name} to stage`}
                      value={lead.stage}
                      onChange={(event) =>
                        setLeads((current) =>
                          moveLead(current, lead.id, event.target.value as LeadStage),
                        )
                      }
                    >
                      {leadStages.map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                  </div>
                ))}
              {!leads.some((lead) => lead.stage === stage) && (
                <span className="kanban-empty">—</span>
              )}
            </section>
          ))}
        </div>
      </div>
      {detail && (
        <div className="pipeline-detail">
          <LeadDetail lead={detail} onClose={() => setSelected(null)} />
        </div>
      )}
      <LeadDialog open={add} onOpenChange={setAdd} />
    </>
  );
}
