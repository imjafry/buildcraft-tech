/**
 * ZenRows Universal Scraper API (https://www.zenrows.com): fetches a page through rotating
 * (optionally residential) proxies with optional headless-browser rendering. Used only as a
 * fallback when a website blocks our direct audit fetch, so the page content can still be read.
 *
 * Timing and headers come from ZenRows' infrastructure, not the visitor's experience, so the
 * audit must not treat them as measurements of the site.
 */
import { ProviderError, providerFetch, type HttpOptions } from "./http.server";
import { assertSafeUrl, type SafeResponse } from "../safe-fetch.server";

export const ZENROWS_ENDPOINT = "https://api.zenrows.com/v1/";

const truthy = (v: unknown) => v === true || v === "true" || v === 1 || v === "1";

export function zenrowsUrl(target: string, secret: string, settings: Record<string, unknown>) {
  const qs = new URLSearchParams({ apikey: secret, url: target, original_status: "true" });
  const jsRender = truthy(settings["js_render"]);
  const premium = truthy(settings["premium_proxy"]);
  const country = String(settings["proxy_country"] ?? "")
    .trim()
    .toLowerCase();
  if (jsRender) qs.set("js_render", "true");
  if (premium || country) qs.set("premium_proxy", "true");
  if (/^[a-z]{2}$/.test(country)) qs.set("proxy_country", country);
  const wait = Number(settings["wait_ms"] ?? 0);
  if (jsRender && Number.isFinite(wait) && wait > 0) qs.set("wait", String(Math.min(wait, 15_000)));
  return `${ZENROWS_ENDPOINT}?${qs}`;
}

export interface ZenrowsResult {
  response: SafeResponse;
  /** Credits ZenRows charged for this request, when reported. */
  credits: number;
}

export async function zenrowsFetch(
  target: string,
  secret: string,
  settings: Record<string, unknown>,
  http: HttpOptions & { maxBytes?: number } = {},
): Promise<ZenrowsResult> {
  const url = assertSafeUrl(target).toString();
  const started = Date.now();
  let res: Response;
  try {
    res = await providerFetch(
      zenrowsUrl(url, secret, settings),
      { headers: { accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5" } },
      { timeoutMs: truthy(settings["js_render"]) ? 90_000 : 45_000, ...http, secrets: [secret] },
    );
  } catch (error) {
    if (error instanceof ProviderError) {
      // 402: plan credits or concurrency exhausted — cool this key down and try the next one.
      if (error.status === 402)
        throw new ProviderError("rate_limited", error.message, 402, 3_600_000);
      // 422: ZenRows could not fetch this particular page; retrying will not help.
      if (error.status === 422) throw new ProviderError("bad_request", error.message, 422);
    }
    throw error;
  }
  const maxBytes = http.maxBytes ?? 1_500_000;
  let body = await res.text();
  const bytes = new TextEncoder().encode(body).byteLength;
  const truncated = bytes > maxBytes;
  if (truncated) body = body.slice(0, maxBytes);
  const headers: Record<string, string> = {};
  res.headers.forEach((v, k) => {
    // ZenRows forwards the site's headers prefixed with "zr-"; keep them unprefixed.
    if (k.startsWith("zr-") && k !== "zr-final-url") headers[k.slice(3)] = v;
  });
  if (!headers["content-type"] && res.headers.get("content-type"))
    headers["content-type"] = res.headers.get("content-type")!;
  const finalUrl = res.headers.get("zr-final-url") || url;
  const status = res.status;
  const credits = Number(res.headers.get("x-request-cost") ?? "");
  return {
    response: {
      url,
      finalUrl,
      status,
      ok: status >= 200 && status < 300,
      headers,
      body,
      truncated,
      chain: [{ url, status }],
      elapsedMs: Date.now() - started,
      bytes,
    },
    credits: Number.isFinite(credits) ? credits : 1,
  };
}

export async function zenrowsTest(
  secret: string,
  settings: Record<string, unknown>,
  http: HttpOptions = {},
) {
  const { response, credits } = await zenrowsFetch("https://example.com/", secret, settings, http);
  if (!/example domain/i.test(response.body))
    throw new ProviderError("bad_request", `Unexpected response (HTTP ${response.status}).`);
  return `Connected. Fetched example.com through ZenRows (${credits} credit${credits === 1 ? "" : "s"}).`;
}

/** Statuses and page bodies that mean a site blocked our direct fetch (bot protection). */
export function looksBlocked(status: number, body: string, headers: Record<string, string>) {
  if ([401, 403, 406, 429, 503].includes(status)) return true;
  if (headers["cf-mitigated"] === "challenge") return true;
  const head = body.slice(0, 20_000);
  return (
    status >= 200 &&
    head.length < 20_000 &&
    /(cf-browser-verification|challenge-platform|Just a moment\.\.\.|Attention Required! \| Cloudflare|captcha-delivery\.com|_Incapsula_Resource|px-captcha|Access Denied<\/title>)/i.test(
      head,
    )
  );
}
