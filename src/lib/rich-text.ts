const ALLOWED = new Set(["B", "STRONG", "I", "EM", "U", "P", "BR", "UL", "OL", "LI", "H4", "A", "DIV"]);

/** Keeps only basic formatting tags and safe http(s) links. Returns "" outside the browser for plain text. */
export function sanitizeRichText(html: string): string {
  if (!html) return "";
  if (typeof document === "undefined") return html.replace(/<[^>]*>/g, "");
  const root = document.createElement("div");
  root.innerHTML = html;
  const clean = (node: Element) => {
    Array.from(node.children).forEach((child) => {
      clean(child);
      if (!ALLOWED.has(child.tagName)) {
        child.replaceWith(...Array.from(child.childNodes));
        return;
      }
      const href = child.getAttribute("href");
      Array.from(child.attributes).forEach((a) => child.removeAttribute(a.name));
      if (child.tagName === "A" && href && /^https?:\/\//i.test(href)) {
        child.setAttribute("href", href);
        child.setAttribute("target", "_blank");
        child.setAttribute("rel", "noopener noreferrer");
      }
    });
  };
  clean(root);
  const result = root.innerHTML.trim();
  return result === "<br>" ? "" : result;
}
