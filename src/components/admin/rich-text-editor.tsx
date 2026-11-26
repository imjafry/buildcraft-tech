import { useEffect, useRef } from "react";
import { Bold, Heading, Italic, Link2, List, ListOrdered, RemoveFormatting } from "lucide-react";
import { sanitizeRichText } from "@/lib/rich-text";

const actions = [
  { cmd: "bold", label: "Bold", icon: Bold },
  { cmd: "italic", label: "Italic", icon: Italic },
  { cmd: "heading", label: "Subheading", icon: Heading },
  { cmd: "insertUnorderedList", label: "Bulleted list", icon: List },
  { cmd: "insertOrderedList", label: "Numbered list", icon: ListOrdered },
  { cmd: "link", label: "Add link", icon: Link2 },
  { cmd: "removeFormat", label: "Clear formatting", icon: RemoveFormatting },
] as const;

/** Controlled rich text field; always emits sanitized HTML (same allow-list as the public site). */
export function RichTextEditor({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (html: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<string>("");
  useEffect(() => {
    if (!ref.current) return;
    if (value !== last.current) {
      ref.current.innerHTML = sanitizeRichText(value);
      last.current = value;
    }
  }, [value]);
  const sync = () => {
    const html = sanitizeRichText(ref.current?.innerHTML ?? "");
    last.current = html;
    onChange(html);
  };
  const run = (cmd: (typeof actions)[number]["cmd"]) => {
    ref.current?.focus();
    if (cmd === "heading") document.execCommand("formatBlock", false, "h3");
    else if (cmd === "link") {
      const url = window.prompt("Link address (https://…)", "https://");
      if (url && /^https?:\/\//i.test(url)) document.execCommand("createLink", false, url);
    } else document.execCommand(cmd);
    sync();
  };
  return (
    <div className="ad-rich">
      <div className="ad-rich-toolbar" role="toolbar" aria-label={`${label} formatting`}>
        {actions.map(({ cmd, label: l, icon: Icon }) => (
          <button
            key={cmd}
            type="button"
            aria-label={l}
            title={l}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run(cmd)}
          >
            <Icon />
          </button>
        ))}
      </div>
      <div
        id={id}
        ref={ref}
        className="ad-rich-content"
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        suppressContentEditableWarning
        onInput={sync}
        onBlur={sync}
      />
    </div>
  );
}
