import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, KeyRound, Plus, Star, Trash2, X } from "lucide-react";
import { liKeyAction, liSaveKey, liTestProvider } from "@/lib/lead-intel.functions";
import { TASKS } from "@/lib/lead-intel/constants";
import type { Database } from "@/lib/supabase/database.types";
import { db, friendlyError } from "../session";
import {
  Badge,
  Confirm,
  ErrorNote,
  PageHeader,
  Sheet,
  SkeletonRows,
  Spinner,
  fmtDate,
} from "../ui";
import { Switch, useLiStatus } from "./shared";

type Provider = Database["public"]["Tables"]["li_providers"]["Row"];
type Key = Database["public"]["Tables"]["li_api_keys"]["Row"];

const SETTING_FIELDS: Record<
  string,
  { key: string; label: string; type?: "number" | "select"; options?: string[]; hint?: string }[]
> = {
  openai_compatible: [
    {
      key: "base_url",
      label: "Base URL",
      hint: "e.g. https://api.openai.com/v1 or https://openrouter.ai/api/v1",
    },
    { key: "model", label: "Model" },
    {
      key: "input_cost_per_mtok",
      label: "Input cost per 1M tokens (USD, for estimates)",
      type: "number",
    },
    {
      key: "output_cost_per_mtok",
      label: "Output cost per 1M tokens (USD, for estimates)",
      type: "number",
    },
  ],
  anthropic: [
    { key: "model", label: "Model", hint: "e.g. claude-sonnet-4-5" },
    { key: "input_cost_per_mtok", label: "Input cost per 1M tokens (USD)", type: "number" },
    { key: "output_cost_per_mtok", label: "Output cost per 1M tokens (USD)", type: "number" },
  ],
  gemini: [
    { key: "model", label: "Model", hint: "e.g. gemini-2.0-flash" },
    { key: "input_cost_per_mtok", label: "Input cost per 1M tokens (USD)", type: "number" },
    { key: "output_cost_per_mtok", label: "Output cost per 1M tokens (USD)", type: "number" },
  ],
  brightdata: [
    {
      key: "zone",
      label: "SERP API zone name",
      hint: "From Bright Data → Proxies & Scraping → your SERP API zone",
    },
    { key: "cost_per_request", label: "Cost per request (USD, for estimates)", type: "number" },
  ],
  google_places: [
    { key: "cost_per_request", label: "Cost per request (USD, for estimates)", type: "number" },
  ],
  pagespeed: [
    { key: "strategy", label: "Strategy", type: "select", options: ["mobile", "desktop"] },
  ],
  openstreetmap: [],
  zenrows: [
    {
      key: "js_render",
      label: "JavaScript rendering",
      type: "select",
      options: ["false", "true"],
      hint: "Headless browser for JS-heavy sites. Costs more credits per request.",
    },
    {
      key: "premium_proxy",
      label: "Premium (residential) proxies",
      type: "select",
      options: ["false", "true"],
      hint: "Needed for sites with strong bot protection. Costs more credits.",
    },
    {
      key: "proxy_country",
      label: "Proxy country (optional)",
      hint: "Two-letter code, e.g. pt or es. Turns on premium proxies.",
    },
    { key: "wait_ms", label: "Extra wait after render (ms)", type: "number" },
    { key: "cost_per_credit", label: "Cost per credit (USD, for estimates)", type: "number" },
  ],
};

const SECRET_LABEL: Record<string, string> = {
  openstreetmap: "Not needed",
};

