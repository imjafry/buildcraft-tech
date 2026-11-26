import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";

/*
 * The hero's construction drawing: the product stack drawn as three isometric plates —
 * interface, services, data — echoing the ">_" cube in the BuildCraft mark. Plates draw in
 * on load, assemble, respond to the pointer (spread + parallax with a coordinate read-out)
 * and close together as the hero scrolls away.
 */

const CX = 300;
const CY = 352;
const K = 224; // half-diagonal of a plate, px
const KC = K * Math.cos(Math.PI / 6);
const KS = K * 0.5;
const T = 12; // plate thickness
const BASE_GAP = 96;

/** SVG matrix that maps a 100×100 plate-local square onto the isometric top face. */
const plate = `matrix(${KC / 100} ${KS / 100} ${-KC / 100} ${KS / 100} ${CX} ${CY})`;
const top = `M${CX} ${CY} L${CX + KC} ${CY + KS} L${CX} ${CY + 2 * KS} L${CX - KC} ${CY + KS} Z`;
const left = `M${CX - KC} ${CY + KS} L${CX} ${CY + 2 * KS} L${CX} ${CY + 2 * KS + T} L${CX - KC} ${CY + KS + T} Z`;
const right = `M${CX} ${CY + 2 * KS} L${CX + KC} ${CY + KS} L${CX + KC} ${CY + KS + T} L${CX} ${CY + 2 * KS + T} Z`;

function Plate({
  children,
  label,
  index,
  offset,
  shift,
}: {
  children: React.ReactNode;
  label: string;
  index: number;
  offset: MotionValue<number>;
  shift: MotionValue<number>;
}) {
  const x = useTransform(shift, (s) => s * (index - 1));
  return (
    <motion.g style={{ y: offset, x }} className={`hd-plate hd-plate-${index}`}>
      <path d={left} className="hd-side hd-side-l" />
      <path d={right} className="hd-side hd-side-r" />
      <path d={top} className="hd-top" pathLength={1} />
      <g transform={plate} className="hd-content">
        {children}
      </g>
      <g className="hd-leader">
        <path d={`M${CX + KC} ${CY + KS} H${CX + KC + 52}`} pathLength={1} />
        <circle cx={CX + KC} cy={CY + KS} r={2.5} />
        <text x={CX + KC + 60} y={CY + KS + 4}>
          {label}
        </text>
      </g>
    </motion.g>
  );
}

function InterfaceLayer() {
  return (
    <>
      <rect x="6" y="6" width="88" height="10" rx="1.5" className="hd-block" />
      <rect x="9" y="9.5" width="16" height="3" rx="1" className="hd-ink" />
      <rect x="6" y="20" width="22" height="74" rx="1.5" className="hd-block" />
      {[26, 33, 40, 47].map((y) => (
        <rect key={y} x="9" y={y} width="14" height="2.6" rx="1" className="hd-ink" />
      ))}
      <rect x="32" y="20" width="62" height="34" rx="1.5" className="hd-block" />
      <path d="M36 48 L46 40 L54 44 L64 32 L74 36 L90 25" className="hd-chart" pathLength={1} />
      <rect x="32" y="58" width="29" height="36" rx="1.5" className="hd-block" />
      <rect x="65" y="58" width="29" height="36" rx="1.5" className="hd-block" />
      <rect x="69" y="84" width="18" height="5" rx="2.5" className="hd-accent" />
      <rect x="36" y="63" width="18" height="3" rx="1" className="hd-ink" />
      <rect x="36" y="69" width="12" height="3" rx="1" className="hd-ink" />
    </>
  );
}

