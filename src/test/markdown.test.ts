import { describe, expect, it } from "vitest";
import { markdownToPlain, renderMarkdown } from "@/lib/markdown";

describe("renderMarkdown", () => {
  it("renders headings with anchors and collects ## / ### for the table of contents", () => {
    const { html, headings } = renderMarkdown("## What moves the price\n\n### Design\n\n#### Note");
    expect(html).toContain('<h2 id="what-moves-the-price">What moves the price</h2>');
    expect(html).toContain('<h3 id="design">Design</h3>');
    expect(html).toContain('<h4 id="note">Note</h4>');
    expect(headings).toEqual([
      { level: 2, text: "What moves the price", id: "what-moves-the-price" },
      { level: 3, text: "Design", id: "design" },
    ]);
  });

  it("treats a # title in the body as ## and de-duplicates anchors", () => {
    const { html } = renderMarkdown("# Cost\n\n## Cost");
    expect(html).toContain('<h2 id="cost">Cost</h2>');
    expect(html).toContain('<h2 id="cost-2">Cost</h2>');
  });

  it("renders tables, lists, quotes and inline formatting", () => {
    const md = [
      "| Source | What it says |",
      "|---|---|",
      "| **Clutch** | Most projects under $10,000 |",
      "",
      "- one",
      "- two",
      "",
      "1. first",
      "2. second",
      "",
      "> quoted *text*",
      "",
      "Plain `code` and [Clutch](https://clutch.co/pricing) and [contact](/contact).",
    ].join("\n");
    const { html } = renderMarkdown(md);
    expect(html).toContain("<th>Source</th><th>What it says</th>");
    expect(html).toContain("<td><strong>Clutch</strong></td><td>Most projects under $10,000</td>");
    expect(html).toContain("<ul><li>one</li><li>two</li></ul>");
    expect(html).toContain("<ol><li>first</li><li>second</li></ol>");
    expect(html).toContain("<blockquote><p>quoted <em>text</em></p></blockquote>");
    expect(html).toContain("<code>code</code>");
    expect(html).toContain(
      '<a href="https://clutch.co/pricing" target="_blank" rel="noopener noreferrer">Clutch</a>',
    );
    expect(html).toContain('<a href="/contact">contact</a>');
  });

  it("escapes HTML and drops unsafe links", () => {
    const { html } = renderMarkdown(
      '<script>alert(1)</script>\n\n[x](javascript:alert(1)) <img src=x onerror="y">',
    );
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).not.toContain('href="javascript');
    expect(html).toContain("&lt;script&gt;");
  });

  it("joins wrapped paragraph lines", () => {
    expect(renderMarkdown("line one\nline two").html).toBe("<p>line one line two</p>");
  });
});

describe("markdownToPlain", () => {
  it("strips formatting for descriptions", () => {
    expect(markdownToPlain("**Short** answer with [a link](https://x.com).")).toBe(
      "Short answer with a link.",
    );
  });
});
