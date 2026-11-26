import { useState, type DragEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Row } from "@/lib/supabase/database.types";
import { db, friendlyError } from "./session";
import { ErrorNote, PageHeader, SkeletonRows, fmtDate, fmtMoney } from "./ui";
import { leadStages } from "./resources";

/** Kanban view of leads by stage. Drag a card (or use its stage menu) to move it. */
export function PipelinePage() {
  const qc = useQueryClient();
  const [over, setOver] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["leads", "pipeline"],
    queryFn: async () => {
      const { data: rows, error: e } = await db()
        .from("leads")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(500);
      if (e) throw new Error(friendlyError(e));
      return rows;
    },
  });
  const move = async (lead: Row<"leads">, stage: string) => {
    if (lead.stage === stage) return;
    qc.setQueryData<Row<"leads">[]>(["leads", "pipeline"], (rows) =>
      rows?.map((r) => (r.id === lead.id ? { ...r, stage: stage as Row<"leads">["stage"] } : r)),
    );
    const { error: e } = await db()
      .from("leads")
      .update({
        stage: stage as Row<"leads">["stage"],
        activities: [
          ...lead.activities,
          `Moved to ${stage} on ${new Date().toISOString().slice(0, 10)}`,
        ],
      })
      .eq("id", lead.id);
    if (e) toast.error(friendlyError(e));
    else toast.success(`${lead.name} → ${stage}`);
    void qc.invalidateQueries({ queryKey: ["leads"] });
    void qc.invalidateQueries({ queryKey: ["dashboard"] });
  };
  const onDrop = (e: DragEvent, stage: string) => {
    e.preventDefault();
    setOver(null);
    const id = e.dataTransfer.getData("text/plain");
    const lead = data?.find((l) => l.id === id);
    if (lead) void move(lead, stage);
  };
  return (
    <>
      <PageHeader
        title="Pipeline"
        description="Leads by stage. Drag cards between columns or use the stage menu on each card."
      />
      {isLoading ? (
        <SkeletonRows />
      ) : error ? (
        <ErrorNote error={(error as Error).message} />
      ) : (
        <div className="ad-board">
          {leadStages.map((stage) => {
            const cards = (data ?? []).filter((l) => l.stage === stage);
            const value = cards.reduce((s, l) => s + Number(l.value), 0);
            return (
              <section
                key={stage}
                className="ad-column"
                data-over={over === stage || undefined}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(stage);
                }}
                onDragLeave={() => setOver(null)}
                onDrop={(e) => onDrop(e, stage)}
                aria-label={`${stage}: ${cards.length} leads`}
              >
                <header>
                  <h2>{stage}</h2>
                  <span>
                    {cards.length}
                    {value ? ` · ${fmtMoney(value)}` : ""}
                  </span>
                </header>
                <ul>
                  {cards.map((l) => (
                    <li
                      key={l.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", l.id)}
                      className="ad-card-mini"
                    >
                      <Link to="/admin/leads" search={{ edit: l.id }} className="ad-link">
                        <strong>{l.name}</strong>
                      </Link>
                      <small>{l.company || l.email}</small>
                      <small>
                        {l.service || l.source}
                        {l.follow_up ? ` · follow up ${fmtDate(l.follow_up)}` : ""}
                      </small>
                      <label>
                        <span className="sr-only">Stage for {l.name}</span>
                        <select value={l.stage} onChange={(e) => void move(l, e.target.value)}>
                          {leadStages.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                    </li>
                  ))}
                  {!cards.length && <li className="ad-muted ad-small">No leads</li>}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
