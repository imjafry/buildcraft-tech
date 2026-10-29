<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Application architecture
- Keep studio content in typed modules under src/data and reusable presentation under src/components/studio; routes own page metadata so future data integration does not require rewriting presentation.
- Keep frontend preview data in a shared React context without persistence or simulated authentication; introduce backend integration only when explicitly requested, so preview records are never mistaken for protected production data.
- Use TanStack file routes for each public page and nested /admin pages, with the CRM parent rendering Outlet and shared site chrome in the root provider.
- Use global semantic design tokens and studio button variants for all studio visual styling to preserve one coherent theme.
- Inquiry delivery goes through the InquirySubmitter interface in src/lib/inquiry-submission.ts (Web3Forms, client-side because its free plan blocks server requests); add a database submitter there later instead of changing the form.
- Keep the shared interactive process presentation in a dedicated studio component with workflow content in a typed data module; all public placements share the same motion and accessibility behavior.
- Keep services in a shared section with a dedicated product-interface visual; desktop uses equal viewport-height chapters and one sticky visual synchronized by chapter centers to avoid skipped scroll states, while mobile renders each study inline without scroll trapping or backend coupling.
- CRM project create/edit are full pages (/admin/projects/new, /admin/projects/$projectId) mirroring the public case-study layout; long text uses the shared RichTextEditor with sanitizeRichText so stored HTML stays safe.
- Project media (cover, gallery images/videos) lives in ProjectDetails and validates through src/lib/project-media.ts; preview uses object URLs, replace fileToMedia with a storage upload when the backend is connected. Public /work/$slug shows media from the CRM project linked via details.portfolioSlug.
- CRM clients/projects/invoices/tasks live in src/components/studio/crm-workspace.tsx (stat strip, toolbar, side drawer editors) reading the shared CRM context; replace context setters with repositories when the database is connected.
- Supabase migrations live in supabase/migrations (timestamped, run in order); docs/supabase/schema.sql mirrors the initial migration for reference.
- SEO: public routes call pageHead with a path so canonical, og:url and JSON-LD come from src/lib/seo.ts; add new public paths to publicPaths so /sitemap.xml includes them. Admin pages stay noindex.
- Analytics/ads scripts load only through src/lib/consent.ts after consent (Google Consent Mode v2 defaults to denied in __root).
