import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Play } from "lucide-react";
import { liRunWorker, liStatus } from "@/lib/lead-intel.functions";
import { WEBSITE_STATUS_LABEL, scoreCategory } from "@/lib/lead-intel/constants";
import { Badge, Spinner } from "../ui";

export const LI_TABS = [
  { to: "/admin/lead-intel", label: "Overview", exact: true },
  { to: "/admin/lead-intel/discovery", label: "Discovery" },
  { to: "/admin/lead-intel/leads", label: "Leads" },
  { to: "/admin/lead-intel/whatsapp", label: "WhatsApp" },
  { to: "/admin/lead-intel/campaigns", label: "Campaigns" },
  { to: "/admin/lead-intel/automation", label: "Automation" },
  { to: "/admin/lead-intel/analytics", label: "Analytics" },
  { to: "/admin/lead-intel/providers", label: "AI providers" },
  { to: "/admin/lead-intel/mailbox", label: "Mailbox" },
  { to: "/admin/lead-intel/settings", label: "Settings" },
] as const;

export function LiSubNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname }).replace(/\/+$/, "");
  return (
    <nav className="li-subnav" aria-label="Lead intelligence">
      {LI_TABS.map((t) => {
        const active = "exact" in t ? pathname === t.to : pathname.startsWith(t.to);
        return (
          <Link
            key={t.to}
            to={t.to}
            aria-current={active ? "page" : undefined}
            data-active={active || undefined}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function useLiStatus() {
  return useQuery({ queryKey: ["li", "status"], queryFn: () => liStatus(), staleTime: 60_000 });
}

export function ScoreBadge({ score }: { score: number | null | undefined }) {
  const c = scoreCategory(score);
  return (
    <span className="li-score" data-tone={c.tone} title={c.label}>
      {score ?? "—"}
    </span>
  );
}

export function WebsiteBadge({ status }: { status: string }) {
  const tone =
    status === "good"
      ? "muted"
      : status === "unknown"
        ? "muted"
        : ["none", "broken", "free_subdomain"].includes(status)
          ? "danger"
          : "warn";
  return <Badge tone={tone}>{WEBSITE_STATUS_LABEL[status] ?? status}</Badge>;
}

export function VerifyBadge({ status, kind }: { status: string; kind: "email" | "whatsapp" }) {
  if (status === "verified") return <Badge tone="lime">Verified</Badge>;
  if (kind === "whatsapp" && status === "phone_only") return <Badge tone="muted">Phone only</Badge>;
  if (status === "unverified") return <Badge tone="warn">Unverified</Badge>;
  return <Badge tone="muted">None</Badge>;
}

export const LEAD_TONE: Record<string, "neutral" | "lime" | "warn" | "danger" | "info" | "muted"> =
  {
    discovered: "muted",
    verifying: "info",
    verified: "neutral",
    qualified: "lime",
    rejected: "danger",
    excluded: "muted",
  };

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className="ad-switch">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}

export function ChipSelect({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
  label: string;
}) {
  return (
    <div className="li-chips" role="group" aria-label={label}>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function downloadBase64(filename: string, mime: string, base64: string) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied to clipboard.");
  } catch {
    toast.error("Could not copy. Select the text and copy it manually.");
  }
}

/**
 * Processes queued background jobs from this browser tab while it is open, so searches move
 * even before a cron schedule is configured. Uses the same leased worker as the cron endpoint.
 */
export function useWorkerPump(active: boolean, intervalMs = 6000) {
  const qc = useQueryClient();
  const running = useRef(false);
  const [last, setLast] = useState<{ processed: number; remaining: number } | null>(null);
  useEffect(() => {
    if (!active) return;
    let stop = false;
    const tick = async () => {
      if (running.current || stop || document.hidden) return;
      running.current = true;
      try {
        const r = await liRunWorker({ data: { budgetMs: 15_000 } });
        if (r.ok) {
          setLast({ processed: r.report.processed, remaining: r.report.remaining });
          if (r.report.processed) void qc.invalidateQueries({ queryKey: ["li"] });
        }
      } catch {
        /* next tick */
      } finally {
        running.current = false;
      }
    };
    void tick();
    const id = setInterval(() => void tick(), intervalMs);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [active, intervalMs, qc]);
  return last;
}

export function RunWorkerButton({ label = "Process queue now" }: { label?: string }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="ad-btn"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const r = await liRunWorker({ data: { budgetMs: 25_000 } }).catch((e: unknown) => ({
          ok: false as const,
          error: String(e),
        }));
        setBusy(false);
        if (!r.ok) return void toast.error(r.error);
        toast.success(
          `Processed ${r.report.processed} job(s): ${r.report.succeeded} done, ${r.report.retried} retrying, ${r.report.failed} failed. ${r.report.remaining} waiting.`,
        );
        void qc.invalidateQueries({ queryKey: ["li"] });
      }}
    >
      {busy ? <Spinner /> : <Play aria-hidden="true" />} {label}
    </button>
  );
}

export function ExternalLink({ href, children }: { href: string; children?: ReactNode }) {
  if (!href) return <>—</>;
  let safe = "";
  try {
    const u = new URL(href);
    if (u.protocol === "https:" || u.protocol === "http:") safe = u.toString();
  } catch {
    safe = "";
  }
  if (!safe) return <span>{children ?? href}</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer nofollow" className="li-ext">
      {children ?? safe.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}
    </a>
  );
}

export const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "—");
