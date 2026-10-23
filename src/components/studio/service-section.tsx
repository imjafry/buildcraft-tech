import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useInView, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { services } from "@/data/studio";
import { Reveal } from "./motion";
import { ServiceProductVisual } from "./service-product-visual";

function ServiceItem({ service, index, active, onActivate }: { service: (typeof services)[number]; index: number; active: boolean; onActivate: (index: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const inView = useInView(ref, { margin: "-30% 0px -40% 0px" });
  useEffect(() => { if (inView) onActivate(index); }, [inView, index, onActivate]);
  return (
    <motion.div ref={ref} className={`service-chapter ${active ? "is-active" : ""}`}
      initial={reduced ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}>
        <div className="service-chapter-number"><span>/{service.number}</span><span>{["PRODUCT ENGINEERING", "BUSINESS INTELLIGENCE", "DIGITAL COMMERCE", "CONNECTED SYSTEMS"][index]}</span></div>
        <div className="service-chapter-copy">
          <h3>{service.title}</h3>
          <p>{service.description}</p>
          <div className="service-chapter-stack">{service.tags.split(" / ").map(tag => <span key={tag}>{tag}</span>)}</div>
          <Button variant="link" asChild className="service-chapter-cta"><Link to="/contact" onFocus={() => onActivate(index)}>Discuss your project <ArrowUpRight size={16}/></Link></Button>
        </div>
        <div className="service-mobile-visual"><ServiceProductVisual index={index}/></div>
    </motion.div>
  );
}

export function ServiceSection() {
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start center", "end center"] });
  const progress = useSpring(scrollYProgress, { stiffness: 100, damping: 30 });
  const y = useTransform(progress, [0, 1], [18, -18]);
  return (
    <section className="services-section service-showcase page-width" id="services" aria-labelledby="services-title">
      <Reveal className="section-heading">
        <div><p className="section-label">/ 01 — SERVICES</p><h2 id="services-title">What we <span>build</span></h2></div>
        <p className="service-heading-note">From the first interaction<br />to the last line of code.</p>
      </Reveal>
      <div className="service-showcase-layout" ref={ref}>
        <div className="service-showcase-sticky"><motion.div style={{ y: reduced ? 0 : y }}><ServiceProductVisual index={active}/></motion.div><div className="service-showcase-progress"><motion.div style={{ scaleX: reduced ? 1 : progress }}/></div></div>
        <div className="service-chapters">{services.map((service, index) => <ServiceItem key={service.number} service={service} index={index} active={active === index} onActivate={setActive}/>)}</div>
      </div>
    </section>
  );
}