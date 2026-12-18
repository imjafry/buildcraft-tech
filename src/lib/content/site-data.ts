import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Guide, GuideSummary, ProjectDetail, SiteData } from "./types";

/*
 * Public content is fetched on the server (Supabase stays out of the public JS bundle).
 * During client-side navigation these run as server-function calls; results are cached
 * in the browser for a minute, and admin saves clear the cache.
 */
export const getSiteDataFn = createServerFn({ method: "GET" }).handler(async (): Promise<SiteData> => {
  const { loadSiteData } = await import("./load");
  return loadSiteData();
});

export const getProjectFn = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().min(1).max(120) }))
  .handler(async ({ data }): Promise<{ project: ProjectDetail | null; redirect: { to: string; status: number } | null }> => {
    const { loadProject, loadRedirect } = await import("./load");
    const project = await loadProject(data.slug);
    if (project && project.status !== "archived") return { project, redirect: null };
    return { project: null, redirect: await loadRedirect(`/work/${data.slug}`) };
  });

type GuideResult = { guide: Guide | null; redirect: { to: string; status: number } | null };

export const getGuideFn = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().min(1).max(80) }))
  .handler(async ({ data }): Promise<GuideResult> => {
    const { loadGuide, loadRedirect } = await import("./load");
    const guide = await loadGuide(data.slug);
    if (guide) return { guide, redirect: null };
    return { guide: null, redirect: await loadRedirect(`/guides/${data.slug}`) };
  });

export const getGuidesFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<GuideSummary[]> => {
    const { loadGuides } = await import("./load");
    return loadGuides();
  },
);

let cache: { at: number; promise: Promise<SiteData> } | null = null;

export function siteData(): Promise<SiteData> {
  if (typeof window === "undefined") return getSiteDataFn();
  if (cache && Date.now() - cache.at < 60_000) return cache.promise;
  const promise = getSiteDataFn().catch(async (error: unknown) => {
    console.error("[content]", error);
    cache = null;
    const { fallbackSiteData } = await import("./fallback");
    return fallbackSiteData();
  });
  cache = { at: Date.now(), promise };
  return promise;
}

export function invalidateSiteData() {
  cache = null;
}
