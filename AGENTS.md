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
- Public content comes from Supabase through `src/lib/content` (server functions in `site-data.ts`, queries in `load.ts`). Every document has a typed default in `src/data/defaults.ts`; pages must render from those defaults when Supabase is missing. Never invent clients, metrics, reviews or awards in defaults.
- Supabase-js must stay out of the public bundle: public routes call `siteData()` / `getProjectFn`; only admin code, the challenge upload step and the draft preview import `@/lib/supabase/client` (dynamically where outside admin).
- Public UI lives in `src/components/site`, admin UI in `src/components/admin`. Styles are plain CSS files in `src/styles` (tokens → base → site → home → pages → challenge → admin).
- Motion: entrance via CSS (`MaskedLines`), scroll reveals via `Reveal` (React state + IntersectionObserver, SSR-visible), interactive motion with framer-motion. Always respect reduced motion. No cursor-following or hover-revealed images on project lists.
- Case-study section order is fixed: Overview (description, key features, problem solved, results, gallery) → Technologies → Role & contributions → Testimonials → Technical details → Future plans → next project. Empty sections are hidden.
- `/admin` routes are `ssr: false`; the guard is in `src/routes/admin.tsx`. All data access uses the signed-in browser client so RLS decides. Admin server functions in `src/lib/admin.functions.ts` re-verify the token and role.
- Generic CRUD pages are configured in `src/components/admin/resources.tsx` and rendered by `ResourcePage`. Add fields there rather than writing new pages.
- Migrations are additive and timestamped in `supabase/migrations`. Verify changes with `scripts/local-stack` (reset-db, rls-test.sql) and `scripts/e2e/run.py`; regenerate `src/lib/supabase/database.types.ts` with `scripts/local-stack/gen-types.py` or the Supabase CLI.
- SEO: routes call `pageHead()` with a path; overrides come from `seo_metadata`. Add new public paths to `publicPaths` in `src/lib/seo.ts`. Admin pages stay noindex.
- Analytics/ads scripts load only through `src/lib/consent.ts` after consent (Google Consent Mode v2 defaults to denied in `__root`).
- Do not create or edit `.env.local`; `.env` is managed by Lovable Cloud.
