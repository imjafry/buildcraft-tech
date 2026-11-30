/**
 * Google PageSpeed Insights v5: real Lighthouse lab measurements and Chrome UX Report field data.
 * Only values returned by the API are stored — nothing is estimated.
 */
import { providerJson, type HttpOptions } from "./http.server";

export interface Lighthouse {
  source: "pagespeed_insights";
  strategy: string;
  measured_at: string;
  scores: Record<string, number | null>;
  lab: Record<string, { value: number | null; display: string }>;
  field: Record<string, { p75: number | null; category: string }> | null;
  final_screenshot: string | null;
}

interface PsiResponse {
  lighthouseResult?: {
    fetchTime?: string;
    categories?: Record<string, { score?: number | null }>;
    audits?: Record<
      string,
      { numericValue?: number; displayValue?: string; details?: { data?: string } }
    >;
  };
  loadingExperience?: { metrics?: Record<string, { percentile?: number; category?: string }> };
}

export function parsePagespeed(json: PsiResponse, strategy: string): Lighthouse {
  const lr = json.lighthouseResult ?? {};
  const scores: Record<string, number | null> = {};
  for (const [k, v] of Object.entries(lr.categories ?? {}))
    scores[k] = typeof v.score === "number" ? Math.round(v.score * 100) : null;
  const lab: Lighthouse["lab"] = {};
  for (const id of [
    "first-contentful-paint",
    "largest-contentful-paint",
    "cumulative-layout-shift",
    "total-blocking-time",
    "speed-index",
    "interactive",
  ]) {
    const a = lr.audits?.[id];
    if (a)
      lab[id] = {
        value: typeof a.numericValue === "number" ? a.numericValue : null,
        display: a.displayValue ?? "",
      };
  }
  const fm = json.loadingExperience?.metrics;
  const field = fm
    ? Object.fromEntries(
        Object.entries(fm).map(([k, v]) => [
          k,
          { p75: v.percentile ?? null, category: v.category ?? "" },
        ]),
      )
    : null;
  const shot = lr.audits?.["final-screenshot"]?.details?.data;
  return {
    source: "pagespeed_insights",
    strategy,
    measured_at: lr.fetchTime ?? new Date().toISOString(),
    scores,
    lab,
    field,
    final_screenshot:
      typeof shot === "string" && shot.startsWith("data:image/") && shot.length < 400_000
        ? shot
        : null,
  };
}

export async function runPagespeed(
  url: string,
  secret: string | null,
  settings: Record<string, unknown>,
  http: HttpOptions = {},
): Promise<Lighthouse> {
  const strategy = settings["strategy"] === "desktop" ? "desktop" : "mobile";
  const qs = new URLSearchParams({ url, strategy });
  for (const c of ["performance", "accessibility", "seo", "best-practices"])
    qs.append("category", c);
  if (secret) qs.set("key", secret);
  const json = await providerJson<PsiResponse>(
    `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${qs}`,
    {},
    { timeoutMs: 90_000, ...http, secrets: [secret] },
  );
  return parsePagespeed(json, strategy);
}
