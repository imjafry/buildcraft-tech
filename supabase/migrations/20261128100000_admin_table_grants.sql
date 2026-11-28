-- Admin UI needs SELECT on profiles (names in activity / settings / challenge)
-- and audit_logs (Activity log page). Policies already gate with is_admin();
-- the tables were created without grants for authenticated.

grant select on public.profiles to authenticated;
grant update (full_name, avatar_url, email, updated_at) on public.profiles to authenticated;
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
grant all on public.profiles to service_role;
