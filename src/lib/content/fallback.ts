import { contentDefaults, defaultCategories, defaultFaqs, defaultProcess, defaultServices } from "@/data/defaults";
import type { SiteData } from "./types";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Merges a stored JSON document over its default so new fields never come back undefined. */
export function mergeDoc<T extends object>(fallback: T, stored: unknown): T {
  if (!isObj(stored)) return fallback;
  const out = { ...fallback } as Record<string, unknown>;
  for (const [key, def] of Object.entries(fallback)) {
    const value = stored[key];
    if (value === undefined || value === null) continue;
    if (Array.isArray(def)) {
      if (Array.isArray(value)) out[key] = value;
    } else if (typeof def === typeof value) {
      out[key] = value;
    }
  }
  return out as T;
}

export function fallbackSiteData(): SiteData {
  return {
    source: "fallback",
    ...contentDefaults,
    services: defaultServices,
    process: defaultProcess,
    categories: defaultCategories,
    projects: [],
    reviews: [],
    faqs: defaultFaqs,
    seo: {},
  };
}

