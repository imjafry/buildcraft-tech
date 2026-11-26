const ALLOWED = new Set([
  "b",
  "strong",
  "i",
  "em",
  "u",
  "p",
  "br",
  "ul",
  "ol",
  "li",
  "h3",
  "h4",
  "a",
  "blockquote",
  "code",
]);
const VOID = new Set(["br"]);

/**
 * Allow-list HTML sanitizer that gives identical output on the server and in the browser
 * (so SSR and hydration match). Keeps basic formatting and http(s) links; drops every
 * attribute, script/style content, comments and unknown tags (their text is kept, escaped).
 */
export function sanitizeRichText(html: string): string {
  if (!html) return "";
  const source = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|style|iframe|object|embed|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(script|style|iframe|object|embed|template|noscript)\b[^>]*>/gi, "");
  const tag = /<\s*(\/)?\s*([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g;
  const open: string[] = [];
  let out = "";
  let last = 0;
  const text = (t: string) => t.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  for (let m = tag.exec(source); m; m = tag.exec(source)) {
    out += text(source.slice(last, m.index));
    last = tag.lastIndex;
    const closing = Boolean(m[1]);
    let name = (m[2] ?? "").toLowerCase();
    if (name === "div") name = "p";
    if (!ALLOWED.has(name)) continue;
    if (closing) {
      const at = open.lastIndexOf(name);
      if (at === -1) continue;
      while (open.length > at) out += `</${open.pop()}>`;
      continue;
    }
    if (VOID.has(name)) {
      out += "<br>";
      continue;
    }
    if (name === "a") {
      const href = /href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(m[3] ?? "");
      const url = (href?.[2] ?? href?.[3] ?? href?.[4] ?? "").trim();
      if (!/^https?:\/\/[^\s"'<>]+$/i.test(url)) {
        open.push("span-skip");
        continue;
      }
      out += `<a href="${url.replace(/&(?!amp;)/g, "&amp;")}" target="_blank" rel="noopener noreferrer">`;
    } else {
      out += `<${name}>`;
    }
    open.push(name);
  }
  out += text(source.slice(last));
  while (open.length) {
    const name = open.pop();
    if (name && name !== "span-skip") out += `</${name}>`;
  }
  out = out.replace(/<\/?span-skip>/g, "").trim();
  return out === "<br>" || out === "<p></p>" ? "" : out;
}

/** Plain-text version for meta descriptions and previews. */
export function richTextToPlain(html: string): string {
  return sanitizeRichText(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** True when the value looks like HTML from the rich text editor rather than plain text. */
export function isRichText(value: string) {
  return /<\/?(p|ul|ol|li|strong|em|b|i|br|h3|h4|a)\b/i.test(value);
}
