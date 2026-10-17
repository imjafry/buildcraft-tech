import { BrandLogo } from "./brand-logo";
import { useState } from "react";
import { Link, Outlet } from "@tanstack/react-router";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { studio } from "@/data/studio";
const links = [
  { to: "/admin", label: "dashboard" },
  { to: "/admin/pipeline", label: "pipeline" },
  { to: "/admin/leads", label: "leads" },
  { to: "/admin/clients", label: "clients" },
  { to: "/admin/projects", label: "projects" },
  { to: "/admin/invoices", label: "invoices" },
  { to: "/admin/reviews", label: "reviews" },
  { to: "/admin/settings", label: "settings" },
] as const;
export function CrmShell() {
  const [open, setOpen] = useState(false);
  return (
    <div className="crm-layout">
      <div className="crm-mobile-bar">
        <Link to="/" className="wordmark">
<BrandLogo />
          <sup>®</sup>
        </Link>
        <Button
          variant="studioIcon"
          aria-label={open ? "Close CRM navigation" : "Open CRM navigation"}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </Button>
      </div>
      <aside className={`crm-sidebar ${open ? "is-open" : ""}`}>
        <Link to="/" className="wordmark">
<BrandLogo />
          <sup>®</sup>
        </Link>
        <nav aria-label="CRM navigation">
          {links.map((link) => (
            <Button variant="ghost" asChild key={link.to}>
              <Link
                to={link.to}
                activeOptions={{ exact: true }}
                activeProps={{ className: "crm-nav-active" }}
                onClick={() => setOpen(false)}
              >
                /{link.label}
              </Link>
            </Button>
          ))}
        </nav>
        <div className="crm-sidebar-bottom">
          <p>FRONTEND PREVIEW</p>
          <span>No sign-in or permanent storage.</span>
          <Link to="/">
            Public website <ArrowUpRight size={13} />
          </Link>
        </div>
      </aside>
      <main id="main" className="crm-main">
        <Outlet />
      </main>
    </div>
  );
}
