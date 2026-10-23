import { useRef } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion, useScroll } from "framer-motion";
import { ArrowUpRight, Code2, LayoutDashboard, ShoppingBag, Braces } from "lucide-react";
import { services } from "@/data/studio";
import { Reveal } from "./motion";

const icons = [Code2, LayoutDashboard, ShoppingBag, Braces];

function ServiceVisual({ index }: { index: number }) {
  const Icon = icons[index] ?? Code2;
  return (
    <div className={`service-blueprint service-blueprint-${index}`} aria-hidden="true">
      <div className="service-blueprint-bar"><span /><span /><span /><i /></div>
      <div className="service-blueprint-body">
        <div className="service-blueprint-icon"><Icon strokeWidth={1.3} /></div>
        <div className="service-blueprint-lines"><i /><i /><i /></div>
        <div className="service-blueprint-modules"><span /><span /><span /></div>
      </div>
      <span className="service-blueprint-coordinate">BC / 0{index + 1}</span>
    </div>
  );
}

function ServiceItem({ service, index }: { service: (typeof services)[number]; index: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "end 45%"] });
  return (
    <motion.div ref={ref} className="premium-service-item"
      initial={reduced ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}>
      <motion.div className="service-reading-line" style={{ scaleX: reduced ? 1 : scrollYProgress }} aria-hidden="true" />
      <Link to="/contact" className="premium-service-link" aria-label={`Discuss ${service.title.toLowerCase()}`}>
        <span className="premium-service-number">{service.number}<span>/</span></span>
        <div className="premium-service-copy">
          <h3>{service.title}</h3>
          <p>{service.description}</p>
          <div className="premium-service-stack">{service.tags.split(" / ").map(tag => <span key={tag}>{tag}</span>)}</div>
        </div>
        <ServiceVisual index={index} />
        <span className="premium-service-arrow"><ArrowUpRight strokeWidth={1.5} /></span>
      </Link>
    </motion.div>
  );
}

export function ServiceSection() {
  return (
    <section className="services-section premium-services page-width" id="services" aria-labelledby="services-title">
      <Reveal className="section-heading">
        <div><p className="section-label">/ 01 — SERVICES</p><h2 id="services-title">What we <span>build</span></h2></div>
        <span className="services-edition">ENGINEERING / DESIGN / DELIVERY</span>
      </Reveal>
      <div className="premium-service-list">{services.map((service, index) => <ServiceItem key={service.number} service={service} index={index} />)}</div>
    </section>
  );
}