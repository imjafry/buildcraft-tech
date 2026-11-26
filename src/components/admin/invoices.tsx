import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Plus, Printer, Trash2 } from "lucide-react";
import type { Row } from "@/lib/supabase/database.types";
import { db, friendlyError } from "./session";
import {
  Badge,
  Confirm,
  EmptyState,
  ErrorNote,
  PageHeader,
  Sheet,
  SkeletonRows,
  Spinner,
  fmtDate,
  fmtMoney,
} from "./ui";

type Invoice = Row<"invoices">;
type Item = { id?: string; description: string; quantity: number; rate: number };
const statuses = ["Draft", "Sent", "Paid", "Overdue"] as const;
const tone = { Draft: "muted", Sent: "info", Paid: "lime", Overdue: "warn" } as const;

function useInvoices(status: string) {
  return useQuery({
    queryKey: ["invoices", "list", status],
    queryFn: async () => {
      const s = db();
      let q = s.from("invoices").select("*").order("created_at", { ascending: false });
      if (status) q = q.eq("status", status as Invoice["status"]);
      const [inv, pay, proj] = await Promise.all([
        q,
        s.from("payments").select("invoice_id,amount"),
        s.from("projects").select("id,title"),
      ]);
      if (inv.error) throw new Error(friendlyError(inv.error));
      const paid = new Map<string, number>();
      for (const p of pay.data ?? [])
        paid.set(p.invoice_id, (paid.get(p.invoice_id) ?? 0) + Number(p.amount));
      return { invoices: inv.data, paid, projects: proj.data ?? [] };
    },
  });
}

