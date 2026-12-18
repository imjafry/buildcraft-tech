import { useEffect, useState, type ReactNode } from "react";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Popover from "@radix-ui/react-popover";
import {
  Activity,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  CheckSquare,
  FileText,
  FolderKanban,
  Globe,
  HelpCircle,
  Image,
  KanbanSquare,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  MessageSquareQuote,
  Radar,
  Receipt,
  Search,
  Settings,
  Timer,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { BrandCube } from "@/components/site/brand";
import { db } from "./session";
import { fmtDate } from "./ui";

const groups: {
  label: string;
  items: {
    to: string;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: "challenge" | "leads";
  }[];
}[] = [
  { label: "Overview", items: [{ to: "/admin", label: "Dashboard", icon: LayoutDashboard }] },
  {
    label: "Sales",
    items: [
      { to: "/admin/challenge", label: "24-hour challenge", icon: Timer, badge: "challenge" },
      { to: "/admin/leads", label: "Leads", icon: Users, badge: "leads" },
      { to: "/admin/pipeline", label: "Pipeline", icon: KanbanSquare },
      { to: "/admin/clients", label: "Clients", icon: Building2 },
    ],
  },
  {
    label: "Lead intelligence",
    items: [{ to: "/admin/lead-intel", label: "AI Lead Intelligence", icon: Radar }],
  },
  {
    label: "Delivery",
    items: [
      { to: "/admin/projects", label: "Client projects", icon: BriefcaseBusiness },
      { to: "/admin/tasks", label: "Tasks", icon: CheckSquare },
      { to: "/admin/invoices", label: "Invoices", icon: Receipt },
    ],
  },
  {
    label: "Website",
    items: [
      { to: "/admin/content", label: "Content", icon: FileText },
      { to: "/admin/portfolio", label: "Portfolio", icon: FolderKanban },
      { to: "/admin/services", label: "Services", icon: Wrench },
      { to: "/admin/process", label: "Process", icon: ListOrdered },
      { to: "/admin/faqs", label: "FAQs", icon: HelpCircle },
      { to: "/admin/guides", label: "Guides", icon: BookOpen },
      { to: "/admin/reviews", label: "Testimonials", icon: MessageSquareQuote },
      { to: "/admin/media", label: "Media", icon: Image },
      { to: "/admin/seo", label: "SEO", icon: Search },
    ],
  },
  {
    label: "System",
    items: [
      { to: "/admin/activity", label: "Activity log", icon: Activity },
      { to: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];

function useBadges() {
  return useQuery({
    queryKey: ["dashboard", "badges"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const supabase = db();
      const [c, l] = await Promise.all([
        supabase
          .from("challenge_submissions")
          .select("id", { count: "exact", head: true })
          .eq("status", "new"),
        supabase.from("leads").select("id", { count: "exact", head: true }).eq("stage", "New"),
      ]);
      return { challenge: c.count ?? 0, leads: l.count ?? 0 };
    },
  });
}

function Notifications() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["dashboard", "notifications"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await db()
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(15);
      if (error) throw error;
      return data;
    },
  });
  const unread = (data ?? []).filter((n) => !n.read_at).length;
  const markAll = async () => {
    await db()
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .is("read_at", null);
    void qc.invalidateQueries({ queryKey: ["dashboard", "notifications"] });
  };
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className="ad-icon ad-bell"
          aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        >
          <Bell />
          {unread > 0 && <span className="ad-dot">{unread}</span>}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="ad-popover" align="end" sideOffset={8}>
          <div className="ad-popover-head">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button
                type="button"
                className="ad-btn ad-btn-sm ad-btn-ghost"
                onClick={() => void markAll()}
              >
                Mark all read
              </button>
            )}
          </div>
          <ul className="ad-notes">
            {(data ?? []).map((n) => (
              <li key={n.id} data-unread={!n.read_at || undefined}>
                <Link
                  to={n.link || "/admin"}
                  onClick={() =>
                    void db()
                      .from("notifications")
                      .update({ read_at: new Date().toISOString() })
                      .eq("id", n.id)
                      .then(() =>
                        qc.invalidateQueries({ queryKey: ["dashboard", "notifications"] }),
                      )
                  }
                >
                  <strong>{n.title}</strong>
                  {n.body && <span>{n.body}</span>}
                  <small>
                    {fmtDate(n.created_at, true)}
                    {n.email_status === "not_configured" ? " · email off" : ""}
                  </small>
                </Link>
              </li>
            ))}
            {!data?.length && <li className="ad-muted">No notifications yet.</li>}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function AdminShell({ email, children }: { email: string; children?: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const badges = useBadges();
  useEffect(() => setOpen(false), [pathname]);
  const active = (to: string) =>
    to === "/admin" ? pathname === "/admin" || pathname === "/admin/" : pathname.startsWith(to);
  const signOut = async () => {
    await db().auth.signOut();
    window.location.assign("/admin/login");
  };
  return (
    <div className="ad">
      <a href="#ad-main" className="skip-link">
        Skip to content
      </a>
      <aside className="ad-side" data-open={open || undefined}>
        <div className="ad-side-head">
          <Link to="/admin" className="ad-brand">
            <BrandCube size={24} />
            <span>
              BuildCraft <small>Studio</small>
            </span>
          </Link>
          <button
            type="button"
            className="ad-icon ad-side-close"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <X />
          </button>
        </div>
        <nav aria-label="Admin">
          {groups.map((g) => (
            <div key={g.label} className="ad-nav-group">
              <p>{g.label}</p>
              <ul>
                {g.items.map((item) => {
                  const count = item.badge ? badges.data?.[item.badge] : 0;
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        activeOptions={{ exact: item.to === "/admin" }}
                        data-active={active(item.to) || undefined}
                      >
                        <item.icon aria-hidden="true" />
                        <span>{item.label}</span>
                        {count ? <em aria-label={`${count} new`}>{count}</em> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="ad-side-foot">
          <a href="/" target="_blank" rel="noopener">
            <Globe aria-hidden="true" /> View website
          </a>
          <p title={email}>{email}</p>
          <button type="button" onClick={() => void signOut()}>
            <LogOut aria-hidden="true" /> Sign out
          </button>
        </div>
      </aside>
      {open && <div className="ad-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <div className="ad-main-col">
        <header className="ad-top">
          <button
            type="button"
            className="ad-icon ad-menu"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </button>
          <span className="ad-top-title">Studio admin</span>
          <Notifications />
        </header>
        <main id="ad-main" className="ad-main">
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
