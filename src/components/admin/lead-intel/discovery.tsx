import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, X } from "lucide-react";
import { liCancelSearch, liStartSearch } from "@/lib/lead-intel.functions";
import { COUNTRIES, INDUSTRIES, WEBSITE_PROBLEMS, countryByCode } from "@/lib/lead-intel/constants";
import { db, friendlyError } from "../session";
import {
  Badge,
  Confirm,
  EmptyState,
  ErrorNote,
  PageHeader,
  SkeletonRows,
  Spinner,
  fmtDate,
} from "../ui";
import { ChipSelect, RunWorkerButton, Switch, useWorkerPump } from "./shared";

interface Defaults {
  countries: string[];
  industries: string[];
  target_count: number;
  public_email_required: boolean;
  independent_only: boolean;
}

export function DiscoveryPage() {
  const qc = useQueryClient();
  const defaults = useQuery({
    queryKey: ["li", "settings", "discovery_defaults"],
    queryFn: async () => {
      const { data } = await db()
        .from("li_settings")
        .select("value")
        .eq("key", "discovery_defaults")
        .maybeSingle();
      return (data?.value ?? {}) as Partial<Defaults>;
    },
  });
  const searches = useQuery({
    queryKey: ["li", "searches"],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await db()
        .from("li_searches")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw new Error(friendlyError(error));
      return data;
    },
  });
  const [europeOnly, setEuropeOnly] = useState(true);
  const [countries, setCountries] = useState<string[]>([]);
  const [cities, setCities] = useState<Record<string, string>>({});
  const [industries, setIndustries] = useState<string[]>([]);
  const [target, setTarget] = useState(20);
  const [problems, setProblems] = useState<string[]>([]);
  const [independent, setIndependent] = useState(true);
  const [emailRequired, setEmailRequired] = useState(true);
  const [minScore, setMinScore] = useState<number | "">("");
  const [exclusions, setExclusions] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [pump, setPump] = useState(true);

  useEffect(() => {
    const d = defaults.data;
    if (!d) return;
    setCountries((c) => (c.length ? c : (d.countries ?? ["PT"])));
    setIndustries((i) => (i.length ? i : (d.industries ?? ["restaurant"])));
    if (d.target_count) setTarget(d.target_count);
    if (typeof d.independent_only === "boolean") setIndependent(d.independent_only);
    if (typeof d.public_email_required === "boolean") setEmailRequired(d.public_email_required);
  }, [defaults.data]);

  const countryOptions = useMemo(
    () =>
      COUNTRIES.filter((c) => !europeOnly || c.europe).map((c) => ({
        value: c.code,
        label: c.name,
      })),
    [europeOnly],
  );
  const running = (searches.data ?? []).some((s) => ["queued", "running"].includes(s.status));
  const pumpState = useWorkerPump(pump && running);

  const start = async () => {
    if (!countries.length || !industries.length)
      return void toast.error("Choose at least one country and one industry.");
    const cityList = countries.flatMap((cc) =>
      (cities[cc] ?? "")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean)
        .map((c) => `${cc}:${c}`),
    );
    setBusy(true);
    const r = await liStartSearch({
      data: {
        name: name.trim(),
        countries,
        cities: cityList,
        industries,
        target_count: target,
        filters: {
          website_problems: problems,
          independent_only: independent,
          public_email_required: emailRequired,
          ...(minScore === "" ? {} : { min_score: Number(minScore) }),
        },
        exclusions: exclusions
          .split(/[\n,]/)
          .map((x) => x.trim())
          .filter(Boolean),
      },
    }).catch((e: unknown) => ({ ok: false as const, error: String(e) }));
    setBusy(false);
    if (!r.ok) return void toast.error(r.error);
    toast.success("Discovery started. Leads appear as they are verified.");
    setName("");
    void qc.invalidateQueries({ queryKey: ["li"] });
  };

  return (
    <>
      <PageHeader
        title="Lead discovery"
        description="Searches public business listings, inspects each website and verifies contact details. Only real businesses with evidence are saved — the target is a maximum, never padded."
        actions={<RunWorkerButton />}
      />
      <div className="li-two">
        <section className="ad-card" aria-labelledby="li-new-search">
          <h2 id="li-new-search">
            <Search aria-hidden="true" /> New search
          </h2>
          <div className="ad-field">
            <label htmlFor="li-name">Name (optional)</label>
            <input
              id="li-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Lisbon restaurants, November"
            />
          </div>
          <div className="ad-field">
            <div className="ad-row">
              <span className="ad-label">Countries</span>
              <span className="ad-spacer" />
              <Switch checked={europeOnly} onChange={setEuropeOnly} label="Europe only" />
            </div>
            <ChipSelect
              label="Countries"
              options={countryOptions}
              value={countries}
              onChange={setCountries}
            />
          </div>
          {countries.length > 0 && (
            <div className="ad-field">
              <span className="ad-label">Cities</span>
              <p className="ad-hint">
                Comma-separated. Leave empty to use the main cities of each country. City names must
                match OpenStreetMap / Google Maps.
              </p>
              <div className="li-city-grid">
                {countries.map((cc) => (
                  <label key={cc} className="li-city">
                    <span>{countryByCode(cc)?.name ?? cc}</span>
                    <input
                      value={cities[cc] ?? ""}
                      onChange={(e) => setCities({ ...cities, [cc]: e.target.value })}
                      placeholder={countryByCode(cc)?.cities.slice(0, 3).join(", ")}
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="ad-field">
            <span className="ad-label">Industries</span>
            <ChipSelect
              label="Industries"
              options={INDUSTRIES.map((i) => ({ value: i.id, label: i.label }))}
              value={industries}
              onChange={setIndustries}
            />
          </div>
          <div className="ad-form-grid">
            <div className="ad-field">
              <label htmlFor="li-target">Number of new leads (maximum)</label>
              <input
                id="li-target"
                type="number"
                min={1}
                max={500}
                value={target}
                onChange={(e) => setTarget(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
              />
            </div>
            <div className="ad-field">
              <label htmlFor="li-min">Minimum lead score to qualify</label>
              <input
                id="li-min"
                type="number"
                min={0}
                max={100}
                value={minScore}
                placeholder="Default from settings"
                onChange={(e) => setMinScore(e.target.value === "" ? "" : Number(e.target.value))}
              />
            </div>
          </div>
          <div className="ad-field">
            <span className="ad-label">Website problems to qualify (empty = any)</span>
            <ChipSelect
              label="Website problems"
              options={WEBSITE_PROBLEMS.map((p) => ({ value: p.id, label: p.label }))}
              value={problems}
              onChange={setProblems}
            />
          </div>
          <div className="ad-row li-mb">
            <Switch
              checked={independent}
              onChange={setIndependent}
              label="Independent businesses only"
            />
            <Switch
              checked={emailRequired}
              onChange={setEmailRequired}
              label="Public email required"
            />
          </div>
          <div className="ad-field">
            <label htmlFor="li-ex">Exclusions</label>
            <textarea
              id="li-ex"
              rows={3}
              value={exclusions}
              onChange={(e) => setExclusions(e.target.value)}
              placeholder="Domains, business names or emails — one per line or comma-separated"
            />
            <p className="ad-hint">
              Previously discovered businesses are skipped automatically (duplicate detection by
              domain, phone and name + city).
            </p>
          </div>
          <div className="ad-form-foot">
            <button
              type="button"
              className="ad-btn ad-btn-primary"
              onClick={() => void start()}
              disabled={busy}
            >
              {busy ? <Spinner /> : <Search aria-hidden="true" />} Start discovery
            </button>
            <span className="ad-small ad-muted">
              Recurring discovery is configured in Automation.
            </span>
          </div>
        </section>
        <section className="ad-card" aria-labelledby="li-searches-h">
          <div className="ad-card-head">
            <h2 id="li-searches-h">Searches</h2>
            <Switch checked={pump} onChange={setPump} label="Process in this tab" />
          </div>
          {pump && running && (
            <p className="ad-small ad-muted li-mb" role="status">
              <Spinner /> Processing jobs while this page is open
              {pumpState
                ? ` · last run ${pumpState.processed} job(s), ${pumpState.remaining} waiting`
                : ""}
              .
            </p>
          )}
          {searches.isLoading ? (
            <SkeletonRows rows={4} cols={3} />
          ) : searches.error ? (
            <ErrorNote error={(searches.error as Error).message} />
          ) : searches.data?.length ? (
            <ul className="li-search-list">
              {searches.data.map((s) => {
                const pr = (s.progress ?? {}) as { planned?: number; fetched?: number };
                return (
                  <li key={s.id}>
                    <div className="ad-row">
                      <strong>{s.name || "Untitled"}</strong>
                      <Badge
                        tone={
                          s.status === "completed"
                            ? "lime"
                            : s.status === "failed"
                              ? "danger"
                              : s.status === "cancelled"
                                ? "muted"
                                : "info"
                        }
                      >
                        {s.status}
                      </Badge>
                      <span className="ad-spacer" />
                      {["queued", "running"].includes(s.status) && (
                        <Confirm
                          trigger={
                            <button
                              type="button"
                              className="ad-icon ad-icon-danger"
                              aria-label="Cancel search"
                            >
                              <X />
                            </button>
                          }
                          title="Cancel this search?"
                          body="Queued lookups stop. Leads already found are kept."
                          confirmLabel="Cancel search"
                          onConfirm={async () => {
                            const r = await liCancelSearch({ data: { id: s.id } });
                            if (!r.ok) toast.error(r.error);
                            void qc.invalidateQueries({ queryKey: ["li"] });
                          }}
                        />
                      )}
                    </div>
                    <small>
                      {s.countries.join(", ")} · {s.industries.length} industr
                      {s.industries.length === 1 ? "y" : "ies"} · {fmtDate(s.created_at, true)}
                    </small>
                    {pr.planned ? (
                      <div
                        className="li-progress"
                        aria-label={`${pr.fetched ?? 0} of ${pr.planned} lookups done`}
                      >
                        <i
                          style={{
                            width: `${Math.min(100, ((pr.fetched ?? 0) / pr.planned) * 100)}%`,
                          }}
                        />
                      </div>
                    ) : null}
                    <div className="li-stats">
                      <span>
                        <b>{s.found_count}</b> found
                      </span>
                      <span>
                        <b>{s.new_count}</b>/{s.target_count} new
                      </span>
                      <span>
                        <b>{s.duplicate_count}</b> duplicates
                      </span>
                      <span>
                        <b>{s.rejected_count}</b> excluded
                      </span>
                      <span>
                        <b>{s.qualified_count}</b> qualified
                      </span>
                    </div>
                    {s.error && <p className="ad-field-error">{s.error}</p>}
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title="No searches yet" />
          )}
        </section>
      </div>
    </>
  );
}