export function KeySheet({
  open,
  onOpenChange,
  provider,
  keyRow,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  provider: Provider | null;
  keyRow: Key | null;
}) {
  const qc = useQueryClient();
  const [label, setLabel] = useState("");
  const [secret, setSecret] = useState("");
  const [settings, setSettings] = useState<Record<string, string | number | boolean>>({});
  const [enabled, setEnabled] = useState(true);
  const [isDefault, setIsDefault] = useState(false);
  const [priority, setPriority] = useState(100);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setLabel(keyRow?.label ?? (provider ? `${provider.name.split(" ")[0]} key` : ""));
    setSecret("");
    setSettings({
      ...((provider?.settings ?? {}) as Record<string, string | number>),
      ...((keyRow?.settings ?? {}) as Record<string, string | number>),
    });
    setEnabled(keyRow?.enabled ?? true);
    setIsDefault(keyRow?.is_default ?? false);
    setPriority(keyRow?.priority ?? 100);
  }, [open, keyRow, provider]);
  if (!provider) return null;
  const fields = SETTING_FIELDS[provider.id] ?? [];
  const save = async () => {
    setBusy(true);
    const clean: Record<string, string | number | boolean> = {};
    for (const f of fields) {
      const v = settings[f.key];
      if (v === undefined || v === "") continue;
      clean[f.key] = f.type === "number" ? Number(v) : v;
    }
    const r = await liSaveKey({
      data: {
        ...(keyRow ? { id: keyRow.id } : {}),
        provider_id: provider.id,
        label,
        ...(secret ? { secret } : {}),
        settings: clean,
        enabled,
        is_default: isDefault,
        priority,
      },
    }).catch((e: unknown) => ({ ok: false as const, error: String(e) }));
    setBusy(false);
    setSecret("");
    if (!r.ok) return void toast.error(r.error);
    toast.success(
      keyRow
        ? secret
          ? "Key rotated and saved."
          : "Key settings saved."
        : "Key added. Test it to confirm it works.",
    );
    onOpenChange(false);
    void qc.invalidateQueries({ queryKey: ["li"] });
  };
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={keyRow ? `Edit ${keyRow.label}` : `Add ${provider.name} key`}
      description="Keys are encrypted before they are stored and are never shown again or sent to the browser."
      footer={
        <>
          <button
            type="button"
            className="ad-btn ad-btn-primary"
            onClick={() => void save()}
            disabled={busy || !label.trim() || (!keyRow && !secret)}
          >
            {busy && <Spinner />} Save
          </button>
          <button type="button" className="ad-btn" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
        </>
      }
    >
      <div className="ad-field">
        <label htmlFor="k-label">Name</label>
        <input
          id="k-label"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          maxLength={80}
        />
      </div>
      <div className="ad-field">
        <label htmlFor="k-secret">
          {SECRET_LABEL[provider.id] ?? "API key"}
          {keyRow ? " (leave empty to keep the current one)" : ""}
        </label>
        <input
          id="k-secret"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder={keyRow ? `Current: ${keyRow.key_hint}` : ""}
        />
        {keyRow && (
          <p className="ad-hint">
            Entering a new value rotates the key; the old value is overwritten.
          </p>
        )}
      </div>
      {fields.map((f) => (
        <div className="ad-field" key={f.key}>
          <label htmlFor={`k-${f.key}`}>{f.label}</label>
          {f.type === "select" ? (
            <select
              id={`k-${f.key}`}
              value={String(settings[f.key] ?? f.options?.[0] ?? "")}
              onChange={(e) => setSettings({ ...settings, [f.key]: e.target.value })}
            >
              {f.options?.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ) : (
            <input
              id={`k-${f.key}`}
              type={f.type === "number" ? "number" : "text"}
              step="any"
              value={String(settings[f.key] ?? "")}
              onChange={(e) => setSettings({ ...settings, [f.key]: e.target.value })}
            />
          )}
          {f.hint && <p className="ad-hint">{f.hint}</p>}
        </div>
      ))}
      <div className="ad-form-grid">
        <div className="ad-field">
          <label htmlFor="k-prio">Priority (lower is tried first)</label>
          <input
            id="k-prio"
            type="number"
            min={0}
            max={1000}
            value={priority}
            onChange={(e) => setPriority(Number(e.target.value))}
          />
        </div>
      </div>
      <div className="ad-row">
        <Switch checked={enabled} onChange={setEnabled} label="Enabled" />
        <Switch
          checked={isDefault}
          onChange={setIsDefault}
          label="Preferred key for this provider"
        />
      </div>
    </Sheet>
  );
}

