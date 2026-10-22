import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { ArrowRight, Check, Code2, Layers3, PenTool, Rocket, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { processWorkflow } from "@/data/process-workflow";
import { Reveal } from "./motion";

const stageIcons = [Search, PenTool, Code2, Rocket];

export function ProcessSection() {
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 35%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 80, damping: 25 });
  const step = processWorkflow[active];
  const Icon = stageIcons[active];
  if (!step || !Icon) return null;

  return (
    <section ref={ref} className="process-section process-workflow page-width section-space" id="process">
      <Reveal className="section-heading">
        <div><p className="section-label">/ 04 — PROCESS</p><h2>Idea. Craft. Launch.</h2></div>
        <span className="workflow-caption">ONE VISION / FOUR STAGES</span>
      </Reveal>
      <div className="workflow-scroll-track" aria-hidden="true"><motion.div style={{ scaleX: reduced ? 1 : progress }} /></div>
      <div className="workflow-stages" role="group" aria-label="Project process stages">
        {processWorkflow.map((stage, index) => {
          const StageIcon = stageIcons[index] ?? Layers3;
          return (
            <motion.div key={stage.title} initial={reduced ? false : { opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * 0.1, duration: 0.45 }}>
              <Button variant="ghost" className={`workflow-stage ${active === index ? "is-active" : ""}`} aria-pressed={active === index} aria-controls={index === 0 ? undefined : "workflow-detail"} onClick={() => setActive(index)}>
                {active === index && <motion.span className="workflow-active-line" {...(reduced ? {} : { layoutId: "workflow-stage-line" })} transition={{ type: "spring", stiffness: 250, damping: 30 }} />}
                <span className="workflow-stage-top"><span>STEP 0{index + 1}</span><StageIcon /></span>
                <span className="workflow-stage-title">{stage.title}<ArrowRight /></span>
                <span className="workflow-stage-summary">{stage.description}</span>
              </Button>
            </motion.div>
          );
        })}
      </div>
      {active !== 0 && (
      <div id="workflow-detail" className="workflow-detail">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={active} className="workflow-detail-inner" initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? { opacity: 1 } : { opacity: 0, y: -8 }} transition={{ duration: reduced ? 0 : 0.25 }}>
            <div className="workflow-visual" aria-hidden="true">
              <div className="workflow-visual-heading"><span>0{active + 1} / {step.title.toUpperCase()}</span><Layers3 size={16} /></div>
              <div className="workflow-diagram">
                <motion.div className="workflow-symbol" initial={reduced ? false : { scale: 0.8, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 160, damping: 16 }}><Icon /></motion.div>
                <div className="workflow-nodes">
                  {step.visualLabels.map((label, index) => <motion.div className="workflow-node" key={label} initial={reduced ? false : { opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: reduced ? 0 : index * 0.12 + 0.15 }}><span>0{index + 1}</span>{label}<Check size={13} /></motion.div>)}
                </div>
              </div>
              <div className="workflow-signal">{[0, 1, 2, 3, 4, 5, 6, 7].map((index) => <motion.span key={index} initial={reduced ? false : { scaleY: 0.15 }} animate={{ scaleY: 1 }} transition={{ delay: reduced ? 0 : index * 0.08, duration: 0.5 }} />)}</div>
            </div>
            <div className="workflow-copy" aria-live="polite" aria-atomic="true">
              <p className="section-label">/ 0{active + 1} — {step.title.toUpperCase()}</p><h3>{step.title}</h3><p className="workflow-description">{step.detail}</p>
              <ul className="workflow-outputs">{step.outputs.map((output) => <li key={output}><Check size={14} />{output}</li>)}</ul>
              <div className="workflow-next"><span>0{active + 1} / 04</span><Button variant="studioIcon" aria-label={`Next stage: ${processWorkflow[(active + 1) % processWorkflow.length]?.title}`} onClick={() => setActive((active + 1) % processWorkflow.length)}><ArrowRight /></Button></div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
      )}
    </section>
  );
}