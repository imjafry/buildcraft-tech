import { createFileRoute } from "@tanstack/react-router";
import { getSupabase } from "@/lib/supabase/client";
import { absoluteUrl, publicPaths } from "@/lib/seo";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const supabase = getSupabase();
        let projects: { slug: string; updated_at: string; cover_url: string; title: string }[] = [];
        let hidden = new Set<string>();
        if (supabase) {
          const [p, seo] = await Promise.all([
            supabase
              .from("portfolio_projects")
              .select("slug,updated_at,cover_url,title")
              .eq("status", "published")
              .order("position"),
            supabase.from("seo_metadata").select("path,noindex").eq("noindex", true),
          ]);
          projects = p.data ?? [];
          hidden = new Set((seo.data ?? []).map((s) => s.path));
        }
        const entries = [
          ...publicPaths
            .filter((path) => !hidden.has(path))
            .map((path) => ({
              loc: absoluteUrl(path),
              priority: path === "/" ? "1.0" : path === "/privacy" ? "0.3" : "0.8",
              lastmod: "",
              image: "",
              title: "",
            })),
          ...projects.map((p) => ({
            loc: absoluteUrl(`/work/${p.slug}`),
            priority: "0.7",
            lastmod: p.updated_at.slice(0, 10),
            image: p.cover_url,
            title: p.title,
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
