import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion, useScroll } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { services } from "@/data/studio";
import { Reveal } from "./motion";
import { ServiceProductVisual } from "./service-product-visual";

function ServiceItem({ service, index, active }: { service: (typeof services)[number]; index: number; active: boolean }) {
  const reduced = useReducedMotion();
  return (
    <motion.div className={`service-chapter ${active ? "is-active" : ""}`}
      initial={reduced ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}>
        <div className="service-chapter-number"><span>/{service.number}</span><span>{["PRODUCT ENGINEERING", "BUSINESS INTELLIGENCE", "DIGITAL COMMERCE", "CONNECTED SYSTEMS"][index]}</span></div>
        <div className="service-chapter-copy">
          <h3><Button variant="link" asChild className="service-title-link"><Link to="/contact">{service.title}</Link></Button></h3>
          <p>{service.description}</p>
          <div className="service-chapter-stack">{service.tags.split(" / ").map(tag => <span key={tag}>{tag}</span>)}</div>
          <Button variant="link" asChild className="service-chapter-cta"><Link to="/contact">Discuss your project <ArrowUpRight size={16}/></Link></Button>
        </div>
        <div className="service-mobile-visual"><ServiceProductVisual index={index}/></div>
    </motion.div>
  );
}

export function ServiceSection() {
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 100px", "end end"] });

  useEffect(() => {
    const layout = ref.current;
    if (!layout) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const chapters = Array.from(layout.querySelectorAll<HTMLElement>(".service-chapter"));
      const pinned = layout.querySelector<HTMLElement>(".service-showcase-sticky");
      if (!pinned || !chapters.length) return;
      const anchor = 100 + pinned.offsetHeight / 2;
      let closest = 0;
      let distance = Infinity;
      chapters.forEach((chapter, index) => {
        const bounds = chapter.getBoundingClientRect();
        const nextDistance = Math.abs(bounds.top + bounds.height / 2 - anchor);
        if (nextDistance < distance) { distance = nextDistance; closest = index; }
      });
      setActive(closest);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule);
    observer.observe(layout);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return (
    <section className="services-section service-showcase page-width" id="services" aria-labelledby="services-title">
      <Reveal className="section-heading">
        <div><p className="section-label">/ 01 — SERVICES</p><h2 id="services-title">What we <span>build</span></h2></div>
        <p className="service-heading-note">From the first interaction<br />to the last line of code.</p>
      </Reveal>
      <div className="service-showcase-layout" ref={ref}>
        <div className="service-showcase-sticky"><div className="service-showcase-study"><ServiceProductVisual index={active}/><div className="service-showcase-progress"><motion.div style={{ scaleX: scrollYProgress }}/></div></div></div>
        <div className="service-chapters">{services.map((service, index) => <ServiceItem key={service.number} service={service} index={index} active={active === index}/>)}</div>
      </div>
    </section>
  );
}