import { describe, expect, it, vi } from "vitest";
import {
  assembleEmail,
  assembleWhatsApp,
  DEFAULT_IDENTITY,
  DEFAULT_PRICING,
  priceRange,
  validateEmail,
  whatsappLink,
} from "@/lib/lead-intel/compose";
import { DEFAULT_WEIGHTS, scoreLead, type ScoreInput } from "@/lib/lead-intel/scoring";
import {
  EXPORT_A_HEADERS,
  EXPORT_B_HEADERS,
  exportARows,
  exportBRows,
  toCsv,
  toXlsx,
  type ExportLead,
} from "@/lib/lead-intel/export";

const parts = {
  subject: "Casa Velha's website on mobile",
  greeting: "Hi Casa Velha team,",
  opening:
    "I came across Casa Velha while researching independent restaurants in Lisbon, and noticed your site isn't set up for phones yet.",
  value:
    "Most people look up a restaurant on their phone right before they go, so a page that's easy to read there makes it simpler to book a table.",
  question: "How do most of your guests book a table at the moment?",
};

describe("personalised email assembly", () => {
  const band = DEFAULT_PRICING.europe;
  const { subject, body } = assembleEmail(
    parts,
    DEFAULT_IDENTITY,
    band,
    "https://buildcraft.tech/unsubscribe?t=abc",
  );
  it("always contains every mandatory element verbatim", () => {
    expect(body).toContain(DEFAULT_IDENTITY.founder_intro);
    expect(body).toContain("https://www.upwork.com/freelancers/~01d69a42b78b6bb20f");
    expect(body).toContain("https://buildcraft.tech");
    expect(body).toContain("24-Hour Redesign Challenge");
    expect(body).toContain("free to review, with no commitment");
    expect(body).toContain("within 2 days");
    expect(body).toContain(priceRange(band));
    expect(body).toMatch(/Jafry\nFounder, BuildCraft\nhttps:\/\/buildcraft\.tech/);
    expect(body).toContain("unsubscribe?t=abc");
    expect(
      validateEmail(
        { subject, body, kind: "initial" },
        {
          id: DEFAULT_IDENTITY,
          band,
          websiteStatus: "needs_improvement",
          businessName: "Casa Velha",
        },
      ),
    ).toMatchObject({ ok: true, errors: [] });
  });
  it("formats EU and non-EU prices from settings", () => {
    expect(priceRange(DEFAULT_PRICING.europe)).toBe("€800–€1,200");
    expect(priceRange(DEFAULT_PRICING.other)).toBe("$1,000–$1,500 USD");
  });
  it("rejects removed mandatory content, placeholders and false claims", () => {
    const ctx = {
      id: DEFAULT_IDENTITY,
      band,
      websiteStatus: "outdated",
      businessName: "Casa Velha",
    };
    const noIntro = validateEmail(
      {
        subject,
        body: body.replace(DEFAULT_IDENTITY.founder_intro, "I'm Jafry."),
        kind: "initial",
      },
      ctx,
    );
    expect(noIntro.errors).toContain("Missing the required founder introduction.");
    const placeholder = validateEmail(
      { subject, body: body.replace("Casa Velha team", "[Business Name] team"), kind: "initial" },
      ctx,
    );
    expect(placeholder.ok).toBe(false);
    const claim = validateEmail(
      {
        subject,
        body: body.replace("isn't set up for phones yet", "you don't have a website"),
        kind: "initial",
      },
      ctx,
    );
    expect(claim.errors).toContain("Claims the business has no website, but a website was found.");
    const noQuestion = validateEmail(
      { subject, body: body.replace(/\?/g, "."), kind: "initial" },
      ctx,
    );
    expect(noQuestion.errors).toContain("Needs one specific closing question.");
  });
  it("builds WhatsApp proposals with offer, links, EU price and a question", () => {
    const m = assembleWhatsApp(
      { opening: "Hi Studio Nord!", question: "Do clients book through Instagram today?" },
      DEFAULT_IDENTITY,
      DEFAULT_PRICING.europe,
    );
    expect(m).toContain("24-Hour Redesign Challenge");
    expect(m).toContain(DEFAULT_IDENTITY.upwork_url);
    expect(m).toContain("€800–€1,200");
    expect(
      m
        .trim()
        .split("\n")
        .some((l) => l.endsWith("?")),
    ).toBe(true);
    expect(whatsappLink("+45 12 34 56 78", "hi there")).toBe(
      "https://wa.me/4512345678?text=hi%20there",
    );
  });
});

