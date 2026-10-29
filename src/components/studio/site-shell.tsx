import { BrandLogo } from "./brand-logo";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Menu, X, Command, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { socialLinks, studio } from "@/data/studio";
const navigation = [
  { to: "/work", label: "work" },
  { to: "/services", label: "services" },
  { to: "/process", label: "process" },
  { to: "/about", label: "about" },
] as const;
export function Ticker({ tech = false }: { tech?: boolean }) {
  const text = tech
    ? "REACT ✦ NEXT.JS ✦ TYPESCRIPT ✦ NODE ✦ VUE ✦ TAILWIND ✦ MYSQL ✦ POSTGRES ✦ "
    : "AVAILABLE FOR Q4 PROJECTS /// WEB APPS /// SAAS /// DASHBOARDS /// E-COMMERCE /// APIs /// ";
  return (
    <div className={tech ? "tech-band" : "top-ticker"} aria-label={text}>
      <div className="marquee-track" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i}>{text}</span>
        ))}
      </div>
    </div>
  );
}
export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [menu, setMenu] = useState(false);
  const [command, setCommand] = useState(false);
  const [search, setSearch] = useState("");
  const reduced = useReducedMotion();
  const [hydrated, setHydrated] = useState(false);
  const cursor = useRef<HTMLDivElement>(null);
  useEffect(() => setHydrated(true), []);
  useEffect(() => {
    setMenu(false);
    setCommand(false);
  }, [pathname]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommand((open) => !open);
      }
    };
    const move = (event: MouseEvent) => {
      if (cursor.current)
        cursor.current.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    };
    window.addEventListener("keydown", key);
    window.addEventListener("mousemove", move);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("mousemove", move);
    };
  }, []);
  const links = [
    ...navigation,
    { to: "/contact", label: "contact" },
    { to: "/admin", label: "CRM preview" },
  ] as const;
  const admin = pathname.startsWith("/admin");
  return (
    <div className={admin ? "crm-site" : "studio-site"}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      {!admin && (
        <>
          {pathname === "/" && <Ticker />}
          <header className="site-header page-width">
            <Link to="/" className="wordmark">
<BrandLogo />
            </Link>
            <nav className="desktop-nav" aria-label="Main navigation">
              {navigation.map((item) => (
                <Button variant="link" asChild key={item.to}>
                  <Link to={item.to} activeProps={{ className: "nav-active" }}>
                    {item.label}
                  </Link>
                </Button>
              ))}
            </nav>
            <div className="header-actions">
              <Button variant="studio" asChild>
                <Link to="/contact">
                  Start a project <ArrowUpRight />
                </Link>
              </Button>
              <Button
                variant="studioIcon"
                className="mobile-menu-toggle"
                aria-label={menu ? "Close navigation" : "Open navigation"}
                aria-expanded={menu}
                onClick={() => setMenu(!menu)}
              >
                {menu ? <X /> : <Menu />}
              </Button>
            </div>
          </header>
          <AnimatePresence>
            {menu && (
              <motion.nav
                className="mobile-nav page-width"
                aria-label="Mobile navigation"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
              >
                {navigation.map((item) => (
                  <Link to={item.to} key={item.to}>
                    {item.label}
                    <ArrowUpRight />
                  </Link>
                ))}
                <Link to="/contact">
                  contact
                  <ArrowUpRight />
                </Link>
              </motion.nav>
            )}
          </AnimatePresence>
        </>
      )}
      <motion.div
        key={pathname}
        initial={hydrated && reduced ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35 }}
      >
        {children}
      </motion.div>
      <Dialog open={command} onOpenChange={setCommand}>
        <DialogContent className="studio-dialog">
          <DialogTitle>Go somewhere.</DialogTitle>
          <DialogDescription>Studio navigation</DialogDescription>
          <label className="search-field">
            <Search size={16} />
            <input
              autoFocus
              aria-label="Search pages"
              placeholder="Search pages…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="command-links">
            {links
              .filter((link) => link.label.toLowerCase().includes(search.toLowerCase()))
              .map((link) => (
                <Button variant="ghost" asChild key={link.to}>
                  <Link to={link.to} onClick={() => setCommand(false)}>
                    {link.label}
                    <ArrowUpRight />
                  </Link>
                </Button>
              ))}
          </div>
        </DialogContent>
      </Dialog>
      <Button
        variant="studioIcon"
        className="command-trigger"
        onClick={() => setCommand(true)}
        aria-label="Open navigation palette"
        title="Navigation (Ctrl / Cmd + K)"
      >
        <Command size={15} />
        <span>K</span>
      </Button>
      {!(hydrated && reduced) && <div className="cursor-follower" ref={cursor} aria-hidden="true" />}
    </div>
  );
}
export function Socials() {
  return (
    <div className="social-links">
      {socialLinks.map((link) => (
        <a href={link.href} key={link.label} target="_blank" rel="noopener noreferrer">
          {link.label}
          <ArrowUpRight size={12} />
        </a>
      ))}
    </div>
  );
}
export function ContactBand() {
  return (
    <footer className="contact-band">
      <div className="page-width">
        <p className="section-label">/ 05 — CONTACT</p>
        <h2>Let's build.</h2>
        <Button variant="studioInverse" asChild>
          <Link to="/contact">
            Start a project <ArrowUpRight />
          </Link>
        </Button>
        <div className="footer-bottom">
          <span>© 2026 {studio.name}</span>
          <Socials />
          <Link to="/privacy">Privacy</Link>
          <Link to="/admin">CRM preview</Link>
        </div>
      </div>
    </footer>
  );
}
