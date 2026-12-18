import { createFileRoute } from "@tanstack/react-router";
import { getSupabase } from "@/lib/supabase/client";
import { absoluteUrl, FACT_SHEET_UPDATED, publicPaths } from "@/lib/seo";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const supabase = getSupabase();
        let projects: { slug: string; updated_at: string; cover_url: string; title: string }[] = [];
        let guides: { slug: string; updated_at: string; last_checked: string | null }[] = [];
        let hidden = new Set<string>();
        // Latest edit per content source, used as <lastmod> for the static pages built from it.
        const changed: Record<string, string> = {};
        if (supabase) {
          const latest = (table: "services" | "faqs" | "process_stages" | "reviews") =>
            supabase
              .from(table)
              .select("updated_at")
              .order("updated_at", { ascending: false })
              .limit(1);
          const [p, seo, content, services, faqs, stages, reviews, g] = await Promise.all([
            supabase
              .from("portfolio_projects")
              .select("slug,updated_at,cover_url,title")
              .eq("status", "published")
              .order("position"),
            supabase.from("seo_metadata").select("path,noindex").eq("noindex", true),
            supabase.from("site_content").select("key,updated_at"),
            latest("services"),
            latest("faqs"),
            latest("process_stages"),
            latest("reviews"),
            supabase
              .from("guides")
              .select("slug,updated_at,last_checked")
              .eq("status", "published")
              .order("position"),
          ]);
          projects = p.data ?? [];
          guides = g.data ?? [];
          hidden = new Set((seo.data ?? []).map((s) => s.path));
          for (const row of content.data ?? []) changed[row.key] = row.updated_at;
          changed["services"] = services.data?.[0]?.updated_at ?? "";
          changed["faqs"] = faqs.data?.[0]?.updated_at ?? "";
          changed["process"] = stages.data?.[0]?.updated_at ?? "";
          changed["reviews"] = reviews.data?.[0]?.updated_at ?? "";
          changed["projects"] = projects.reduce(
            (m, x) => (x.updated_at > m ? x.updated_at : m),
            "",
          );
        }
        const newest = (...keys: string[]) =>
          keys
            .map((k) => (k.startsWith("20") ? k : (changed[k] ?? "")))
            .reduce((m, d) => (d > m ? d : m), "")
            .slice(0, 10);
        const sources: Record<string, string[]> = {
          "/": ["site", "home", "services", "reviews", "projects"],
          "/work": ["projects"],
          "/services": ["site", "services"],
          "/process": ["site", "process"],
          "/about": ["site", "about"],
          "/24-hour-challenge": ["site", "challenge", "faqs", "projects"],
          "/jafry-mondol-deep": [FACT_SHEET_UPDATED, "about"],
          "/contact": ["site"],
          "/privacy": ["site"],
        };
        const entries = [
          ...publicPaths
            .filter((path) => !hidden.has(path))
            .map((path) => ({
              loc: absoluteUrl(path),
              priority: path === "/" ? "1.0" : path === "/privacy" ? "0.3" : "0.8",
              lastmod: newest(...(sources[path] ?? [])),
              image: "",
              title: "",
            })),
          ...projects.map((p) => ({
            loc: absoluteUrl(`/work/${p.slug}`),
            priority: "0.7",
            lastmod: p.updated_at.slice(0, 10),
            image: p.cover_url ? absoluteUrl(p.cover_url) : "",
            title: p.title,
          })),
          ...(guides.length && !hidden.has("/guides")
            ? [
                {
                  loc: absoluteUrl("/guides"),
                  priority: "0.6",
                  lastmod: guides
                    .reduce((m, x) => (x.updated_at > m ? x.updated_at : m), "")
                    .slice(0, 10),
                  image: "",
                  title: "",
                },
              ]
            : []),
          ...guides
            .filter((x) => !hidden.has(`/guides/${x.slug}`))
            .map((x) => ({
              loc: absoluteUrl(`/guides/${x.slug}`),
              priority: "0.8",
              lastmod: (x.last_checked && x.last_checked > x.updated_at.slice(0, 10)
                ? x.last_checked
                : x.updated_at
              ).slice(0, 10),
              image: "",
              title: "",
            })),
        ];
        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries
  .map(
    (e) =>
      `  <url><loc>${esc(e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}<priority>${e.priority}</priority>${e.image && /^https?:/.test(e.image) ? `<image:image><image:loc>${esc(e.image)}</image:loc><image:title>${esc(e.title)}</image:title></image:image>` : ""}</url>`,
  )
  .join("\n")}
</urlset>`;
        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Cache-Control": "public, max-age=900",
          },
        });
      },
    },
  },
});