describe("lead scoring", () => {
  const base: ScoreInput = {
    websiteStatus: "none",
    issueCodes: ["no_website"],
    issueSeverities: ["high"],
    independence: "independent",
    industryTargeted: true,
    activity: "operating",
    activitySources: ["google_places"],
    email: { verified: true, confidence: 0.9, sourceKind: "official_website" },
    hasPhone: true,
    whatsappVerified: true,
    expectsBooking: true,
    lighthousePerformance: null,
    evidence: [
      { claim: "existence", confidence: 0.85, source_type: "google_places" },
      { claim: "email", confidence: 0.95, source_type: "official_website" },
      { claim: "website_issue", confidence: 0.9, source_type: "inspection" },
    ],
  };
  it("scores strong, well-evidenced leads highly and explains every component", () => {
    const r = scoreLead(base);
    expect(r.total).toBeGreaterThanOrEqual(90);
    expect(r.category).toBe("Excellent opportunity");
    expect(r.components).toHaveLength(6);
    expect(r.explanation.join(" ")).toContain("Website problems");
  });
  it("caps leads with weak evidence or no verified email below 60", () => {
    const weak = scoreLead({
      ...base,
      evidence: [{ claim: "existence", confidence: 0.2, source_type: "openstreetmap" }],
    });
    expect(weak.total).toBeLessThanOrEqual(59);
    expect(weak.caps.join()).toMatch(/evidence/);
    const noEmail = scoreLead({ ...base, email: null });
    expect(noEmail.total).toBeLessThanOrEqual(59);
    expect(scoreLead({ ...base, independence: "chain" }).total).toBeLessThanOrEqual(20);
  });
  it("respects configurable weights", () => {
    const r = scoreLead(
      { ...base, websiteStatus: "good", issueCodes: [], issueSeverities: [] },
      { ...DEFAULT_WEIGHTS, website_problems: 0 },
    );
    expect(r.components.find((c) => c.key === "website_problems")!.weight).toBe(0);
    expect(r.total).toBeGreaterThan(
      scoreLead({ ...base, websiteStatus: "good", issueCodes: [], issueSeverities: [] }).total,
    );
  });
});

describe("exports", () => {
  const lead = (o: Partial<ExportLead> = {}): ExportLead => ({
    name: "Casa Velha",
    contact_person: "",
    industry: "Independent restaurants",
    city: "Lisbon",
    country: "Portugal",
    website_url: "http://casavelha.pt",
    website_status: "http_only",
    issues: [
      { title: "No HTTPS", evidence: "Served over HTTP", evidence_url: "http://casavelha.pt" },
    ],
    source_url: "https://www.openstreetmap.org/node/1",
    email: "info@casavelha.pt",
    phone: "+351213456789",
    whatsapp: "",
    whatsapp_verified: false,
    whatsapp_evidence: "",
    address: "Rua A 5",
    opportunity_summary: "Needs a mobile site",
    outreach_angle: "No HTTPS",
    score: 78,
    lead_status: "qualified",
    email_status: "verified",
    whatsapp_proposal: "",
    ...o,
  });
  it("uses the required columns", () => {
    expect(EXPORT_A_HEADERS).toHaveLength(15);
    expect(EXPORT_B_HEADERS).toContain("WhatsApp Evidence");
  });
  it("labels unverified numbers and never exports them as WhatsApp leads", () => {
    const rows = exportARows([lead()]);
    expect(rows[0]![9]).toBe("Phone only — WhatsApp not verified");
    expect(
      exportBRows([
        lead(),
        lead({
          whatsapp: "+351911",
          whatsapp_verified: true,
          whatsapp_evidence: "https://casavelha.pt — wa.me link",
        }),
      ]),
    ).toHaveLength(1);
    expect(
      exportBRows([lead({ whatsapp: "+351911", whatsapp_verified: true, whatsapp_evidence: "" })]),
    ).toHaveLength(0);
  });
  it("escapes CSV and neutralises spreadsheet formulas", () => {
    const csv = toCsv(["a", "b"], [['=HYPERLINK("http://evil")', 'He said "hi", ok']]);
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv).toContain('"He said ""hi"", ok"');
  });
  it("writes a valid XLSX (zip) package", () => {
    const bytes = toXlsx("Qualified leads", EXPORT_A_HEADERS, exportARows([lead()]));
    expect(Array.from(bytes.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain("xl/worksheets/sheet1.xml");
    expect(text).toContain("Casa Velha");
    expect(text).toContain("[Content_Types].xml");
  });
});

describe("access control", () => {
  it("rejects server-function calls without an admin bearer token", async () => {
    vi.resetModules();
    vi.doMock("@tanstack/react-start/server", () => ({ getRequestHeader: () => undefined }));
    const { requireAdmin, AuthError } = await import("@/lib/server/admin-auth.server");
    await expect(requireAdmin()).rejects.toBeInstanceOf(AuthError);
    vi.doUnmock("@tanstack/react-start/server");
  });
  it("rejects signed-in users without the admin role", async () => {
    vi.resetModules();
    vi.doMock("@tanstack/react-start/server", () => ({
      getRequestHeader: () => "Bearer user-token",
    }));
    vi.doMock("@/lib/supabase/client", () => ({
      supabaseForToken: () => ({
        auth: {
          getUser: async () => ({ data: { user: { id: "u1", email: "a@b.c" } }, error: null }),
        },
        rpc: async () => ({ data: false }),
      }),
    }));
    const { requireAdmin } = await import("@/lib/server/admin-auth.server");
    await expect(requireAdmin()).rejects.toThrow(/admin access/);
    vi.doUnmock("@tanstack/react-start/server");
    vi.doUnmock("@/lib/supabase/client");
  });
});
