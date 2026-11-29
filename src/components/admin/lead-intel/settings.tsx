import { useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { liSuppress } from "@/lib/lead-intel.functions";
import {
  DEFAULT_IDENTITY,
  DEFAULT_PRICING,
  priceRange,
  type Identity,
  type Pricing,
} from "@/lib/lead-intel/compose";
import { DEFAULT_WEIGHTS, type ScoringWeights } from "@/lib/lead-intel/scoring";
import { db, friendlyError } from "../session";
import { Badge, Confirm, ErrorNote, PageHeader, Pagination, SkeletonRows, fmtDate } from "../ui";
import { Switch, useLiStatus } from "./shared";

interface AllSettings {
  identity: Identity;
  pricing: Pricing;
  sending: {
    automatic_sending_enabled: boolean;
    daily_limit: number;
    hourly_limit: number;
    min_interval_seconds: number;
    max_attempts: number;
  };
  followups: { enabled: boolean; days: number[]; auto_send: boolean };
  qualification: {
    min_score: number;
    require_verified_email: boolean;
    require_independent: boolean;
  };
  scoring_weights: ScoringWeights;
  discovery_defaults: {
    countries: string[];
    industries: string[];
    target_count: number;
    public_email_required: boolean;
    independent_only: boolean;
  };
}

const DEFAULTS: AllSettings = {
  identity: DEFAULT_IDENTITY,
  pricing: DEFAULT_PRICING,
  sending: {
    automatic_sending_enabled: false,
    daily_limit: 20,
    hourly_limit: 6,
    min_interval_seconds: 180,
    max_attempts: 3,
  },
  followups: { enabled: true, days: [3, 5, 7], auto_send: false },
  qualification: { min_score: 60, require_verified_email: true, require_independent: true },
  scoring_weights: DEFAULT_WEIGHTS,
  discovery_defaults: {
    countries: ["PT"],
    industries: ["restaurant"],
    target_count: 20,
    public_email_required: true,
    independent_only: true,
  },
};

function useSettings() {
  return useQuery({
    queryKey: ["li", "settings", "all"],
    queryFn: async () => {
      const { data, error } = await db().from("li_settings").select("key,value");
      if (error) throw new Error(friendlyError(error));
      const out = structuredClone(DEFAULTS) as unknown as Record<string, object>;
      for (const r of data ?? [])
        if (r.key in out) out[r.key] = { ...out[r.key], ...(r.value as object) };
      return out as unknown as AllSettings;
    },
  });
}

function Card({
  title,
  children,
  onSave,
  dirty,
}: {
  title: string;
  children: ReactNode;
  onSave?: () => void;
  dirty?: boolean;
}) {
  return (
    <section className="ad-card">
      <h2>{title}</h2>
      {children}
      {onSave && (
        <div className="ad-form-foot">
          <button
            type="button"
            className="ad-btn ad-btn-primary ad-btn-sm"
            onClick={onSave}
            disabled={!dirty}
          >
            Save
          </button>
        </div>
      )}
    </section>
  );
}

const num = (v: string) => (v === "" ? 0 : Number(v));

export function LiSettingsPage() {
  const qc = useQueryClient();
  const status = useLiStatus();
  const q = useSettings();
  const [s, setS] = useState<AllSettings | null>(null);
  useEffect(() => {
    if (q.data) setS(structuredClone(q.data));
  }, [q.data]);
  const save = async (key: keyof AllSettings) => {
    if (!s) return;
    const { error } = await db()
      .from("li_settings")
      .upsert({ key, value: s[key] as never });
    if (error) return void toast.error(friendlyError(error));
    toast.success("Saved.");
    void qc.invalidateQueries({ queryKey: ["li"] });
  };
  if (q.isLoading || !s) return <SkeletonRows rows={6} />;
  if (q.error) return <ErrorNote error={(q.error as Error).message} />;
  const dirty = (k: keyof AllSettings) => JSON.stringify(s[k]) !== JSON.stringify(q.data![k]);
  const set = <K extends keyof AllSettings>(k: K, v: Partial<AllSettings[K]>) =>
    setS({ ...s, [k]: { ...s[k], ...v } });
  const weightSum = Object.values(s.scoring_weights).reduce((n, v) => n + Number(v), 0);
  const st = status.data?.ok ? status.data : null;
  return (
    <>
      <PageHeader
        title="Lead intelligence settings"
        description="Everything here takes effect without code changes."
      />
      {st && (
        <p className="ad-small ad-muted li-mb">
          Server: encryption key{" "}
          {st.encryption ? <Badge tone="lime">set</Badge> : <Badge tone="danger">missing</Badge>} ·
          service role{" "}
          {st.serviceRole ? <Badge tone="lime">set</Badge> : <Badge tone="danger">missing</Badge>} ·
          cron secret{" "}
          {st.cronSecret ? <Badge tone="lime">set</Badge> : <Badge tone="warn">not set</Badge>}
        </p>
      )}
      <div className="ad-settings">
        <Card title="Sending" onSave={() => void save("sending")} dirty={dirty("sending")}>
          <div className="li-mb">
            {s.sending.automatic_sending_enabled ? (
              <Confirm
                trigger={
                  <button type="button" className="ad-btn">
                    Turn off automatic sending
                  </button>
                }
                title="Return to draft-only mode?"
                body="No emails will be sent automatically. Drafts keep being prepared."
                confirmLabel="Turn off"
                tone="primary"
                onConfirm={async () => {
                  const { error } = await db()
                    .from("li_settings")
                    .upsert({
                      key: "sending",
                      value: { ...s.sending, automatic_sending_enabled: false } as never,
                    });
                  if (error) toast.error(friendlyError(error));
                  void qc.invalidateQueries({ queryKey: ["li"] });
                }}
              />
            ) : (
              <Confirm
                trigger={
                  <button type="button" className="ad-btn ad-btn-primary">
                    Enable automatic sending
                  </button>
                }
                title="Enable automatic sending?"
                body="Approved messages in campaigns you approved for sending will be emailed to businesses from your connected mailbox, within the limits below. Make sure you have set a lawful basis for each country you target."
                confirmLabel="Enable"
                tone="primary"
                onConfirm={async () => {
                  const { error } = await db()
                    .from("li_settings")
                    .upsert({
                      key: "sending",
                      value: { ...s.sending, automatic_sending_enabled: true } as never,
                    });
                  if (error) toast.error(friendlyError(error));
                  void qc.invalidateQueries({ queryKey: ["li"] });
                }}
              />
            )}{" "}
            <Badge tone={q.data!.sending.automatic_sending_enabled ? "warn" : "lime"}>
              {q.data!.sending.automatic_sending_enabled ? "Automatic sending on" : "Draft-only"}
            </Badge>
          </div>
          <div className="ad-form-grid">
            <div className="ad-field">
              <label htmlFor="s-d">Max emails per day</label>
              <input
                id="s-d"
                type="number"
                min={1}
                value={s.sending.daily_limit}
                onChange={(e) => set("sending", { daily_limit: num(e.target.value) })}
              />
            </div>
            <div className="ad-field">
              <label htmlFor="s-h">Max emails per hour</label>
              <input
                id="s-h"
                type="number"
                min={1}
                value={s.sending.hourly_limit}
                onChange={(e) => set("sending", { hourly_limit: num(e.target.value) })}
              />
            </div>
            <div className="ad-field">
              <label htmlFor="s-i">Seconds between emails</label>
              <input
                id="s-i"
                type="number"
                min={30}
                value={s.sending.min_interval_seconds}
                onChange={(e) => set("sending", { min_interval_seconds: num(e.target.value) })}
              />
            </div>
            <div className="ad-field">
              <label htmlFor="s-a">Send attempts before failing</label>
              <input
                id="s-a"
                type="number"
                min={1}
                max={10}
                value={s.sending.max_attempts}
                onChange={(e) => set("sending", { max_attempts: num(e.target.value) })}
              />
            </div>
          </div>
        </Card>
        <Card title="Follow-ups" onSave={() => void save("followups")} dirty={dirty("followups")}>
          <Switch
            checked={s.followups.enabled}
            onChange={(v) => set("followups", { enabled: v })}
            label="Prepare follow-ups by default"
          />
          <div className="ad-field li-mt">
            <label htmlFor="f-days">Days after the previous email (up to 3)</label>
            <input
              id="f-days"
              value={s.followups.days.join(", ")}
              onChange={(e) =>
                set("followups", {
                  days: e.target.value
                    .split(",")
                    .map((d) => Number(d.trim()))
                    .filter((d) => d > 0)
                    .slice(0, 3),
                })
              }
            />
          </div>
          <p className="ad-hint">
            Follow-ups reference the original thread, stop on reply, unsubscribe, bounce or “not
            interested”, and are drafts unless a campaign enables auto-send.
          </p>
        </Card>
        <Card
          title="Pricing in emails"
          onSave={() => void save("pricing")}
          dirty={dirty("pricing")}
        >
          {(["europe", "other"] as const).map((k) => (
            <div key={k} className="ad-form-grid">
              <div className="ad-field">
                <label htmlFor={`p-${k}-c`}>
                  {k === "europe" ? "Europe" : "Other markets"} currency
                </label>
                <input
                  id={`p-${k}-c`}
                  value={s.pricing[k].currency}
                  onChange={(e) =>
                    set("pricing", {
                      [k]: { ...s.pricing[k], currency: e.target.value.toUpperCase().slice(0, 3) },
                    } as Partial<Pricing>)
                  }
                />
              </div>
              <div className="ad-field">
                <label htmlFor={`p-${k}-min`}>Minimum</label>
                <input
                  id={`p-${k}-min`}
                  type="number"
                  value={s.pricing[k].min}
                  onChange={(e) =>
                    set("pricing", {
                      [k]: { ...s.pricing[k], min: num(e.target.value) },
                    } as Partial<Pricing>)
                  }
                />
              </div>
              <div className="ad-field">
                <label htmlFor={`p-${k}-max`}>Maximum</label>
                <input
                  id={`p-${k}-max`}
                  type="number"
                  value={s.pricing[k].max}
                  onChange={(e) =>
                    set("pricing", {
                      [k]: { ...s.pricing[k], max: num(e.target.value) },
                    } as Partial<Pricing>)
                  }
                />
              </div>
              <p className="ad-hint ad-span-full">Shown as {priceRange(s.pricing[k])}</p>
            </div>
          ))}
        </Card>
        <Card
          title="Your introduction and links"
          onSave={() => void save("identity")}
          dirty={dirty("identity")}
        >
          <div className="ad-field">
            <label htmlFor="i-intro">Founder introduction (inserted verbatim in every email)</label>
            <textarea
              id="i-intro"
              rows={4}
              value={s.identity.founder_intro}
              onChange={(e) => set("identity", { founder_intro: e.target.value })}
            />
          </div>
          <div className="ad-form-grid">
            <div className="ad-field">
              <label htmlFor="i-name">Name</label>
              <input
                id="i-name"
                value={s.identity.founder}
                onChange={(e) => set("identity", { founder: e.target.value })}
              />
            </div>
            <div className="ad-field">
              <label htmlFor="i-agency">Agency</label>
              <input
                id="i-agency"
                value={s.identity.agency}
                onChange={(e) => set("identity", { agency: e.target.value })}
              />
            </div>
            <div className="ad-field">
              <label htmlFor="i-site">Agency link</label>
              <input
                id="i-site"
                type="url"
                value={s.identity.site_url}
                onChange={(e) => set("identity", { site_url: e.target.value })}
              />
            </div>
            <div className="ad-field">
              <label htmlFor="i-up">Upwork link</label>
              <input
                id="i-up"
                type="url"
                value={s.identity.upwork_url}
                onChange={(e) => set("identity", { upwork_url: e.target.value })}
              />
            </div>
          </div>
          <div className="ad-field">
            <label htmlFor="i-addr">
              Business postal address (recommended for direct marketing)
            </label>
            <input
              id="i-addr"
              value={s.identity.postal_address}
              onChange={(e) => set("identity", { postal_address: e.target.value })}
            />
          </div>
        </Card>
        <Card
          title="Qualification"
          onSave={() => void save("qualification")}
          dirty={dirty("qualification")}
        >
          <div className="ad-field">
            <label htmlFor="q-min">Minimum score to qualify</label>
            <input
              id="q-min"
              type="number"
              min={0}
              max={100}
              value={s.qualification.min_score}
              onChange={(e) => set("qualification", { min_score: num(e.target.value) })}
            />
          </div>
          <Switch
            checked={s.qualification.require_verified_email}
            onChange={(v) => set("qualification", { require_verified_email: v })}
            label="Require a verified public email"
          />
          <Switch
            checked={s.qualification.require_independent}
            onChange={(v) => set("qualification", { require_independent: v })}
            label="Reject chains and franchises"
          />
        </Card>
        <Card
          title="Scoring weights"
          onSave={() => void save("scoring_weights")}
          dirty={dirty("scoring_weights")}
        >
          <div className="ad-form-grid">
            {(Object.keys(DEFAULT_WEIGHTS) as (keyof ScoringWeights)[]).map((k) => (
              <div className="ad-field" key={k}>
                <label htmlFor={`w-${k}`}>{k.replace(/_/g, " ")}</label>
                <input
                  id={`w-${k}`}
                  type="number"
                  min={0}
                  max={100}
                  value={s.scoring_weights[k]}
                  onChange={(e) =>
                    set("scoring_weights", { [k]: num(e.target.value) } as Partial<ScoringWeights>)
                  }
                />
              </div>
            ))}
          </div>
          <p className={`ad-hint ${weightSum !== 100 ? "ad-warn-text" : ""}`}>
            Total {weightSum}. Scores are normalised to 100, so weights are relative. Leads with
            weak evidence or no verified email are always capped at 59. Re-score leads to apply new
            weights.
          </p>
        </Card>
      </div>
      <CountryRules />
      <div className="ad-settings li-mt">
        <Suppression />
        <Exclusions />
      </div>
    </>
  );
}

function CountryRules() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["li", "country_rules"],
    queryFn: async () =>
      (await db().from("li_country_rules").select("*").order("country_name")).data ?? [],
  });
  const update = async (code: string, patch: { email_basis?: string; notes?: string }) => {
    const { error } = await db().from("li_country_rules").update(patch).eq("country_code", code);
    if (error) return void toast.error(friendlyError(error));
    void qc.invalidateQueries({ queryKey: ["li", "country_rules"] });
  };
  return (
    <section className="ad-card li-mt" aria-labelledby="li-rules">
      <h2 id="li-rules">Email eligibility by country (GDPR / ePrivacy)</h2>
      <p className="ad-small ad-muted li-mb">
        Unsolicited B2B email rules differ by country. Sending is blocked for a country until you
        choose “Legitimate interest”. Defaults are conservative starting points, not legal advice —
        check with a qualified adviser. Every email includes an opt-out link and the sender's
        identity; unsubscribes are honoured immediately.
      </p>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead>
            <tr>
              <th>Country</th>
              <th>Basis for first-contact email</th>
              <th>Notes</th>
              <th>Updated</th>
            </tr>
          </thead>
          <tbody>
            {(q.data ?? []).map((r) => (
              <tr key={r.country_code}>
                <td>
                  <strong>{r.country_name}</strong>
                  <small>{r.country_code}</small>
                </td>
                <td>
                  <select
                    aria-label={`Basis for ${r.country_name}`}
                    value={r.email_basis}
                    onChange={(e) => void update(r.country_code, { email_basis: e.target.value })}
                  >
                    <option value="needs_review">Needs review — blocked</option>
                    <option value="legitimate_interest">Legitimate interest — allowed</option>
                    <option value="consent_required">Prior consent required — blocked</option>
                    <option value="blocked">Do not email</option>
                  </select>
                </td>
                <td>
                  <input
                    aria-label={`Notes for ${r.country_name}`}
                    defaultValue={r.notes}
                    onBlur={(e) =>
                      e.target.value !== r.notes &&
                      void update(r.country_code, { notes: e.target.value })
                    }
                  />
                </td>
                <td>{fmtDate(r.updated_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Suppression() {
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [page, setPage] = useState(0);
  const q = useQuery({
    queryKey: ["li", "suppression", page],
    queryFn: async () => {
      const { data, count } = await db()
        .from("li_suppression")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(page * 20, page * 20 + 19);
      return { rows: data ?? [], total: count ?? 0 };
    },
  });
  const add = async () => {
    const r = await liSuppress({ data: { email, reason: "manual" } }).catch((e: unknown) => ({
      ok: false as const,
      error: String(e),
    }));
    if (!r.ok) return void toast.error(r.error);
    setEmail("");
    toast.success("Added. Pending drafts to this address were cancelled.");
    void qc.invalidateQueries({ queryKey: ["li"] });
  };
  return (
    <section className="ad-card" aria-labelledby="li-sup">
      <h2 id="li-sup">Suppression list</h2>
      <p className="ad-small ad-muted">
        Never contacted again: unsubscribes, bounces, “not interested” and manual entries.
      </p>
      <div className="ad-inline">
        <div className="ad-field">
          <label htmlFor="sup-e">Email</label>
          <input id="sup-e" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <button
          type="button"
          className="ad-btn"
          onClick={() => void add()}
          disabled={!email.includes("@")}
        >
          Add
        </button>
      </div>
      <ul className="ad-list li-mt">
        {q.data?.rows.map((r) => (
          <li key={r.id}>
            <span>
              <strong>{r.email}</strong>
              <small>
                {r.reason} · {r.source} · {fmtDate(r.created_at, true)}
              </small>
            </span>
            <Confirm
              trigger={
                <button
                  type="button"
                  className="ad-icon ad-icon-danger"
                  aria-label={`Remove ${r.email}`}
                >
                  <Trash2 />
                </button>
              }
              title={`Remove ${r.email} from the suppression list?`}
              body={
                r.reason === "unsubscribed"
                  ? "This person unsubscribed. Only remove them if they asked to be contacted again."
                  : "They could be contacted again by future campaigns."
              }
              confirmLabel="Remove"
              onConfirm={async () => {
                const { error } = await db().from("li_suppression").delete().eq("id", r.id);
                if (error) toast.error(friendlyError(error));
                void qc.invalidateQueries({ queryKey: ["li", "suppression"] });
              }}
            />
          </li>
        ))}
        {!q.data?.rows.length && <li className="ad-muted">Empty.</li>}
      </ul>
      <Pagination page={page} pageSize={20} total={q.data?.total ?? 0} onPage={setPage} />
    </section>
  );
}

function Exclusions() {
  const qc = useQueryClient();
  const [kind, setKind] = useState("domain");
  const [value, setValue] = useState("");
  const q = useQuery({
    queryKey: ["li", "exclusions"],
    queryFn: async () =>
      (
        await db()
          .from("li_exclusions")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(200)
      ).data ?? [],
  });
  const add = async () => {
    const v = value
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/.*$/, "");
    const { error } = await db()
      .from("li_exclusions")
      .upsert(
        { kind, value: kind === "domain" ? v : value.trim().toLowerCase(), reason: "manual" },
        { onConflict: "kind,value", ignoreDuplicates: true },
      );
    if (error) return void toast.error(friendlyError(error));
    setValue("");
    void qc.invalidateQueries({ queryKey: ["li", "exclusions"] });
  };
  return (
    <section className="ad-card" aria-labelledby="li-exc">
      <h2 id="li-exc">Exclusion list</h2>
      <p className="ad-small ad-muted">Discovery skips these businesses.</p>
      <div className="ad-inline">
        <div className="ad-field">
          <label htmlFor="ex-k">Type</label>
          <select id="ex-k" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="domain">Domain</option>
            <option value="name">Name contains</option>
            <option value="email">Email</option>
            <option value="phone">Phone</option>
          </select>
        </div>
        <div className="ad-field">
          <label htmlFor="ex-v">Value</label>
          <input id="ex-v" value={value} onChange={(e) => setValue(e.target.value)} />
        </div>
        <button
          type="button"
          className="ad-btn"
          onClick={() => void add()}
          disabled={!value.trim()}
        >
          Add
        </button>
      </div>
      <ul className="ad-list li-mt">
        {q.data?.map((r) => (
          <li key={r.id}>
            <span>
              <strong>{r.value}</strong>
              <small>
                {r.kind} · {fmtDate(r.created_at)}
              </small>
            </span>
            <button
              type="button"
              className="ad-icon ad-icon-danger"
              aria-label={`Remove ${r.value}`}
              onClick={async () => {
                await db().from("li_exclusions").delete().eq("id", r.id);
                void qc.invalidateQueries({ queryKey: ["li", "exclusions"] });
              }}
            >
              <Trash2 />
            </button>
          </li>
        ))}
        {!q.data?.length && <li className="ad-muted">Empty.</li>}
      </ul>
    </section>
  );
}
