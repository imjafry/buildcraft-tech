# BuildCraft — setup, operations and deployment

Stack: TanStack Start (React 19, SSR, server functions) on Vite, deployed by Lovable as a Cloudflare worker through nitro. Supabase provides Postgres, Auth, Storage and row-level security. There is no other backend.

## 1. Environment variables

See `.env.example` for the full list. The minimum for a working site, admin and forms:

| Variable | Where | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` / `SUPABASE_URL` | build + server | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_PUBLISHABLE_KEY` | build + server | Publishable (anon) key. Safe in the browser; RLS enforces access |
| `SITE_URL` | server | Public origin used in emails (`https://buildcraft.tech`) |
| `FORM_HASH_SALT` | server | Any long random string; salts the IP hash used for throttling |

Optional:

| Variable | Purpose |
| --- | --- |
| `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_NOTIFICATION_EMAIL` | Transactional email via Resend (new-request alerts, challenge emails, visitor acknowledgements). Without them email is skipped and shown as “not configured” in the admin. |
| `VITE_WEB3FORMS_ACCESS_KEY` | Contact-form email fallback (a public key is already built in). |
| `VITE_GA_MEASUREMENT_ID`, `VITE_GOOGLE_SITE_VERIFICATION` | Analytics after consent; Search Console verification. |

The app never needs the Supabase service-role key. The repository’s `.env` is managed by Lovable Cloud and is left untouched; `.env.local` is never created.

When Supabase variables are missing the public site still renders from the built-in content in `src/data/defaults.ts`, the contact form falls back to Web3Forms email, and `/admin` shows a “Connect Supabase” screen.

## 2. Database

Migrations live in `supabase/migrations` and run in filename order:

1. `20261001000000_initial_schema.sql` — roles, CRM tables, inquiries (existing)
2. `20261030000000_crm_workspace.sql` — CRM extensions, project-media bucket (existing)
3. `20261126000000_studio_platform.sql` — website content, portfolio, 24-hour challenge workflow, media library, SEO, redirects, payments, notifications, audit log, throttling, RLS and storage policies, seed data

Apply them with the Supabase CLI:

```sh
supabase link --project-ref <ref>
supabase db push
```

or paste each file into the SQL editor in order. On Lovable Cloud, apply them from the Lovable editor. Afterwards regenerate types with `supabase gen types typescript --linked > src/lib/supabase/database.types.ts` (the committed file was generated from the same migrations).

### Create the first administrator

There is no public sign-up. In Supabase → Authentication → Users, invite or create your user, then run once in the SQL editor:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'you@buildcraft.tech';
```

Further admins can be granted from **Admin → Settings → Administrators** once their account exists.

In Authentication → URL configuration, add `https://buildcraft.tech/admin/reset-password` as a redirect URL so password-reset emails work. Disable “Allow new users to sign up” (recommended).

### Portfolio seed (optional)

`supabase/seed/portfolio.sql` adds 30 published case studies taken from the live sites, in eight categories, plus three gallery images each. Run it after the migration, in the Supabase SQL editor or with `psql "$DATABASE_URL" -f supabase/seed/portfolio.sql`. It can be run more than once: rows are matched by slug and updated, and it removes the four empty `project-1`…`project-4` placeholder drafts.

Images live in `public/work/<slug>/` and are referenced as `/work/<slug>/…`, so they appear once this branch is deployed. To change the content, edit `scripts/portfolio-seed/projects.py` and rebuild with `python3 scripts/portfolio-seed/build.py <crawl-dir>` (needs the crawl screenshots), or edit the projects in the admin afterwards.

## 3. Security model

- Every table has row-level security. Visitors can read only published content (services, process, FAQs, published projects and their media, approved + published testimonials, site content, SEO entries, redirects).
- Visitors cannot insert into tables directly. Contact inquiries and challenge requests go through `submit_inquiry()` / `submit_challenge()` (security-definer functions with validation and per-IP/per-email throttling). Server functions add a salted IP hash and a minimum fill time; both forms have a honeypot.
- Challenge attachments go to the private `challenge-attachments` bucket: uploads are allowed only into the folder of a submission’s one-time upload token, within an hour, max 5 files, 10 MB, PNG/JPEG/WebP/GIF/PDF. Admins read them through signed URLs.
- The 24-hour timer uses the database clock. Status and timing fields can change only through `challenge_transition()`; a trigger rejects direct edits. Pauses extend the deadline by the paused time.
- Invoices can be marked Paid only when recorded payments cover the amount (database trigger).
- `audit_logs` records every create/update/delete on content and CRM tables with the acting user.
- Admin server functions (email sending, embed check) verify the bearer token and the admin role on every call. The admin UI is client-rendered (`ssr: false`), so no private data is ever server-rendered.

## 4. Running locally

```sh
bun install          # or npm install
bun run dev          # http://localhost:5173 (uses .env)
bun run test         # unit + routing tests (vitest)
bun run build
```

### Local verification stack (no Supabase account needed)

`scripts/local-stack` contains a Postgres stand-in for the Supabase APIs used by the app (REST, Auth, Storage), so migrations, RLS and the full UI can be exercised locally. It is development tooling only — never deploy it.

```sh
# Postgres 16 must be running on 127.0.0.1 with user "postgres"
scripts/local-stack/reset-db.sh                      # stub + all migrations
psql -h 127.0.0.1 -U postgres -d buildcraft -f scripts/local-stack/rls-test.sql   # 50 RLS/workflow assertions
scripts/local-stack/create-admin.sh admin@buildcraft.test 'Local-Pass-123'
node scripts/local-stack/server.mjs                  # prints the local anon key
VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_PUBLISHABLE_KEY=<anon key> \
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_PUBLISHABLE_KEY=<anon key> bunx vite dev
python3 scripts/e2e/run.py                           # 27 end-to-end checks (Playwright)
```

`python3 scripts/local-stack/gen-types.py` regenerates `src/lib/supabase/database.types.ts` from the local database.

## 5. Deploying

The project deploys through Lovable (Cloudflare worker build via nitro). After merging:

1. Set the environment variables above in the hosting environment.
2. Apply the migrations and create your admin user.
3. Open `/admin`, then fill in real content: **Content → Studio & contact** (public email), **Portfolio** (replace the four draft placeholders, add covers and screenshots, publish), **Testimonials** (add genuine reviews, approve and publish), optionally **Content → Homepage → Statistics** (real figures only).
4. Submit `https://buildcraft.tech/sitemap.xml` in Google Search Console.

## 6. Managing content (admin map)

| Area | Admin page |
| --- | --- |
| Hero, section copy, statistics, about, challenge page copy, footer, navigation, contact details, socials | Content |
| Case studies (all sections, gallery, live preview, SEO, publish, order, featured) | Portfolio |
| Services, process stages, FAQs, testimonials | their own pages (order with ↑ ↓) |
| Images, screenshots, founder photo, documents | Media |
| Page titles, descriptions, social images, noindex, redirects | SEO |
| 24-hour challenge requests and timer | 24-hour challenge |
| Leads, pipeline, clients, client projects, tasks, invoices + payments | Sales / Delivery |
| Activity history | Activity log |
| Your profile, password, administrators, email status | Settings |
