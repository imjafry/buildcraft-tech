# Supabase migration guide

Supabase code is written but not connected yet. The site still runs on in-memory preview data plus Web3Forms email.

## Files
- `docs/supabase/schema.sql`: tables (inquiries, leads, clients, projects, invoices, reviews, user_roles), row-level security, an admin role check, and a trigger that turns every inquiry into a "New" lead.
- `src/lib/supabase/client.ts`: browser client. Returns `null` until the env vars are set.
- `src/lib/supabase/mappers.ts`: database row ↔ app type conversion.
- `src/lib/supabase/repositories.ts`: CRUD for every CRM table, public inquiry insert, published reviews, lead → client conversion, and admin sign-in / role check.

## Steps
1. Create a Supabase project, then run `schema.sql` in the SQL editor (or copy it into `supabase/migrations/` and run `supabase db push`).
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (publishable/anon key only, never the service role key).
3. Create your admin user in Auth, then run:
   `insert into public.user_roles (user_id, role) values ('<user-id>', 'admin');`
4. Wire up the app:
   - Contact form: in `src/lib/inquiry-submission.ts`, add a submitter that calls `insertInquiry()` before the Web3Forms email.
   - CRM: in `crm-provider.tsx`, load from `leadsRepo.list()` and the other repos, and call `create` / `update` / `remove` in the handlers.
   - Admin: gate `/admin` with `isCurrentUserAdmin()` and add a sign-in page that uses `signInAdmin()`.
