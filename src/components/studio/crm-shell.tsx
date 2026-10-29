import { BrandLogo } from "./brand-logo";
import { useState } from "react";
import { Link, Outlet } from "@tanstack/react-router";
import { Menu, X, ArrowUpRight, LayoutDashboard, KanbanSquare, Users, Building2, FolderKanban, Receipt, Star, Settings, CheckSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { studio } from "@/data/studio";
const links = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/pipeline", label: "Pipeline", icon: KanbanSquare },
  { to: "/admin/leads", label: "Leads", icon: Users },
  { to: "/admin/clients", label: "Clients", icon: Building2 },
  { to: "/admin/projects", label: "Projects", icon: FolderKanban },
  { to: "/admin/invoices", label: "Invoices", icon: Receipt },
  { to: "/admin/tasks", label: "Tasks", icon: CheckSquare },
  { to: "/admin/reviews", label: "Reviews", icon: Star },
  { to: "/admin/settings", label: "Settings", icon: Settings },
] as const;
export function CrmShell() {
  const [open, setOpen] = useState(false);
  return (
    <div className="crm-layout">
      <div className="crm-mobile-bar">
        <Link to="/" className="wordmark">
<BrandLogo />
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
                <link.icon size={16} />
                {link.label}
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
