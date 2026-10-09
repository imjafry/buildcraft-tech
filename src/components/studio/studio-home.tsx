import { useEffect, useState, type ReactNode, type MouseEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowUpRight, ArrowRight, Menu, X, Command, Globe, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { OrbitArt } from './orbit-art';
import { services, socialLinks, statistics, studio } from '@/data/studio';

type Panel = 'about' | 'process' | 'contact' | 'command' | null;

function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const reduced = useReducedMotion();
  return <motion.div className={className} initial={reduced ? false : { opacity: 0, y: 25 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.6 }}>{children}</motion.div>;
}

function Ticker({ tech = false }: { tech?: boolean }) {
  const content = tech ? 'REACT ✦ NEXT.JS ✦ TYPESCRIPT ✦ NODE ✦ VUE ✦ TAILWIND ✦ MYSQL ✦ POSTGRES ✦ ' : 'AVAILABLE FOR Q4 PROJECTS /// WEB APPS /// SAAS /// DASHBOARDS /// E-COMMERCE /// APIs /// ';
  return <div className={tech ? 'tech-band' : 'top-ticker'} aria-label={content}><div className="marquee-track" aria-hidden="true">{[0, 1, 2, 3].map(i => <span key={i}>{content}</span>)}</div></div>;
}

export function StudioHome() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setPanel(current => current === 'command' ? null : 'command'); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
  const openPanel = (next: Panel) => { setMenuOpen(false); setPanel(next); };
  const scrollToServices = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    setMenuOpen(false);
    setPanel(null);
    window.setTimeout(() => document.getElementById('services')?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' }), 50);
  };
  return (
    <div className="studio-site">
      <a href="#main" className="skip-link">Skip to content</a>
      <Ticker />
      <header className="site-header page-width">
        <a href="/" className="wordmark" aria-label="Company home">{studio.name}<sup>®</sup></a>
        <nav className="desktop-nav" aria-label="Main navigation">
          <Button asChild variant="link"><a href={socialLinks[0].href} target="_blank" rel="noopener noreferrer">/ work <ArrowUpRight /></a></Button>
          <Button asChild variant="link"><a href="#services" onClick={scrollToServices}>/ services</a></Button>
          <Button variant="link" onClick={() => openPanel('process')}>/ process</Button>
          <Button variant="link" onClick={() => openPanel('about')}>/ about</Button>
        </nav>
        <div className="header-actions"><Button variant="studio" onClick={() => openPanel('contact')}>Start a project <ArrowUpRight /></Button><Button className="mobile-menu-toggle" variant="studioIcon" aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</Button></div>
      </header>
      {menuOpen && <nav className="mobile-nav page-width" aria-label="Mobile navigation"><a href={socialLinks[0].href} target="_blank" rel="noopener noreferrer" onClick={() => setMenuOpen(false)}>/ work <ArrowUpRight /></a><a href="#services" onClick={scrollToServices}>/ services <ArrowRight /></a><Button variant="link" onClick={() => openPanel('process')}>/ process <ArrowRight /></Button><Button variant="link" onClick={() => openPanel('about')}>/ about <ArrowRight /></Button></nav>}
      <main id="main">
        <section className="hero page-width" aria-labelledby="hero-title">
          <div className="hero-topline"><span className="availability"><span className="status-dot" />{studio.availability}</span><span className="hero-edition">INDEPENDENT STUDIO / WORLDWIDE</span></div>
          <div className="hero-main">
            <div className="hero-copy">
              <h1 id="hero-title">{['We engineer', 'digital products', 'that scale'].map((line, index) => <span className="headline-mask" key={line}><motion.span className={index === 1 ? 'headline-line outlined' : 'headline-line'} initial={reduced ? false : { y: '110%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.12 + index * 0.15, duration: 0.75 }}>{line}{index === 2 && <span className="cursor-blink">_</span>}</motion.span></span>)}</h1>
              <Reveal className="hero-support"><p>{studio.description}</p><div className="hero-buttons"><Button variant="studio" asChild><a href={socialLinks[0].href} target="_blank" rel="noopener noreferrer">See our work <ArrowDown /></a></Button><Button variant="studioOutline" onClick={() => openPanel('contact')}>Book a call <ArrowUpRight /></Button></div></Reveal>
            </div>
            <OrbitArt />
          </div>
          <div className="hero-bottomline"><span><Globe size={13} /> DHAKA, BD · WORKING EVERYWHERE</span><a href="#services">SCROLL TO EXPLORE <ArrowDown size={14} /></a></div>
          <Reveal className="stats-strip">{statistics.map((stat, index) => <div className="stat" key={stat.label}><span className="stat-index">/ 0{index + 1}</span><span className="stat-value">{stat.value}</span><span className="stat-label">{stat.label}</span></div>)}</Reveal>
        </section>
        <Ticker tech />
        <section id="services" className="services-section page-width" aria-labelledby="services-title">
          <Reveal className="section-heading"><div><p className="section-label">/ 01 — SERVICES</p><h2 id="services-title">Good ideas.<br /><span className="text-muted-foreground">Great engineering.</span></h2></div><p className="section-intro">From a blank canvas to a product<br className="desktop-break" /> your customers can't live without.</p></Reveal>
          <div className="service-list">{services.map(service => <Reveal key={service.number}><a className="service-row" href="#" onClick={event => { event.preventDefault(); openPanel('contact'); }}><span className="service-number">{service.number}</span><div className="service-content"><h3>{service.title}</h3><p>{service.description}</p></div><span className="service-tags">{service.tags}</span><span className="service-arrow"><ArrowUpRight /></span></a></Reveal>)}</div>
          <div className="services-bottom"><span><Plus size={15} /> BUILT WITH PURPOSE. ENGINEERED TO LAST.</span><Button variant="link" onClick={() => openPanel('contact')}>Have something in mind? <ArrowUpRight /></Button></div>
        </section>
      </main>
      <Dialog open={panel !== null} onOpenChange={open => { if (!open) setPanel(null); }}><DialogContent className="studio-dialog"><DialogTitle>{panel === 'about' ? studio.owner : panel === 'process' ? 'From idea to launch.' : panel === 'command' ? 'Go somewhere.' : "Let's build."}</DialogTitle><DialogDescription>{panel === 'about' ? 'Full-stack developer · Dhaka, Bangladesh · Worldwide' : panel === 'process' ? 'A clear process. A shared ambition.' : panel === 'command' ? 'Studio navigation' : 'Full-stack engineering for your next big idea.'}</DialogDescription>
        {panel === 'about' && <><p className="dialog-copy">I’m Jafry Mondol Deep, a full-stack developer building digital products for startups and brands worldwide. My toolkit spans JavaScript, TypeScript, React, Next.js, Vue, Tailwind, Node.js, Express, MySQL, PHP, Spring Boot and OpenCart.</p><Socials /></>}
        {panel === 'process' && <ol className="process-list">{[{ title: 'Discover', text: 'Understand your business, users and the problem worth solving.' }, { title: 'Design', text: 'Define the experience, structure and visual direction.' }, { title: 'Build', text: 'Engineer, test and refine the product together.' }, { title: 'Launch', text: 'Ship confidently and prepare for what comes next.' }].map((step, i) => <li key={step.title}><span>0{i + 1}</span><div><h3>{step.title}</h3><p>{step.text}</p></div></li>)}</ol>}
        {panel === 'contact' && <><p className="dialog-copy">Based in {studio.location}. Working with clients worldwide.</p><div className="contact-placeholder">{studio.email}</div><p className="dialog-note">[CONTACT EMAIL AND BOOKING LINK TO BE ADDED]</p><Socials /></>}
        {panel === 'command' && <div className="command-links"><Button variant="ghost" asChild><a href="#services" onClick={() => setPanel(null)}>Services <ArrowRight /></a></Button><Button variant="ghost" asChild><a href={socialLinks[0].href} target="_blank" rel="noopener noreferrer">Current portfolio <ArrowUpRight /></a></Button><Button variant="ghost" onClick={() => setPanel('about')}>About <ArrowRight /></Button><Button variant="ghost" onClick={() => setPanel('process')}>Process <ArrowRight /></Button><Button variant="ghost" onClick={() => setPanel('contact')}>Start a project <ArrowUpRight /></Button></div>}
      </DialogContent></Dialog>
      <Button className="command-trigger" variant="studioIcon" aria-label="Open navigation palette" title="Navigation (Ctrl / Cmd + K)" onClick={() => setPanel('command')}><Command size={16} /><span>K</span></Button>
    </div>
  );
}

function Socials() { return <div className="social-links">{socialLinks.map(link => <Button variant="studioOutline" asChild key={link.label}><a href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<ArrowUpRight /></a></Button>)}</div>; }