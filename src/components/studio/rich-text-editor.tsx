import { useEffect, useRef, useState } from "react";
import { Bold, Heading, Italic, Link2, List, ListOrdered, RemoveFormatting, Underline } from "lucide-react";
import { sanitizeRichText } from "@/lib/rich-text";

const actions = [
  { cmd: "bold", label: "Bold", icon: Bold },
  { cmd: "italic", label: "Italic", icon: Italic },
  { cmd: "underline", label: "Underline", icon: Underline },
  { cmd: "heading", label: "Heading", icon: Heading },
  { cmd: "insertUnorderedList", label: "Bulleted list", icon: List },
  { cmd: "insertOrderedList", label: "Numbered list", icon: ListOrdered },
  { cmd: "link", label: "Add link", icon: Link2 },
  { cmd: "removeFormat", label: "Clear formatting", icon: RemoveFormatting },
] as const;

/** Lightweight rich text field; submits sanitized HTML through a hidden input. */
export function RichTextEditor({ name, label, defaultValue = "", placeholder }: { name: string; label: string; defaultValue?: string; placeholder?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState(() => sanitizeRichText(defaultValue));
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = sanitizeRichText(defaultValue);
  }, [defaultValue]);
  const sync = () => setHtml(sanitizeRichText(ref.current?.innerHTML ?? ""));
  const run = (cmd: (typeof actions)[number]["cmd"]) => {
    ref.current?.focus();
    if (cmd === "heading") document.execCommand("formatBlock", false, "h4");
    else if (cmd === "link") {
      const url = window.prompt("Link URL", "https://");
      if (url && /^https?:\/\//i.test(url)) document.execCommand("createLink", false, url);
    } else document.execCommand(cmd);
    sync();
  };
  return (
    <div className="rich-editor">
      <div className="rich-editor-toolbar" role="toolbar" aria-label={`${label} formatting`}>
        {actions.map(({ cmd, label: l, icon: Icon }, i) => (
          <span key={cmd} style={{ display: "contents" }}>
            {(i === 3 || i === 6) && <i aria-hidden="true" />}
            <button type="button" aria-label={l} title={l} onMouseDown={(e) => e.preventDefault()} onClick={() => run(cmd)}>
              <Icon size={15} />
            </button>
          </span>
        ))}
      </div>
      <div
        ref={ref}
        className="rich-editor-content"
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        data-placeholder={placeholder}
        suppressContentEditableWarning
        onInput={sync}
        onBlur={sync}
      />
      <input type="hidden" name={name} value={html} />
    </div>
  );
}
