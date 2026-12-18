import { z } from "zod";

/**
 * Where a visit came from (Patch 14): the referring site's host and any utm_* parameters of the
 * landing URL. Kept in memory only (no cookie, no storage) and sent with the contact and
 * challenge forms so each enquiry records its source. Only the host of the referrer is kept.
 */
export type Attribution = Partial<
  Record<
    | "referrer"
    | "utm_source"
    | "utm_medium"
    | "utm_campaign"
    | "utm_term"
    | "utm_content"
    | "landing_path",
    string
  >
>;

export const attributionSchema = z
  .object({
    referrer: z.string().max(200),
    utm_source: z.string().max(200),
    utm_medium: z.string().max(200),
    utm_campaign: z.string().max(200),
    utm_term: z.string().max(200),
    utm_content: z.string().max(200),
    landing_path: z.string().max(200),
  })
  .partial()
  .default({});

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;
let captured: Attribution | null = null;

/** Reads the landing URL and referrer once per page load. Call as early as possible on the client. */
export function captureAttribution(): Attribution {
  if (captured) return captured;
  if (typeof window === "undefined") return {};
  const result: Attribution = {};
  try {
    if (document.referrer) {
      const host = new URL(document.referrer).hostname.toLowerCase();
      if (host && host !== window.location.hostname.toLowerCase())
        result.referrer = host.slice(0, 200);
    }
  } catch {
    // Unreadable referrer: leave it out.
  }
  const params = new URLSearchParams(window.location.search);
  for (const key of UTM_KEYS) {
    const value = params.get(key)?.trim();
    if (value) result[key] = value.slice(0, 200);
  }
  result.landing_path = window.location.pathname.slice(0, 200);
  captured = result;
  return result;
}

/** The attribution captured for this visit (captures it now if that hasn't happened yet). */
export const getAttribution = (): Attribution => captureAttribution();
