import { describe, expect, it } from "vitest";
import { initialLeads } from "@/data/crm";
import { moveLead, leadToClient, exportLeadsCsv } from "@/lib/crm-logic";
import { inquirySchema } from "@/lib/inquiry";
describe("Frontend CRM interactions", () => {
  it("moves a lead to Proposal Sent and records the activity", () => {
    const result = moveLead(initialLeads, "lead-1", "Proposal Sent");
    expect(result.find((lead) => lead.id === "lead-1")?.stage).toBe("Proposal Sent");
    expect(result.find((lead) => lead.id === "lead-1")?.activities.at(-1)).toBe(
      "Moved to Proposal Sent",
    );
    expect(initialLeads.find((lead) => lead.id === "lead-1")?.stage).toBe("New");
  });
  it("converts the lead into a linked client with their contact details", () => {
    const lead = initialLeads.find((item) => item.id === "lead-1");
    if (!lead) throw new Error("Missing test lead");
    expect(leadToClient(lead)).toEqual({
      id: "client-lead-1",
      name: "[Lead name]",
      company: "[Company]",
      email: "[email@domain.com]",
      source: "Upwork",
    });
  });
  it("exports the lead source, stage and follow-up in CSV", () => {
    const csv = exportLeadsCsv(initialLeads.filter((lead) => lead.id === "lead-1"));
    expect(csv).toContain("Name,Email,Source,Stage,Value,Follow-up");
    expect(csv).toContain('"[Lead name]","[email@domain.com]","Upwork","New","0",""');
  });
});
describe("Project inquiry validation", () => {
  const valid = {
    name: "Test Client",
    email: "client@example.com",
    company: "",
    projectType: "Web application",
    budget: "$1,000–$5,000",
    timeline: "1–3 months",
    message: "Build a new product for our team.",
    website: "",
  };
  it("accepts a completed project inquiry", () => {
    expect(inquirySchema.safeParse(valid).success).toBe(true);
  });
  it("rejects an invalid contact email", () => {
    expect(inquirySchema.safeParse({ ...valid, email: "invalid" }).success).toBe(false);
  });
  it("rejects submissions with the spam honeypot filled", () => {
    expect(inquirySchema.safeParse({ ...valid, website: "spam" }).success).toBe(false);
  });
});
import { buildWeb3FormsPayload } from "@/lib/inquiry-submission";
describe("Web3Forms payload", () => {
  it("maps the honeypot to botcheck and includes all fields", () => {
    const p = buildWeb3FormsPayload({ name: "A B", email: "a@b.co", company: "", projectType: "E-commerce", budget: "$10,000+", timeline: "Flexible", message: "Build a store please", website: "" }, "key");
    expect(p.botcheck).toBe("");
    expect(p.service).toBe("E-commerce");
    expect(p.replyto).toBe("a@b.co");
  });
});