function RoutingEditor({ providers }: { providers: Provider[] }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["li", "routing"],
    queryFn: async () => (await db().from("li_task_routing").select("*")).data ?? [],
  });
  const save = async (task: string, order: string[]) => {
    const { error } = await db()
      .from("li_task_routing")
      .update({ provider_order: order })
      .eq("task", task);
    if (error) return void toast.error(friendlyError(error));
    void qc.invalidateQueries({ queryKey: ["li", "routing"] });
  };
  const capable = (task: string) =>
    providers.filter(
      (p) =>
        p.supported &&
        p.id !== "google_oauth" &&
        (p.capabilities.includes(task) ||
          (task === "contact_research" && p.capabilities.includes("discovery"))),
    );
  return (
    <section className="ad-card" aria-labelledby="li-routing">
      <h2 id="li-routing">Which provider does what</h2>
      <p className="ad-small ad-muted li-mb">
        Providers are tried in this order; if one fails or is rate-limited, the next one is used
        automatically. Changes apply immediately — no code changes needed.
      </p>
      <div className="li-routing">
        {TASKS.filter((t) => t.id !== "email_verification").map((t) => {
          const order = q.data?.find((r) => r.task === t.id)?.provider_order ?? [];
          const avail = capable(t.id).filter((p) => !order.includes(p.id));
          return (
            <div key={t.id} className="li-route">
              <strong>{t.label}</strong>
              <ol>
                {order.map((pid, i) => (
                  <li key={pid}>
                    <span>
                      {i + 1}. {providers.find((p) => p.id === pid)?.name ?? pid}
                    </span>
                    <span className="ad-row-actions">
                      <button
                        type="button"
                        className="ad-icon"
                        aria-label="Move up"
                        disabled={i === 0}
                        onClick={() => {
                          const o = [...order];
                          [o[i - 1], o[i]] = [o[i]!, o[i - 1]!];
                          void save(t.id, o);
                        }}
                      >
                        <ArrowUp />
                      </button>
                      <button
                        type="button"
                        className="ad-icon"
                        aria-label="Move down"
                        disabled={i === order.length - 1}
                        onClick={() => {
                          const o = [...order];
                          [o[i + 1], o[i]] = [o[i]!, o[i + 1]!];
                          void save(t.id, o);
                        }}
                      >
                        <ArrowDown />
                      </button>
                      <button
                        type="button"
                        className="ad-icon ad-icon-danger"
                        aria-label="Remove"
                        onClick={() =>
                          void save(
                            t.id,
                            order.filter((x) => x !== pid),
                          )
                        }
                      >
                        <X />
                      </button>
                    </span>
                  </li>
                ))}
                {!order.length && (
                  <li className="ad-muted">
                    None — this step is skipped
                    {t.id === "performance" ? " (no Lighthouse data)" : ""}.
                  </li>
                )}
              </ol>
              {avail.length > 0 && (
                <select
                  aria-label={`Add provider to ${t.label}`}
                  value=""
                  onChange={(e) => e.target.value && void save(t.id, [...order, e.target.value])}
                >
                  <option value="">Add provider…</option>
                  {avail.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          );
        })}
      </div>
      <p className="ad-small ad-muted li-mt">
        Email verification uses DNS (MX) checks plus the public source where the address was found;
        it needs no provider.
      </p>
    </section>
  );
}

export function ProvidersPage() {
  const qc = useQueryClient();
  const status = useLiStatus();
  const [sheet, setSheet] = useState<{ provider: Provider; key: Key | null } | null>(null);
  const [busy, setBusy] = useState("");
  const q = useQuery({
    queryKey: ["li", "providers"],
    queryFn: async () => {
      const s = db();
      const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
      const [p, k, u] = await Promise.all([
        s.from("li_providers").select("*").order("priority"),
        s.from("li_api_keys").select("*").order("priority"),
        s
          .from("li_provider_usage")
          .select("key_id,provider_id,outcome,error,created_at")
          .gte("created_at", since)
          .limit(20000),
      ]);
      if (p.error) throw new Error(friendlyError(p.error));
      return { providers: p.data ?? [], keys: k.data ?? [], usage: u.data ?? [] };
    },
  });
  const action = async (id: string, a: "delete" | "revoke" | "test" | "clear_rate_limit") => {
    setBusy(`${id}-${a}`);
    const r = await liKeyAction({ data: { id, action: a } }).catch((e: unknown) => ({
      ok: false as const,
      error: String(e),
    }));
    setBusy("");
    if (!r.ok) toast.error(r.error);
    else toast.success(r.message);
    void qc.invalidateQueries({ queryKey: ["li"] });
  };
  const toggle = async (
    table: "li_api_keys" | "li_providers",
    id: string,
    patch: Record<string, unknown>,
  ) => {
    const { error } = await db()
      .from(table)
      .update(patch as never)
      .eq("id", id);
    if (error) toast.error(friendlyError(error));
    void qc.invalidateQueries({ queryKey: ["li"] });
  };
  const st = status.data?.ok ? status.data : null;
  return (
    <>
      <PageHeader
        title="AI provider settings"
        description="Add several API keys per provider, choose the preferred one and the fallback order. Keys are encrypted at rest and never returned to the browser."
      />
      {st && !st.encryption && (
        <p className="ad-error">
          Set <code>LEAD_INTEL_ENCRYPTION_KEY</code> (a long random value) in the server environment
          before adding keys. Keys cannot be stored without it.
        </p>
      )}
      {q.isLoading ? (
        <SkeletonRows rows={6} />
      ) : q.error ? (
        <ErrorNote error={(q.error as Error).message} />
      ) : (
        <>
          <div className="li-provider-list">
            {q
              .data!.providers.filter((p) => p.id !== "google_oauth")
              .map((p) => {
                const keys = q.data!.keys.filter((k) => k.provider_id === p.id);
                return (
                  <section key={p.id} className="ad-card" aria-labelledby={`p-${p.id}`}>
                    <div className="ad-card-head">
                      <div>
                        <h2 id={`p-${p.id}`}>
                          <KeyRound aria-hidden="true" /> {p.name}
                        </h2>
                        <p className="ad-small ad-muted">{p.support_note}</p>
                        <div className="ad-row li-mt">
                          {p.capabilities.map((c) => (
                            <Badge key={c} tone="muted">
                              {c.replace("_", " ")}
                            </Badge>
                          ))}
                          {!p.supported && <Badge tone="danger">Not supported</Badge>}
                          {p.supported && (
                            <Badge
                              tone={
                                p.health_status === "healthy"
                                  ? "lime"
                                  : p.health_status === "down"
                                    ? "danger"
                                    : p.health_status === "degraded"
                                      ? "warn"
                                      : "muted"
                              }
                            >
                              {p.health_status}
                            </Badge>
                          )}
                          {p.health_checked_at && (
                            <small className="ad-muted">
                              checked {fmtDate(p.health_checked_at, true)}
                            </small>
                          )}
                        </div>
                        {p.last_error && (
                          <p className="ad-small ad-warn-text li-mt">Last error: {p.last_error}</p>
                        )}
                      </div>
                      {p.supported && (
                        <div className="ad-row">
                          <Switch
                            checked={p.enabled}
                            onChange={(v) => void toggle("li_providers", p.id, { enabled: v })}
                            label="Enabled"
                          />
                          {["openstreetmap", "pagespeed"].includes(p.id) && (
                            <button
                              type="button"
                              className="ad-btn ad-btn-sm"
                              disabled={busy === p.id}
                              onClick={async () => {
                                setBusy(p.id);
                                const r = await liTestProvider({ data: { provider_id: p.id } });
                                setBusy("");
                                if (r.ok) toast.success(r.message);
                                else toast.error(r.error);
                                void qc.invalidateQueries({ queryKey: ["li"] });
                              }}
                            >
                              {busy === p.id && <Spinner />} Test without key
                            </button>
                          )}
                          {p.id !== "openstreetmap" && (
                            <button
                              type="button"
                              className="ad-btn ad-btn-sm"
                              onClick={() => setSheet({ provider: p, key: null })}
                            >
                              <Plus aria-hidden="true" /> Add key
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    {keys.length > 0 && (
                      <div className="ad-table-wrap">
                        <table className="ad-table">
                          <thead>
                            <tr>
                              <th>Key</th>
                              <th>Status</th>
                              <th>Usage (30 days)</th>
                              <th>Last used</th>
                              <th>Enabled</th>
                              <th className="ad-col-actions">
                                <span className="sr-only">Actions</span>
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {keys.map((k) => {
                              const u = q.data!.usage.filter((x) => x.key_id === k.id);
                              const ok = u.filter((x) => x.outcome === "success").length;
                              const rl = u.filter((x) => x.outcome === "rate_limited").length;
                              const limited =
                                k.rate_limited_until &&
                                Date.parse(k.rate_limited_until) > Date.now();
                              return (
                                <tr key={k.id}>
                                  <td>
                                    <button
                                      type="button"
                                      className="ad-link"
                                      onClick={() => setSheet({ provider: p, key: k })}
                                    >
                                      <strong>
                                        {k.label}{" "}
                                        {k.is_default && (
                                          <Star aria-label="Preferred" className="li-star" />
                                        )}
                                      </strong>
                                      <small>
                                        {k.key_hint || "no key stored"} · priority {k.priority}
                                        {Object.entries(
                                          (k.settings ?? {}) as Record<string, unknown>,
                                        )
                                          .filter(([x]) =>
                                            ["model", "zone", "base_url"].includes(x),
                                          )
                                          .map(([, v]) => ` · ${String(v)}`)
                                          .join("")}
                                      </small>
                                    </button>
                                  </td>
                                  <td>
                                    <Badge
                                      tone={
                                        k.status === "ok"
                                          ? "lime"
                                          : k.status === "error" || k.status === "revoked"
                                            ? "danger"
                                            : k.status === "rate_limited"
                                              ? "warn"
                                              : "muted"
                                      }
                                    >
                                      {limited ? "rate limited" : k.status}
                                    </Badge>
                                    {limited && (
                                      <small>until {fmtDate(k.rate_limited_until, true)}</small>
                                    )}
                                    {k.last_error && (
                                      <small className="ad-clamp" title={k.last_error}>
                                        {k.last_error}
                                      </small>
                                    )}
                                  </td>
                                  <td>
                                    {u.length} calls ·{" "}
                                    {u.length ? Math.round((ok / u.length) * 100) : 0}% ok
                                    {rl ? ` · ${rl} rate-limited` : ""}
                                    <small>
                                      All time: {k.success_count} ok / {k.error_count} errors
                                    </small>
                                  </td>
                                  <td>
                                    {fmtDate(k.last_used_at, true)}
                                    <small>tested {fmtDate(k.last_tested_at, true)}</small>
                                  </td>
                                  <td>
                                    <Switch
                                      checked={k.enabled}
                                      onChange={(v) =>
                                        void toggle("li_api_keys", k.id, { enabled: v })
                                      }
                                      label={<span className="sr-only">Enabled</span>}
                                      disabled={k.status === "revoked"}
                                    />
                                  </td>
                                  <td>
                                    <div className="ad-row-actions">
                                      <button
                                        type="button"
                                        className="ad-btn ad-btn-sm"
                                        disabled={busy === `${k.id}-test` || k.status === "revoked"}
                                        onClick={() => void action(k.id, "test")}
                                      >
                                        {busy === `${k.id}-test` && <Spinner />} Test
                                      </button>
                                      {!k.is_default && k.status !== "revoked" && (
                                        <button
                                          type="button"
                                          className="ad-btn ad-btn-sm ad-btn-ghost"
                                          onClick={async () => {
                                            await db()
                                              .from("li_api_keys")
                                              .update({ is_default: false })
                                              .eq("provider_id", p.id);
                                            await toggle("li_api_keys", k.id, { is_default: true });
                                          }}
                                        >
                                          Make preferred
                                        </button>
                                      )}
                                      {limited && (
                                        <button
                                          type="button"
                                          className="ad-btn ad-btn-sm ad-btn-ghost"
                                          onClick={() => void action(k.id, "clear_rate_limit")}
                                        >
                                          Clear cool-down
                                        </button>
                                      )}
                                      {k.status !== "revoked" && (
                                        <Confirm
                                          trigger={
                                            <button
                                              type="button"
                                              className="ad-btn ad-btn-sm ad-btn-ghost"
                                            >
                                              Revoke
                                            </button>
                                          }
                                          title={`Revoke ${k.label}?`}
                                          body="The stored key material is deleted and the key is disabled. Also revoke it in the provider's dashboard."
                                          confirmLabel="Revoke"
                                          onConfirm={() => action(k.id, "revoke")}
                                        />
                                      )}
                                      <Confirm
                                        trigger={
                                          <button
                                            type="button"
                                            className="ad-icon ad-icon-danger"
                                            aria-label={`Delete ${k.label}`}
                                          >
                                            <Trash2 />
                                          </button>
                                        }
                                        title={`Delete ${k.label}?`}
                                        body="The key and its stored material are deleted. Usage history is kept."
                                        onConfirm={() => action(k.id, "delete")}
                                      />
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {p.supported &&
                      keys.length === 0 &&
                      !["openstreetmap", "pagespeed"].includes(p.id) && (
                        <p className="ad-small ad-muted">No keys yet.</p>
                      )}
                    {keys.length > 1 && (
                      <div className="ad-row li-mt">
                        <span className="ad-small">Rotation:</span>
                        <select
                          aria-label="Key rotation"
                          value={String(
                            ((p.settings ?? {}) as Record<string, unknown>)["rotation"] ??
                              "preferred",
                          )}
                          onChange={(e) =>
                            void toggle("li_providers", p.id, {
                              settings: {
                                ...((p.settings ?? {}) as object),
                                rotation: e.target.value,
                              },
                            })
                          }
                        >
                          <option value="preferred">Preferred key first, others as fallback</option>
                          <option value="round_robin">
                            Spread requests across keys (least recently used)
                          </option>
                        </select>
                      </div>
                    )}
                  </section>
                );
              })}
          </div>
          <RoutingEditor providers={q.data!.providers} />
        </>
      )}
      <KeySheet
        open={Boolean(sheet)}
        onOpenChange={(o) => !o && setSheet(null)}
        provider={sheet?.provider ?? null}
        keyRow={sheet?.key ?? null}
      />
    </>
  );
}