export function InvoicesPage() {
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<Invoice | "new" | null>(null);
  const { data, isLoading, error } = useInvoices(status);
  const totals = (data?.invoices ?? []).reduce(
    (acc, i) => ({
      billed: acc.billed + Number(i.amount),
      paid: acc.paid + (data?.paid.get(i.id) ?? 0),
    }),
    { billed: 0, paid: 0 },
  );
  return (
    <>
      <PageHeader
        title="Invoices"
        description="An invoice counts as paid only when recorded payments cover its total."
        actions={
          <button type="button" className="ad-btn ad-btn-primary" onClick={() => setEditing("new")}>
            <Plus /> New invoice
          </button>
        }
      />
      <div className="ad-toolbar">
        <div className="ad-segmented" role="tablist" aria-label="Status">
          {["", ...statuses].map((s) => (
            <button
              key={s || "all"}
              type="button"
              role="tab"
              aria-selected={status === s}
              onClick={() => setStatus(s)}
            >
              {s || "All"}
            </button>
          ))}
        </div>
        <span className="ad-muted">
          Billed {fmtMoney(totals.billed)} · received {fmtMoney(totals.paid)}
        </span>
      </div>
      {isLoading ? (
        <SkeletonRows />
      ) : error ? (
        <ErrorNote error={(error as Error).message} />
      ) : !data?.invoices.length ? (
        <EmptyState
          title="No invoices"
          body="Create an invoice for a client project."
          action={
            <button
              type="button"
              className="ad-btn ad-btn-primary"
              onClick={() => setEditing("new")}
            >
              <Plus /> New invoice
            </button>
          }
        />
      ) : (
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Project</th>
                <th>Status</th>
                <th>Total</th>
                <th>Received</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              {data.invoices.map((i) => (
                <tr key={i.id}>
                  <td>
                    <button type="button" className="ad-link" onClick={() => setEditing(i)}>
                      <strong>{i.number || "No number"}</strong>
                      <small>Issued {fmtDate(i.issued)}</small>
                    </button>
                  </td>
                  <td>{data.projects.find((p) => p.id === i.project_id)?.title ?? "—"}</td>
                  <td>
                    <Badge tone={tone[i.status]}>{i.status}</Badge>
                  </td>
                  <td>{fmtMoney(Number(i.amount), i.currency)}</td>
                  <td>{fmtMoney(data.paid.get(i.id) ?? 0, i.currency)}</td>
                  <td>{fmtDate(i.due)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <InvoiceSheet
          invoice={editing === "new" ? null : editing}
          projects={data?.projects ?? []}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function InvoiceSheet({
  invoice,
  projects,
  onClose,
}: {
  invoice: Invoice | null;
  projects: { id: string; title: string }[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    number: invoice?.number ?? `INV-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
    project_id: invoice?.project_id ?? "",
    status: invoice?.status ?? "Draft",
    issued: invoice?.issued ?? new Date().toISOString().slice(0, 10),
    due: invoice?.due ?? "",
    currency: invoice?.currency ?? "USD",
    notes: invoice?.notes ?? "",
  });
  const [items, setItems] = useState<Item[]>([{ description: "", quantity: 1, rate: 0 }]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const payments = useQuery({
    queryKey: ["payments", invoice?.id],
    enabled: Boolean(invoice),
    queryFn: async () => {
      const { data, error: e } = await db()
        .from("payments")
        .select("*")
        .eq("invoice_id", invoice!.id)
        .order("paid_at");
      if (e) throw e;
      return data;
    },
  });
  useEffect(() => {
    if (!invoice) return;
    void db()
      .from("invoice_items")
      .select("*")
      .eq("invoice_id", invoice.id)
      .order("position")
      .then(({ data }) => {
        if (data?.length)
          setItems(
            data.map((d) => ({
              id: d.id,
              description: d.description,
              quantity: Number(d.quantity),
              rate: Number(d.rate),
            })),
          );
        else setItems([{ description: "Project work", quantity: 1, rate: Number(invoice.amount) }]);
      });
  }, [invoice?.id]);
  const total = items.reduce((s, i) => s + Number(i.quantity || 0) * Number(i.rate || 0), 0);
  const received = (payments.data ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["invoices"] });
    void qc.invalidateQueries({ queryKey: ["payments"] });
    void qc.invalidateQueries({ queryKey: ["dashboard"] });
  };
  const save = async () => {
    setError("");
    if (!form.project_id) return setError("Choose the project this invoice belongs to.");
    if (items.some((i) => !i.description.trim()))
      return setError("Every line item needs a description.");
    if (form.status === "Paid" && received < total)
      return setError(
        `Record payments covering ${fmtMoney(total, form.currency)} before marking it paid.`,
      );
    setBusy(true);
    const s = db();
    const row = {
      number: form.number.trim() || null,
      project_id: form.project_id,
      status: form.status,
      issued: form.issued || null,
      due: form.due || null,
      currency: form.currency,
      notes: form.notes,
      amount: total,
    };
    const res = invoice
      ? await s.from("invoices").update(row).eq("id", invoice.id).select().single()
      : await s.from("invoices").insert(row).select().single();
    if (res.error || !res.data) {
      setBusy(false);
      return setError(friendlyError(res.error));
    }
    const id = res.data.id;
    const del = await s.from("invoice_items").delete().eq("invoice_id", id);
    const ins = await s.from("invoice_items").insert(
      items.map((i, n) => ({
        invoice_id: id,
        description: i.description.trim(),
        quantity: Number(i.quantity),
        rate: Number(i.rate),
        position: n,
      })),
    );
    setBusy(false);
    if (del.error || ins.error) return setError(friendlyError(del.error ?? ins.error));
    toast.success(invoice ? "Invoice saved" : "Invoice created");
    refresh();
    onClose();
  };
  const [payment, setPayment] = useState({
    amount: "",
    paid_at: new Date().toISOString().slice(0, 10),
    method: "",
    reference: "",
  });
  const addPayment = async () => {
    if (!invoice) return;
    const amount = Number(payment.amount);
    if (!(amount > 0)) return void toast.error("Enter the amount received.");
    const { error: e } = await db().from("payments").insert({
      invoice_id: invoice.id,
      amount,
      paid_at: payment.paid_at,
      method: payment.method,
      reference: payment.reference,
    });
    if (e) return void toast.error(friendlyError(e));
    toast.success("Payment recorded");
    setPayment({ ...payment, amount: "", reference: "" });
    refresh();
  };
  const remove = async () => {
    if (!invoice) return;
    const { error: e } = await db().from("invoices").delete().eq("id", invoice.id);
    if (e) return void toast.error(friendlyError(e));
    toast.success("Invoice deleted");
    refresh();
    onClose();
  };
  return (
    <Sheet
      open
      wide
      onOpenChange={(o) => !o && onClose()}
      title={invoice ? `Invoice ${invoice.number ?? ""}` : "New invoice"}
      footer={
        <>
          {invoice && (
            <Confirm
              trigger={
                <button type="button" className="ad-btn ad-btn-danger">
                  <Trash2 /> Delete
                </button>
              }
              title="Delete this invoice?"
              body="The invoice, its line items and recorded payments are removed permanently."
              onConfirm={remove}
            />
          )}
          {invoice && (
            <button type="button" className="ad-btn" onClick={() => window.print()}>
              <Printer /> Print
            </button>
          )}
          <span className="ad-spacer" />
          <button type="button" className="ad-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="ad-btn ad-btn-primary"
            onClick={() => void save()}
            disabled={busy}
          >
            {busy ? <Spinner /> : <Check />} Save invoice
          </button>
        </>
      }
    >
      {error && <ErrorNote error={error} />}
      <div className="ad-form-grid">
        <div className="ad-field">
          <label htmlFor="inv-number">Invoice number</label>
          <input
            id="inv-number"
            value={form.number}
            onChange={(e) => setForm({ ...form, number: e.target.value })}
          />
        </div>
        <div className="ad-field">
          <label htmlFor="inv-project">Project</label>
          <select
            id="inv-project"
            value={form.project_id}
            onChange={(e) => setForm({ ...form, project_id: e.target.value })}
          >
            <option value="">Choose a project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          {!projects.length && <p className="ad-hint">Create a client project first.</p>}
        </div>
        <div className="ad-field">
          <label htmlFor="inv-status">Status</label>
          <select
            id="inv-status"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as Invoice["status"] })}
          >
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="inv-currency">Currency</label>
          <select
            id="inv-currency"
            value={form.currency}
            onChange={(e) => setForm({ ...form, currency: e.target.value })}
          >
            {["USD", "EUR", "GBP", "CHF", "BDT", "AUD", "CAD"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="inv-issued">Issued</label>
          <input
            id="inv-issued"
            type="date"
            value={form.issued}
            onChange={(e) => setForm({ ...form, issued: e.target.value })}
          />
        </div>
        <div className="ad-field">
          <label htmlFor="inv-due">Due</label>
          <input
            id="inv-due"
            type="date"
            value={form.due}
            onChange={(e) => setForm({ ...form, due: e.target.value })}
          />
        </div>
      </div>
      <h3 className="ad-subhead">Line items</h3>
      <div className="ad-lines">
        {items.map((item, n) => (
          <div key={n} className="ad-line">
            <label>
              <span className="sr-only">Description</span>
              <input
                placeholder="Description"
                value={item.description}
                onChange={(e) =>
                  setItems(
                    items.map((it, i) => (i === n ? { ...it, description: e.target.value } : it)),
                  )
                }
              />
            </label>
            <label>
              <span className="sr-only">Quantity</span>
              <input
                type="number"
                min={0}
                step="0.25"
                value={item.quantity}
                onChange={(e) =>
                  setItems(
                    items.map((it, i) =>
                      i === n ? { ...it, quantity: Number(e.target.value) } : it,
                    ),
                  )
                }
              />
            </label>
            <label>
              <span className="sr-only">Rate</span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={item.rate}
                onChange={(e) =>
                  setItems(
                    items.map((it, i) => (i === n ? { ...it, rate: Number(e.target.value) } : it)),
                  )
                }
              />
            </label>
            <span>{fmtMoney(item.quantity * item.rate, form.currency)}</span>
            <button
              type="button"
              className="ad-icon ad-icon-danger"
              aria-label="Remove line"
              disabled={items.length === 1}
              onClick={() => setItems(items.filter((_, i) => i !== n))}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="ad-btn ad-btn-sm"
          onClick={() => setItems([...items, { description: "", quantity: 1, rate: 0 }])}
        >
          <Plus /> Add line
        </button>
        <p className="ad-total">
          Total <strong>{fmtMoney(total, form.currency)}</strong>
        </p>
      </div>
      <div className="ad-field">
        <label htmlFor="inv-notes">Notes</label>
        <textarea
          id="inv-notes"
          rows={3}
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
        />
      </div>
      <h3 className="ad-subhead">Payments</h3>
      {!invoice ? (
        <p className="ad-muted">Save the invoice to record payments.</p>
      ) : (
        <>
          <ul className="ad-list">
            {(payments.data ?? []).map((p) => (
              <li key={p.id}>
                <span>
                  <strong>{fmtMoney(Number(p.amount), form.currency)}</strong>
                  <small>
                    {fmtDate(p.paid_at)} {p.method && `· ${p.method}`}{" "}
                    {p.reference && `· ${p.reference}`}
                  </small>
                </span>
                <Confirm
                  trigger={
                    <button
                      type="button"
                      className="ad-icon ad-icon-danger"
                      aria-label="Delete payment"
                    >
                      <Trash2 />
                    </button>
                  }
                  title="Delete this payment record?"
                  body="If the invoice is marked paid, change its status first."
                  onConfirm={async () => {
                    const { error: e } = await db().from("payments").delete().eq("id", p.id);
                    if (e) toast.error(friendlyError(e));
                    refresh();
                  }}
                />
              </li>
            ))}
            {!payments.data?.length && <li className="ad-muted">No payments recorded.</li>}
          </ul>
          <p className="ad-muted">
            Received {fmtMoney(received, form.currency)} of {fmtMoney(total, form.currency)}.
          </p>
          <div className="ad-line ad-line-pay">
            <label>
              <span className="sr-only">Amount</span>
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="Amount"
                value={payment.amount}
                onChange={(e) => setPayment({ ...payment, amount: e.target.value })}
              />
            </label>
            <label>
              <span className="sr-only">Date</span>
              <input
                type="date"
                value={payment.paid_at}
                onChange={(e) => setPayment({ ...payment, paid_at: e.target.value })}
              />
            </label>
            <label>
              <span className="sr-only">Method</span>
              <input
                placeholder="Method"
                value={payment.method}
                onChange={(e) => setPayment({ ...payment, method: e.target.value })}
              />
            </label>
            <label>
              <span className="sr-only">Reference</span>
              <input
                placeholder="Reference"
                value={payment.reference}
                onChange={(e) => setPayment({ ...payment, reference: e.target.value })}
              />
            </label>
            <button type="button" className="ad-btn ad-btn-sm" onClick={() => void addPayment()}>
              <Plus /> Record
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
