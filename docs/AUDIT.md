# BuildCraft — audit (26 Nov 2026)

Source inspected: the `main` branch at `dc9b48d`, plus the live site at buildcraft.tech (home, /work, /work/project-1, /about, /admin). The live site matches the source.

## Stack

- TanStack Start 1.168 (file routes, SSR, server functions) on Vite 8, React 19, Tailwind 4, framer-motion, Radix/shadcn primitives, zod. Built by Lovable; deploys as a Cloudflare worker through nitro.
- **Not Next.js.** The brief assumes Next.js; the redesign keeps TanStack Start because it is what Lovable deploys and every route/SSR/server-function need is covered by it.
- Lovable Cloud Supabase is linked (`.env` holds only the publishable URL/key; the generated `src/integrations/supabase/types.ts` shows **no tables** — the two existing migrations were never applied).

## What works

- Shared dark identity: Unbounded display, JetBrains Mono body, lime accent `oklch(.926 .226 125.5)` on `oklch(.15 .002 286)`.
- Routes: `/`, `/work`, `/work/$slug`, `/services`, `/process`, `/about`, `/contact`, `/privacy`, `/sitemap.xml`, nine `/admin/*` pages.
- Contact form (3 steps, zod validation, honeypot) delivers by email through Web3Forms.
- Case-study template with a sticky section index (Overview → Technologies → Role & contributions → Testimonials → Technical details → Future plans → next project).
- Consent banner + Google Consent Mode defaults; canonical/OG/JSON-LD helpers; robots.txt; sitemap.
- Reduced-motion handling is present.

## Unfinished / placeholder

- **All portfolio content is placeholder** (`[Project name]`, `[Client name]`, `[PROJECT 1 · SCREENSHOT]`). There are no project screenshots, founder photos or testimonials anywhere in the repo or on the live site.
- Statistics are `[00]+`, `[00]%`; review rating `[5.0] from [00]`; studio email `[YOUR EMAIL]`.
- The project page renders blank on the live site until scroll animations fire (content opacity 0 in a background tab).
- `/admin` is a public, unauthenticated preview on in-memory sample data with illustrative charts; nothing persists.
- Supabase migrations exist but are not applied, not wired into the UI, and lack content, challenge, media, SEO and audit tables.

## Visual issues

- Body copy set in 9–12 px monospace — hard to read, reads as a template.
- Every section uses the "/ 0N — LABEL" eyebrow; numbering appears on non-sequential content.
- Floating command button, cursor-follower glow, rotated lime marquee and top ticker compete for attention.
- Repeated rounded cards; the work index is a two-column card grid with a hover-revealed "Live site" chip.

## SEO

- Good base (canonicals, breadcrumbs, `ProfessionalService` JSON-LD) but sitemap lists placeholder projects, no OG image, project pages indexable with placeholder text, metadata is hard-coded.

## Risks

- Lovable syncs `main`; work happens on the `redesign/premium-studio` branch.
- Existing URLs (`/work/project-1…4`, `/contact`, `/privacy`) must keep resolving.
- `.env` is Lovable-managed and is not touched; `.env.local` is never created.

## Plan

1. Additive migration on top of the two existing ones (content, portfolio, challenge workflow, media, SEO, notifications, audit log, RLS, storage), verified on a local Postgres + PostgREST + GoTrue stack.
2. Content layer: public pages read Supabase through server functions with typed fallbacks, so the site renders when Supabase is not configured.
3. Redesign every public page; keep the case-study section order; add the 24-hour challenge page and the live-preview modal.
4. Rebuild `/admin` as an authenticated, RLS-backed CMS + CRM.
5. Code-level SEO from the database, then Playwright testing at desktop and mobile widths.
