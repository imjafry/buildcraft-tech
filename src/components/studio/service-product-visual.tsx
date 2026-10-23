import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check, Code2, Command, Layers, Plus, Search, ShoppingBag } from "lucide-react";

function ProductInterface({ index }: { index: number }) {
  if (index === 3) return <div className="product-api">
    <div className="api-endpoint"><span>POST</span> /v1/products <span className="api-success">200 OK</span></div>
    <div className="api-code"><span>01</span><p>{"{"}</p><span>02</span><p>&nbsp; <em>"status"</em>: <b>"success"</b>,</p><span>03</span><p>&nbsp; <em>"data"</em>: {"{"}</p><span>04</span><p>&nbsp; &nbsp; <em>"id"</em>: <b>"prod_024"</b>,</p><span>05</span><p>&nbsp; &nbsp; <em>"connected"</em>: <b>true</b></p><span>06</span><p>&nbsp; {"}"}</p><span>07</span><p>{"}"}</p></div>
    <div className="api-flow"><span><Code2 /> Client</span><i /><span><Layers /> API</span><i /><span><Check /> Data</span></div>
  </div>;
  if (index === 2) return <div className="product-store">
    <div className="product-ui-heading"><strong>Objects.</strong><ShoppingBag size={16} /></div>
    <div className="store-items">{[0, 1, 2].map(n => <div key={n}><div className={`store-object store-object-${n}`}><div /><span /></div><p>{["Form / 01", "Arc / 02", "Fold / 03"][n]}<Plus size={12} /></p></div>)}</div>
    <div className="store-bottom"><span>Considered design.<br />Seamless commerce.</span><ArrowUpRight /></div>
  </div>;
  return <div className="product-app">
    <aside className="product-sidebar"><Command size={18} /><span className="is-selected"><Layers size={14} /></span><span><Code2 size={14} /></span><span><ShoppingBag size={14} /></span><i /></aside>
    <div className="product-app-main">
      <div className="product-ui-heading"><strong>{index === 1 ? "Analytics" : "Workspace"}</strong><Search size={13} /></div>
      <div className="product-ui-subheading">{index === 1 ? "Performance overview" : "Your next release"}<span>↗</span></div>
      {index === 1 ? <><div className="product-metrics"><div><span>Revenue</span><strong>$24,680</strong></div><div><span>Growth</span><strong>+32.8%</strong></div></div><div className="product-chart"><svg viewBox="0 0 300 110" fill="none"><path className="chart-rule" d="M0 20H300M0 55H300M0 90H300"/><motion.path className="chart-line" d="M0 95L25 85L50 90L75 60L100 68L125 45L150 55L175 30L200 40L225 15L250 25L275 10L300 5" initial={{pathLength:0}} animate={{pathLength:1}} transition={{duration:1.2}} /></svg><div><span>MON</span><span>WED</span><span>FRI</span><span>SUN</span></div></div></> : <><div className="product-release"><span>SPRINT 04</span><strong>Make room<br />for what's next.</strong><div><span>In progress</span><span>08 / 12</span></div><i /></div><div className="product-tasks">{["Design system", "Application build", "Launch checklist"].map((task,n) => <div key={task}><span className={n === 0 ? "task-complete" : ""}>{n === 0 && <Check size={10}/>}</span>{task}<i /></div>)}</div></>}
    </div>
  </div>;
}

export function ServiceProductVisual({ index }: { index: number }) {
  const reduced = useReducedMotion();
  return <div className="service-product-scene" aria-hidden="true">
    <div className="product-scene-grid" />
    <div className="product-scene-cross cross-top">+</div><div className="product-scene-cross cross-bottom">+</div>
    <div className="product-window">
      <div className="product-window-bar"><div><i /><i /><i /></div><span>buildcraft / {['application', 'analytics', 'commerce', 'infrastructure'][index]}</span><span>↗</span></div>
      <div className="product-window-content"><AnimatePresence mode="wait" initial={false}><motion.div key={index} initial={reduced ? false : { opacity: 0, y: 16, filter: "blur(4px)" }} animate={{opacity:1,y:0,filter:"blur(0px)"}} exit={reduced ? {} : {opacity:0,y:-12}} transition={{duration:.35}}><ProductInterface index={index}/></motion.div></AnimatePresence></div>
    </div>
    <div className="product-scene-caption"><span>DESIGN → ENGINEERING → DELIVERY</span><span>0{index + 1} / 04</span></div>
  </div>;
}