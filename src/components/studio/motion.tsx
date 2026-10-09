import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.6 }}
    >
      {children}
    </motion.div>
  );
}
export function Counter({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const matched = value.match(/\d+(?:\.\d+)?/);
    if (!matched || !inView || reduced) return;
    const target = Number(matched[0]);
    if (target === 0) return;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const fraction = Math.min((now - start) / 1000, 1);
      setShown(
        value.replace(matched[0], String(Math.round(target * (1 - Math.pow(1 - fraction, 3))))),
      );
      if (fraction < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, inView, reduced]);
  return (
    <span ref={ref} className={className}>
      {shown}
    </span>
  );
}
export function AnimatedHeading({ lines, className }: { lines: ReactNode[]; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <h1 className={className}>
      {lines.map((line, index) => (
        <span className="headline-mask" key={index}>
          <motion.span
            className="headline-line"
            initial={reduced ? false : { y: "110%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 + index * 0.16, duration: 0.7 }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </h1>
  );
}
