import { useEffect, useState } from "react";
import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { GuidePage } from "@/components/site/guide";
import { getGuideFn } from "@/lib/content/site-data";
import type { Guide } from "@/lib/content/types";
import { markdownToPlain } from "@/lib/markdown";
import { pageHead } from "@/lib/page-head";
import { IDS, absoluteUrl, breadcrumbJsonLd, ref } from "@/lib/seo";

export const Route = createFileRoute("/guides/$slug")({
  loader: async ({ params }) => {
    const { guide, redirect: moved } = await getGuideFn({ data: { slug: params.slug } });
    if (guide) return { guide };
    if (moved) throw redirect({ href: moved.to, statusCode: moved.status });
    throw notFound();
  },
  head: ({ loaderData, params }) => {
    const guide = loaderData?.guide;
    if (!guide) return pageHead("Guide not found", "This guide is not available.", true);
    const path = `/guides/${params.slug}`;
    const url = absoluteUrl(path);
    const description = (
      guide.metaDescription || markdownToPlain(guide.summary || guide.body)
    ).slice(0, 300);
    const modified = guide.lastChecked || guide.updatedAt.slice(0, 10);
    return pageHead(guide.seoTitle || guide.title, description, guide.status !== "published", {
      path,
      type: "article",
      webPage: { mainEntity: `${url}#article` },
      jsonLd: [
        {
          "@context": "https://schema.org",
          "@type": "Article",
          "@id": `${url}#article`,
          mainEntityOfPage: ref(`${url}#page`),
          isPartOf: ref(IDS.website),
          headline: guide.title,
          description,
          url,
          inLanguage: "en",
          author: ref(IDS.founder),
          publisher: ref(IDS.organization),
          ...(guide.publishedAt ? { datePublished: guide.publishedAt.slice(0, 10) } : {}),
          ...(modified ? { dateModified: modified } : {}),
          ...(guide.sources.some((s) => s.url)
            ? { citation: guide.sources.filter((s) => s.url).map((s) => s.url) }
            : {}),
        },
        ...(guide.faqs.length
          ? [
              {
                "@context": "https://schema.org",
                "@type": "FAQPage",
                "@id": `${url}#faq`,
                mainEntity: guide.faqs.map((f) => ({
                  "@type": "Question",
                  name: f.question,
                  acceptedAnswer: { "@type": "Answer", text: f.answer },
                })),
              },
            ]
          : []),
        breadcrumbJsonLd([
          { name: "Guides", path: "/guides" },
          { name: guide.title, path },
        ]),
      ],
    });
  },
  component: function GuideRoute() {
    const { guide } = Route.useLoaderData();
    return <GuidePage guide={guide} isDraft={guide.status !== "published"} />;
  },
  notFoundComponent: DraftOrNotFound,
});

/** Signed-in admins can open drafts directly (the server only sees published guides). */
function DraftOrNotFound() {
  const { slug } = Route.useParams();
  const [state, setState] = useState<{ loading: boolean; guide: Guide | null }>({
    loading: true,
    guide: null,
  });
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { getSupabase } = await import("@/lib/supabase/client");
      const session = (await getSupabase()?.auth.getSession())?.data.session;
      const guide = session ? await (await import("@/lib/content/load")).loadGuide(slug) : null;
      if (!cancelled) setState({ loading: false, guide });
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);
  if (state.guide) return <GuidePage guide={state.guide} isDraft />;
  return (
    <section className="wrap not-found" aria-busy={state.loading}>
      <p className="mono">404</p>
      <h1 className="display">This guide isn’t published.</h1>
      <p className="lede">It may have moved or not be public yet.</p>
      <div className="not-found-actions">
        <a href="/guides" className="btn btn-primary">
          See all guides
        </a>
      </div>
    </section>
  );
}
