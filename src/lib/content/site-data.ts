import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { ProjectDetail, SiteData } from "./types";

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
