import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Counter, Reveal } from "./motion";
import { dashboardRevenue } from "@/data/crm";
import { Link } from "@tanstack/react-router";
import { useCrm } from "./crm-provider";
import { LeadDialog } from "./lead-dialog";
export function CrmHeading({
  title,
  onAdd,
  label = "Add lead",
}: {
  title: string;
  onAdd?: () => void;
  label?: string;
}) {
  return (
    <div className="crm-heading">
      <h1>
        {title}
        <span>●</span>
      </h1>
      {onAdd && (
        <Button variant="studio" onClick={onAdd}>
          <Plus />
          {label}
        </Button>
      )}
    </div>
  );
}
export function Kpis({ pipeline = false }: { pipeline?: boolean }) {
  const { leads, projects, invoices } = useCrm();
  const added = leads.filter((lead) => !lead.placeholder);
  const value = added.reduce((sum, lead) => sum + lead.value, 0);
  const data = pipeline
    ? [
        ["New leads / month", added.length ? String(added.length) : "[00]"],
        ["Conversion rate", "[00]%"],
        ["Pipeline value", value ? `$${value.toLocaleString()}` : "$[0,000]"],
        ["Follow-ups due", "[00]"],
      ]
    : [
        [
          "Revenue (MTD)",
          invoices.some((i) => i.status === "Paid")
            ? "$" +
              invoices
                .filter((i) => i.status === "Paid")
                .reduce((sum, i) => sum + i.amount, 0)
                .toLocaleString()
            : "$[0,000]",
        ],
        ["New leads", added.length ? String(added.length) : "[00]"],
        [
          "Active projects",
          projects.some((p) => !p.title.startsWith("["))
            ? String(projects.filter((p) => p.status === "Active").length)
            : "[00]",
        ],
        ["Win rate", "[00]%"],
      ];
  return (
    <div className="kpi-grid">
      {data.map(([label, value], index) => (
        <Reveal className={`kpi-card kpi-${index}`} key={label}>
          <p>{label}</p>
          <Counter value={value ?? ""} />
          <div className={`kpi-progress progress-${index}`} />
        </Reveal>
      ))}
    </div>
  );
}
export function DashboardPage() {
  const [add, setAdd] = useState(false);
  const reduced = useReducedMotion();
  const { leads, tasks, setTasks } = useCrm();
  return (
    <>
      <CrmHeading title="Dashboard" onAdd={() => setAdd(true)} label="New lead" />
      <Kpis />
      <div className="dashboard-charts">
        <Reveal className="crm-card revenue-card">
          <div className="card-heading">
            <h2>Revenue</h2>
            <span className="tag">2026</span>
          </div>
          <div
            className="revenue-chart"
            role="img"
            aria-label="Illustrative 12-month revenue chart"
          >
            <div className="revenue-bars">
              {dashboardRevenue.map((height, index) => (
                <div key={index}>
                  <motion.span
                    className={`revenue-bar bar-${index}`}
                    initial={reduced ? false : { scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ delay: index * 0.06, duration: 0.7 }}
                  />
                  <small>{"JFMAMJJASOND"[index]}</small>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
        <Reveal className="crm-card source-card">
          <h2>Lead sources</h2>
          <div
            className="source-donut"
            role="img"
            aria-label="Illustrative sources: Upwork 45%, Website 25%, LinkedIn 20%, Referral 10%"
          />
          <p>
            Upwork [45%] · Website [25%]
            <br />
            LinkedIn [20%] · Referral [10%]
          </p>
        </Reveal>
      </div>
      <div className="dashboard-bottom">
        <Reveal className="crm-card activity-card">
          <h2>Recent activity</h2>
          {[
            {
              text: `${leads.filter((l) => !l.placeholder).at(-1)?.name ?? "[Lead name]"} moved to Proposal Sent`,
              time: "2 min ago",
            },
            { text: "New lead from Upwork: [Lead name]", time: "1 hr ago" },
            { text: "Invoice #[000] paid by [Client]", time: "Yesterday" },
            { text: "Follow-up due: [Lead name]", time: "Today" },
          ].map((item) => (
            <div className="activity-item" key={item.text}>
              <span className="status-dot" />
              <div>
                <strong>{item.text}</strong>
                <p>{item.time}</p>
              </div>
            </div>
          ))}
        </Reveal>
        <Reveal className="crm-card tasks-card">
          <h2>Tasks today</h2>
          {tasks.filter((t) => t.status !== "Done").slice(0, 5).map((task) => (
            <label key={task.id}>
              <input
                type="checkbox"
                checked={false}
                onChange={() =>
                  setTasks((current) =>
                    current.map((t) => (t.id === task.id ? { ...t, status: "Done" } : t)),
                  )
                }
              />
              <span>{task.title}</span>
            </label>
          ))}
          {!tasks.some((t) => t.status !== "Done") && <p>All caught up.</p>}
          <Link to="/admin/tasks" className="card-link">View all tasks →</Link>
        </Reveal>
      </div>
      <LeadDialog open={add} onOpenChange={setAdd} />
    </>
  );
}
