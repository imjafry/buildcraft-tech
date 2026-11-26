import { useState, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <header className="ad-page-head">
      <div>
        {back}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="ad-page-actions">{actions}</div>}
    </header>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return <Loader2 className="spin" aria-label={label} />;
}

export function SkeletonRows({ rows = 6, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="ad-skeleton" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="ad-skeleton-row">
          {Array.from({ length: cols }, (_, c) => (
            <span key={c} style={{ width: `${40 + ((r * 7 + c * 13) % 50)}%` }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string | undefined;
  action?: ReactNode;
}) {
  return (
    <div className="ad-empty">
      <h2>{title}</h2>
      {body && <p>{body}</p>}
      {action}
    </div>
  );
}

export function ErrorNote({ error }: { error: string }) {
  return (
    <p className="ad-error" role="alert">
      {error}
    </p>
  );
}

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "lime" | "warn" | "danger" | "info" | "muted";
  children: ReactNode;
}) {
  return <span className={`ad-badge ad-badge-${tone}`}>{children}</span>;
}

/** Side sheet for create/edit forms. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ad-sheet-overlay" />
        <Dialog.Content
          className="ad-sheet"
          data-wide={wide || undefined}
          aria-describedby={description ? "ad-sheet-desc" : undefined}
        >
          <div className="ad-sheet-head">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="ad-icon" aria-label="Close">
                <X />
              </button>
            </Dialog.Close>
          </div>
          {description && (
            <Dialog.Description id="ad-sheet-desc" className="ad-sheet-desc">
              {description}
            </Dialog.Description>
          )}
          <div className="ad-sheet-body">{children}</div>
          {footer && <div className="ad-sheet-foot">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Confirmation for destructive or irreversible actions. */
export function Confirm({
  trigger,
  title,
  body,
  confirmLabel = "Delete",
  tone = "danger",
  onConfirm,
}: {
  trigger: ReactNode;
  title: string;
  body: string;
  confirmLabel?: string;
  tone?: "danger" | "primary";
  onConfirm: () => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="ad-sheet-overlay" />
        <AlertDialog.Content className="ad-confirm">
          <AlertDialog.Title>{title}</AlertDialog.Title>
          <AlertDialog.Description>{body}</AlertDialog.Description>
          <div className="ad-confirm-actions">
            <AlertDialog.Cancel asChild>
              <button type="button" className="ad-btn">
                Cancel
              </button>
            </AlertDialog.Cancel>
            <button
              type="button"
              className={`ad-btn ${tone === "danger" ? "ad-btn-danger" : "ad-btn-primary"}`}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onConfirm();
                  setOpen(false);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy && <Spinner />} {confirmLabel}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize)
    return (
      <p className="ad-pagination-info">
        {total} {total === 1 ? "record" : "records"}
      </p>
    );
  return (
    <nav className="ad-pagination" aria-label="Pagination">
      <span>
        {page * pageSize + 1}–{Math.min(total, (page + 1) * pageSize)} of {total}
      </span>
      <button
        type="button"
        className="ad-icon"
        onClick={() => onPage(page - 1)}
        disabled={page === 0}
        aria-label="Previous page"
      >
        <ChevronLeft />
      </button>
      <span>
        Page {page + 1} / {pages}
      </span>
      <button
        type="button"
        className="ad-icon"
        onClick={() => onPage(page + 1)}
        disabled={page >= pages - 1}
        aria-label="Next page"
      >
        <ChevronRight />
      </button>
    </nav>
  );
}

export const fmtDate = (value: string | null | undefined, withTime = false) => {
  if (!value) return "—";
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(
    undefined,
    withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" },
  );
};
export const fmtMoney = (value: number | null | undefined, currency = "USD") =>
  value === null || value === undefined
    ? "—"
    : new Intl.NumberFormat(undefined, {
        style: "currency",
        currency,
        maximumFractionDigits: 2,
      }).format(Number(value));
