import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export const easeOut = [0.22, 1, 0.36, 1] as const;

/** True after hydration. */
export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}

type RevealState = "idle" | "pending" | "in";
let sharedObserver: IntersectionObserver | null = null;
const callbacks = new WeakMap<Element, () => void>();
function observe(el: Element, onIn: () => void) {
  if (!("IntersectionObserver" in window)) return onIn();
  sharedObserver ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        callbacks.get(e.target)?.();
        callbacks.delete(e.target);
        sharedObserver?.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  callbacks.set(el, onIn);
  sharedObserver.observe(el);
  return () => {
    callbacks.delete(el);
    sharedObserver?.unobserve(el);
  };
}

/**
 * Scroll reveal. Server HTML is fully visible; after hydration, elements below the fold
 * are held back and fade up as they enter the viewport. Reduced motion skips it entirely.
 */
export function Reveal({
  children,
  className = "",
  delay = 0,
  as: Tag = "div",
  id,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "li" | "article" | "header" | "figure" | "ul" | "ol";
  id?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<RevealState>("idle");
  useEffect(() => {
    const el = ref.current;
    if (!el || document.documentElement.classList.contains("reduced") || document.hidden) return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return;
    setState("pending");
    return observe(el, () => setState("in"));
  }, []);
  const Comp = Tag as "div";
  return (
    <Comp
      id={id}
      ref={ref as React.RefObject<HTMLDivElement>}
      className={`reveal ${className}`}
      data-reveal={state === "idle" ? undefined : state}
      style={delay ? ({ "--reveal-delay": `${delay}s` } as CSSProperties) : undefined}
    >
      {children}
    </Comp>
  );
}

/** Headline whose lines rise from behind a mask on first paint (pure CSS, SSR-safe). */
export function MaskedLines({
  lines,
  className = "",
  as: Tag = "h1",
  id,
}: {
  lines: ReactNode[];
  className?: string;
  as?: "h1" | "h2" | "p";
  id?: string;
}) {
  return (
    <Tag id={id} className={className}>
      {lines.map((line, i) => (
        <span className="mask-line" key={i}>
          <span className="mask-line-inner" style={{ "--i": i } as CSSProperties}>
            {line}
          </span>
          {i < lines.length - 1 ? " " : null}
        </span>
      ))}
    </Tag>
  );
}

/** Inline in <head>: flags JS and reduced motion before first paint. Touches only <html>. */
export const revealScript = `(()=>{var d=document.documentElement;d.classList.add('js');if(matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('reduced')})();`;
