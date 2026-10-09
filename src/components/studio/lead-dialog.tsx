import { useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useCrm } from "./crm-provider";
import { Field } from "./contact-page";
import { leadSources, type LeadSource } from "@/data/crm";
export function LeadDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { setLeads } = useCrm();
  const [error, setError] = useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="studio-dialog">
        <DialogTitle>Add lead</DialogTitle>
        <DialogDescription>New lead · frontend preview</DialogDescription>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const name = String(data.get("name") ?? "").trim();
            const email = String(data.get("email") ?? "");
            if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
              setError("Enter a name and a valid email.");
              return;
            }
            setLeads((current) => [
              ...current,
              {
                id: crypto.randomUUID(),
                name,
                email,
                company: String(data.get("company") ?? ""),
                source: String(data.get("source")) as LeadSource,
                stage: "New",
                value: Number(data.get("value") ?? 0),
                probability: 0,
                followUp: String(data.get("followUp") ?? ""),
                notes: "",
                tags: [],
                activities: ["Lead created"],
                tasks: [],
                attachments: [],
              },
            ]);
            setError("");
            onOpenChange(false);
          }}
        >
          <Field label="Name">
            <input name="name" required />
          </Field>
          <Field label="Email">
            <input name="email" type="email" required />
          </Field>
          <Field label="Company">
            <input name="company" />
          </Field>
          <div className="form-columns">
            <Field label="Source">
              <select name="source">
                {leadSources.map((source) => (
                  <option key={source}>{source}</option>
                ))}
              </select>
            </Field>
            <Field label="Deal value ($)">
              <input name="value" type="number" min="0" defaultValue="0" />
            </Field>
          </div>
          <Field label="Follow-up date">
            <input name="followUp" type="date" />
          </Field>
          {error && <p role="alert">{error}</p>}
          <Button variant="studio" type="submit">
            Add lead
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
