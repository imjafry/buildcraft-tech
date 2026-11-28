import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, Menu, Search, X } from "lucide-react";
import { Wordmark } from "./brand";
import { useSite } from "./site-context";
import { easeOut } from "./motion";
import { trackEvent } from "@/lib/consent";

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function useHeaderState() {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled(y > 8);
      setHidden(y > 240 && y > last + 4 ? true : y < last - 4 ? false : (h) => h);
      last = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return { scrolled, hidden };
}

export function SiteHeader() {
  const { navigation, site } = useSite();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { scrolled, hidden } = useHeaderState();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    setMenuOpen(false);
    setPaletteOpen(false);
  }, [pathname]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <header
        className="site-header"
        data-scrolled={scrolled || undefined}
        data-hidden={(hidden && !menuOpen) || undefined}
      >
        <div className="wrap site-header-inner">
          <Wordmark />
          <nav className="site-nav" aria-label="Main">
            <ul>
              {navigation.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      to={item.href}
                      className="site-nav-link"
                      activeOptions={{ exact: item.href === "/" }}
                    >
                      {item.label}
                      {active && (
                        <motion.span
                          className="site-nav-marker"
                          layoutId="nav-marker"
                          transition={
                            reduced
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 420, damping: 34 }
                          }
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="site-header-actions">
            <button
              type="button"
              className="palette-trigger"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search pages (Ctrl or Cmd + K)"
            >
              <Search aria-hidden="true" />
              <kbd>⌘K</kbd>
            </button>
            <Link to="/contact" className="btn btn-primary btn-sm header-cta">
              Start a project
            </Link>
            <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
              <Dialog.Trigger asChild>
                <button type="button" className="icon-btn menu-trigger" aria-label="Open menu">
                  <Menu />
                </button>
              </Dialog.Trigger>
              <AnimatePresence>
                {menuOpen && (
                  <Dialog.Portal forceMount>
                    <Dialog.Content forceMount asChild aria-describedby={undefined}>
                      <motion.div
                        className="mobile-menu"
                        initial={reduced ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }}
                        animate={reduced ? { opacity: 1 } : { clipPath: "inset(0 0 0% 0)" }}
                        exit={reduced ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }}
                        transition={{ duration: 0.6, ease: easeOut }}
                      >
                        <Dialog.Title className="sr-only">Menu</Dialog.Title>
                        <div className="wrap mobile-menu-top">
                          <Wordmark />
                          <Dialog.Close asChild>
                            <button type="button" className="icon-btn" aria-label="Close menu">
                              <X />
                            </button>
                          </Dialog.Close>
                        </div>
                        <nav className="wrap mobile-menu-nav" aria-label="Mobile">
                          <ul>
                            {[
                              { label: "Home", href: "/" },
                              ...navigation,
                              { label: "Contact", href: "/contact" },
                            ].map((item, i) => (
                              <motion.li
                                key={item.href}
                                initial={reduced ? false : { opacity: 0, y: 28 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{
                                  delay: 0.18 + i * 0.05,
                                  duration: 0.6,
                                  ease: easeOut,
                                }}
                              >
                                <Link to={item.href} activeOptions={{ exact: item.href === "/" }}>
                                  {item.label}
                                  <ArrowUpRight aria-hidden="true" />
                                </Link>
                              </motion.li>
                            ))}
                          </ul>
                        </nav>
                        <div className="wrap mobile-menu-foot">
                          <p
                            className="availability"
                            data-open={site.availabilityOpen || undefined}
                          >
                            <span aria-hidden="true" />
                            {site.availability}
                          </p>
                          {site.email && (
                            <a href={`mailto:${site.email}`} className="text-link">
                              {site.email}
                            </a>
                          )}
                        </div>
                      </motion.div>
                    </Dialog.Content>
                  </Dialog.Portal>
                )}
              </AnimatePresence>
            </Dialog.Root>
          </div>
        </div>
      </header>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </>
  );
}

