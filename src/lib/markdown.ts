/**
 * Small, safe Markdown renderer for Guide pages (Patch 15). Supports what the guide drafts use:
 * ## / ### / #### headings, paragraphs, - and 1. lists, > quotes, | tables |, **bold**, *italic*,
 * `code` and [links](https://…). All text is escaped first; only http(s) and site-relative links
 * are kept. Pure string functions, so server and browser output match.
 */

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Slug used for heading anchors. */
export const anchorId = (text: string) =>
  text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

function inline(raw: string): string {
  let s = escapeHtml(raw);
  const codes: string[] = [];
  s = s.replace(/`([^`]+)`/g, (_, c: string) => {
    codes.push(c);
    return `\uE000${codes.length - 1}\uE000`;
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label: string, href: string) => {
    const url = href.replace(/&amp;/g, "&");
    if (/^https?:\/\/[^\s"'<>]+$/i.test(url)) {
      return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    }
    if (/^\/[^\s"'<>]*$/.test(url)) return `<a href="${escapeHtml(url)}">${label}</a>`;
    return match;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, "$1<em>$2</em>");
  s = s.replace(/\uE000(\d+)\uE000/g, (_, i: string) => `<code>${codes[Number(i)] ?? ""}</code>`);
  return s;
}

const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());

const isTableDivider = (line: string) =>
  /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line);

export interface MarkdownHeading {
  level: 2 | 3;
  text: string;
  id: string;
}

/** Renders Markdown to sanitized HTML and lists the ## / ### headings (for a table of contents). */
export function renderMarkdown(source: string): { html: string; headings: MarkdownHeading[] } {
  const lines = (source ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  const headings: MarkdownHeading[] = [];
  const used = new Map<string, number>();
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    if (!line.trim()) {
      i++;
      continue;
    }
    const heading = /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      // A single # is the page title; inside the body it is treated as ##.
      const level = Math.max(2, heading[1]!.length);
      const html = inline(heading[2]!);
      let id = anchorId(html) || "section";
      const seen = used.get(id) ?? 0;
      used.set(id, seen + 1);
      if (seen) id = `${id}-${seen + 1}`;
      if (level <= 3)
        headings.push({ level: level as 2 | 3, text: html.replace(/<[^>]+>/g, ""), id });
      out.push(`<h${level} id="${id}">${html}</h${level}>`);
      i++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push("<hr>");
      i++;
      continue;
    }
    if (line.trim().startsWith("|") && isTableDivider(lines[i + 1] ?? "")) {
      const head = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith("|")) {
        rows.push(splitRow(lines[i] ?? ""));
        i++;
      }
      out.push(
        `<div class="md-table"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows
          .map((r) => `<tr>${head.map((_, c) => `<td>${inline(r[c] ?? "")}</td>`).join("")}</tr>`)
          .join("")}</tbody></table></div>`,
      );
      continue;
    }
    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i] ?? "")) {
        quote.push((lines[i] ?? "").replace(/^\s*>\s?/, ""));
        i++;
      }
      out.push(`<blockquote><p>${inline(quote.join(" ").trim())}</p></blockquote>`);
      continue;
    }
    const bullet = /^\s*[-*]\s+/;
    const numbered = /^\s*\d+[.)]\s+/;
    if (bullet.test(line) || numbered.test(line)) {
      const pattern = bullet.test(line) ? bullet : numbered;
      const tag = pattern === bullet ? "ul" : "ol";
      const items: string[] = [];
      while (i < lines.length && pattern.test(lines[i] ?? "")) {
        let item = (lines[i] ?? "").replace(pattern, "");
        i++;
        // Indented continuation lines belong to the item.
        while (
          i < lines.length &&
          /^\s{2,}\S/.test(lines[i] ?? "") &&
          !pattern.test(lines[i] ?? "")
        ) {
          item += ` ${(lines[i] ?? "").trim()}`;
          i++;
        }
        items.push(`<li>${inline(item.trim())}</li>`);
      }
      out.push(`<${tag}>${items.join("")}</${tag}>`);
      continue;
    }
    const para: string[] = [];
    while (
      i < lines.length &&
      (lines[i] ?? "").trim() &&
      !/^(#{1,4})\s/.test(lines[i] ?? "") &&
      !/^\s*>/.test(lines[i] ?? "") &&
      !bullet.test(lines[i] ?? "") &&
      !numbered.test(lines[i] ?? "") &&
      !((lines[i] ?? "").trim().startsWith("|") && isTableDivider(lines[i + 1] ?? ""))
    ) {
      para.push((lines[i] ?? "").trim());
      i++;
    }
    out.push(`<p>${inline(para.join(" "))}</p>`);
  }
  return { html: out.join("\n"), headings };
}

/** Plain text of a Markdown string, for meta descriptions and JSON-LD. */
export function markdownToPlain(source: string): string {
  return (source ?? "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_#>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
