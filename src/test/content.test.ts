import { describe, expect, it } from "vitest";
import { sanitizeRichText, richTextToPlain } from "@/lib/rich-text";
import { challengeSchema, safeFileName, validateAttachment } from "@/lib/challenge";
import { inquirySchema } from "@/lib/inquiry";
import { mergeDoc, fallbackSiteData } from "@/lib/content/fallback";
import { defaultHome } from "@/data/defaults";

describe("rich text sanitizer", () => {
  it("keeps allowed formatting and drops attributes", () => {
    expect(sanitizeRichText('<p>Hi <b onclick="x">there</b></p>')).toBe("<p>Hi <b>there</b></p>");
  });
  it("removes scripts, event handlers and unsafe links", () => {
    expect(sanitizeRichText("<script>alert(1)</script><p>x</p>")).toBe("<p>x</p>");
    expect(sanitizeRichText("<img src=x onerror=alert(1)>ok")).toBe("ok");
    expect(sanitizeRichText('<a href="javascript:alert(1)">bad</a>')).toBe("bad");
    expect(sanitizeRichText("<iframe src=x></iframe>z")).toBe("z");
  });
  it("keeps https links with safe rel attributes", () => {
    expect(sanitizeRichText('<a href="https://example.com" style="x">ok</a>')).toBe(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">ok</a>',
    );
  });
  it("escapes stray angle brackets and produces plain text", () => {
    expect(sanitizeRichText("<p>1 < 2</p>")).toBe("<p>1 &lt; 2</p>");
    expect(richTextToPlain("<p>A <b>b</b></p><p>c</p>")).toBe("A b c");
  });
});

describe("challenge form", () => {
  const valid = {
    fullName: "Ada Lovelace",
    email: "ada@example.com",
    company: "Engines Ltd",
    websiteUrl: "engines.example",
    industry: "Other",
    currentProblems: "The site is slow and dated.",
    desiredImprovements: "Clearer offer and faster pages.",
    referenceSites: "",
    additionalInfo: "",
    consent: true as const,
    website: "",
  };
  it("normalises the website address", () => {
    const r = challengeSchema.safeParse(valid);
    expect(r.success && r.data.websiteUrl).toBe("https://engines.example");
  });
  it("requires consent and a real address", () => {
    expect(challengeSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
    expect(challengeSchema.safeParse({ ...valid, websiteUrl: "not a url" }).success).toBe(false);
  });
  it("rejects the honeypot field", () => {
    expect(challengeSchema.safeParse({ ...valid, website: "spam" }).success).toBe(false);
  });
  it("validates attachment type and size", () => {
    expect(validateAttachment(new File(["x"], "a.png", { type: "image/png" }))).toBeNull();
    expect(
      validateAttachment(new File(["x"], "a.exe", { type: "application/x-msdownload" })),
    ).toMatch(/only PNG/);
    expect(safeFileName("My Brief (final).PDF")).toMatch(/^[a-z0-9]+-My-Brief-final\.pdf$/);
  });
});

describe("contact form", () => {
  it("requires the core fields", () => {
    const r = inquirySchema.safeParse({
      name: "A",
      email: "x",
      company: "",
      projectType: "",
      budget: "",
      timeline: "",
      message: "short",
      website: "",
    });
    expect(r.success).toBe(false);
  });
});

describe("content defaults", () => {
  it("merges stored documents over defaults without losing fields", () => {
    const merged = mergeDoc(defaultHome, {
      heroIntro: "Custom",
      stats: [{ value: "12", label: "Launches" }],
      unknown: 1,
      primaryCta: 5,
    });
    expect(merged.heroIntro).toBe("Custom");
    expect(merged.stats).toHaveLength(1);
    expect(merged.primaryCta).toBe(defaultHome.primaryCta);
    expect("unknown" in merged).toBe(false);
  });
  it("never invents public projects, reviews or statistics", () => {
    const site = fallbackSiteData();
    expect(site.projects).toHaveLength(0);
    expect(site.reviews).toHaveLength(0);
    expect(site.home.stats).toHaveLength(0);
  });
  it("includes the studio's AI and LLM tools in the homepage technology stack", () => {
    const aiStack = defaultHome.stack.find((layer) => layer.layer === "AI & LLM integrations");
    expect(aiStack?.items).toEqual([
      "Claude API",
      "OpenAI API",
      "Gemini API",
      "RAG",
      "Agents",
      "Workflows",
    ]);
  });
});