function ServicesLayer() {
  const nodes: [number, number][] = [
    [20, 22],
    [50, 18],
    [80, 26],
    [26, 62],
    [56, 52],
    [78, 74],
    [44, 84],
  ];
  const edges: [number, number][] = [
    [0, 1],
    [1, 2],
    [0, 3],
    [1, 4],
    [2, 4],
    [3, 4],
    [4, 5],
    [3, 6],
    [6, 5],
  ];
  return (
    <>
      {edges.map(([a, b]) => (
        <line
          key={`${a}-${b}`}
          x1={nodes[a]![0]}
          y1={nodes[a]![1]}
          x2={nodes[b]![0]}
          y2={nodes[b]![1]}
          className="hd-edge"
        />
      ))}
      {nodes.map(([x, y], i) => (
        <rect
          key={i}
          x={x - 6}
          y={y - 4}
          width="12"
          height="8"
          rx="1.5"
          className={i === 4 ? "hd-node hd-node-core" : "hd-node"}
        />
      ))}
      <circle r="1.6" className="hd-packet">
        <animateMotion
          dur="5.5s"
          repeatCount="indefinite"
          path="M20 22 L50 18 L56 52 L78 74 L44 84 L26 62 Z"
        />
      </circle>
    </>
  );
}

function DataLayer() {
  return (
    <>
      {[0, 1, 2].map((col) => (
        <g key={col}>
          <rect x={8 + col * 29} y="8" width="26" height="84" rx="1.5" className="hd-block" />
          {Array.from({ length: 9 }, (_, row) => (
            <rect
              key={row}
              x={11 + col * 29}
              y={14 + row * 8.6}
              width={col === 1 && row === 3 ? 20 : 14 + ((row * 7 + col * 3) % 7)}
              height="2.6"
              rx="1"
              className={col === 1 && row === 3 ? "hd-accent-soft" : "hd-ink"}
            />
          ))}
        </g>
      ))}
    </>
  );
}

export function HeroDrawing() {
  const reduced = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const [readout, setReadout] = useState<{ x: number; y: number } | null>(null);
  const { scrollYProgress } = useScroll({ target: wrap, offset: ["start start", "end start"] });
  const pointerSpread = useMotionValue(0);
  const pointerShift = useMotionValue(0);
  const intro = useMotionValue(reduced ? 0 : 70);
  const spread = useSpring(pointerSpread, { stiffness: 90, damping: 18 });
  const shift = useSpring(pointerShift, { stiffness: 90, damping: 18 });
  const introSpring = useSpring(intro, { stiffness: 40, damping: 16 });
  const gap = useTransform([scrollYProgress, spread, introSpring], ([p, s, i]) =>
    reduced
      ? BASE_GAP
      : Math.max(14, BASE_GAP + (s as number) + (i as number) - (p as number) * 120),
  );
  const o0 = useTransform(gap, () => 0);
  const o1 = useTransform(gap, (g) => -g);
  const o2 = useTransform(gap, (g) => -2 * g);

  useEffect(() => {
    if (reduced) return;
    const id = window.setTimeout(() => intro.set(0), 650);
    return () => window.clearTimeout(id);
  }, [intro, reduced]);

  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (reduced || event.pointerType !== "mouse") return;
    const r = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - r.left) / r.width - 0.5;
    const ny = (event.clientY - r.top) / r.height - 0.5;
    pointerSpread.set(-ny * 44);
    pointerShift.set(nx * 18);
    setReadout({ x: Math.round((nx + 0.5) * 1440), y: Math.round((ny + 0.5) * 900) });
  };
  const onLeave = () => {
    pointerSpread.set(0);
    pointerShift.set(0);
    setReadout(null);
  };

  return (
    <div
      className="hero-drawing"
      ref={wrap}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      aria-hidden="true"
    >
      <svg viewBox="0 0 720 660" className="hd-svg" role="presentation" focusable="false">
        <defs>
          <pattern
            id="hd-iso"
            width="40"
            height="23.09"
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${CX} ${CY})`}
          >
            <path d="M0 0 L40 23.09 M40 0 L0 23.09" className="hd-grid" />
          </pattern>
        </defs>
        <rect width="720" height="660" fill="url(#hd-iso)" className="hd-grid-fill" />
        <Plate label="Data" index={0} offset={o0} shift={shift}>
          <DataLayer />
        </Plate>
        <Plate label="Services" index={1} offset={o1} shift={shift}>
          <ServicesLayer />
        </Plate>
        <Plate label="Interface" index={2} offset={o2} shift={shift}>
          <InterfaceLayer />
        </Plate>
      </svg>
      {readout && (
        <span className="hd-readout">
          x {String(readout.x).padStart(4, "0")} · y {String(readout.y).padStart(4, "0")}
        </span>
      )}
    </div>
  );
}