function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { navigation, services, projects } = useSite();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const navigate = useNavigate();
  const items = useMemo(
    () => [
      { label: "Home", href: "/", group: "Pages" },
      ...navigation.map((n) => ({ label: n.label, href: n.href, group: "Pages" })),
      { label: "Contact", href: "/contact", group: "Pages" },
      { label: "Privacy", href: "/privacy", group: "Pages" },
      ...services.map((s) => ({ label: s.title, href: `/services#${s.slug}`, group: "Services" })),
      ...projects.map((p) => ({ label: p.title, href: `/work/${p.slug}`, group: "Work" })),
    ],
    [navigation, services, projects],
  );
  const results = items.filter((item) =>
    item.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  useEffect(() => setIndex(0), [query, open]);
  const go = (href: string) => {
    onOpenChange(false);
    setQuery("");
    void navigate({ to: href });
  };
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="palette-overlay" />
        <Dialog.Content className="palette" aria-describedby={undefined}>
          <Dialog.Title className="sr-only">Go to a page</Dialog.Title>
          <label className="palette-search">
            <Search aria-hidden="true" />
            <span className="sr-only">Search pages</span>
            <input
              autoFocus
              value={query}
              placeholder="Go to…"
              role="combobox"
              aria-expanded="true"
              aria-controls="palette-results"
              aria-activedescendant={results[index] ? `palette-${index}` : undefined}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setIndex((i) => Math.min(i + 1, results.length - 1));
                }
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setIndex((i) => Math.max(i - 1, 0));
                }
                if (e.key === "Enter" && results[index]) go(results[index].href);
              }}
            />
          </label>
          <ul id="palette-results" role="listbox" className="palette-results">
            {results.map((item, i) => (
              <li
                key={item.href + item.label}
                id={`palette-${i}`}
                role="option"
                aria-selected={i === index}
                onMouseEnter={() => setIndex(i)}
                onClick={() => go(item.href)}
              >
                <span>{item.label}</span>
                <small>{item.group}</small>
              </li>
            ))}
            {!results.length && <li className="palette-empty">No pages match “{query}”.</li>}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function SiteFooter() {
  const { site, footer, navigation, services } = useSite();
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-cta">
          <h2 className="footer-headline">{footer.headline}</h2>
          <div className="footer-cta-side">
            <p>{footer.body}</p>
            <div className="footer-cta-actions">
              <Link to="/contact" className="btn btn-primary">
                Start a project <ArrowUpRight className="arrow" aria-hidden="true" />
              </Link>
              {site.email && (
                <a className="btn btn-ghost" href={`mailto:${site.email}`}>
                  {site.email}
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="footer-grid">
          <div className="footer-brand">
            <Wordmark />
            <p>{site.description}</p>
            <p className="availability" data-open={site.availabilityOpen || undefined}>
              <span aria-hidden="true" />
              {site.availability} · {site.location}
            </p>
          </div>
          <nav aria-label="Footer">
            <h3>Studio</h3>
            <ul>
              <li>
                <Link to="/">Home</Link>
              </li>
              {navigation.map((n) => (
                <li key={n.href}>
                  <Link to={n.href}>{n.label}</Link>
                </li>
              ))}
              <li>
                <Link to="/contact">Contact</Link>
              </li>
            </ul>
          </nav>
          <div>
            <h3>Services</h3>
            <ul>
              {services.map((s) => (
                <li key={s.slug}>
                  <Link to="/services" hash={s.slug}>
                    {s.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Elsewhere</h3>
            <ul>
              {site.socials.map((s) => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer">
                    {s.label} <ArrowUpRight aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="footer-legal">
          <span>
            © {year} {site.name} · {site.founder}
          </span>
          <Link to="/privacy">Privacy</Link>
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const main = useRef<HTMLElement>(null);
  // Conversion signals for GA4: email link clicks and "start a project" CTA clicks.
  // Clicks are intent, not leads — successful form submissions send `generate_lead`.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!link) return;
      const href = link.getAttribute("href") ?? "";
      if (href.startsWith("mailto:")) trackEvent("contact_email_click");
      else if (href === "/contact" || href.startsWith("/contact?"))
        trackEvent("start_project_click", { link_path: window.location.pathname });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  // Move focus to the page on client navigation so screen readers announce the new page.
  useEffect(() => {
    if (main.current && document.activeElement !== document.body)
      main.current.focus({ preventScroll: true });
  }, [pathname]);
  return (
    <div className="site">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" ref={main} tabIndex={-1} className="site-main">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
