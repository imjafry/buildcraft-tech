-- Row-level security and workflow checks. Run after reset-db.sh:
--   psql -h 127.0.0.1 -U postgres -d buildcraft -v ON_ERROR_STOP=1 -f scripts/local-stack/rls-test.sql
\set QUIET on
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@example.test'),
  ('00000000-0000-0000-0000-0000000000b2', 'visitor@example.test');
insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000a1', 'admin');

create or replace function pg_temp.expect_error(sql text, label text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'FAIL: % should have been rejected', label;
exception when others then
  if sqlerrm like 'FAIL:%' then raise; end if;
  raise notice 'ok  %  (%)', label, sqlerrm;
end $$;
create or replace function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if not cond then raise exception 'FAIL: %', label; end if;
  raise notice 'ok  %', label;
end $$;

-- ---------------------------------------------------------------- anonymous visitor
set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.ok((select count(*) from public.services) = 4, 'anon reads published services');
select pg_temp.ok((select count(*) from public.portfolio_projects) = 0, 'anon cannot see draft projects');
select pg_temp.ok((select count(*) from public.reviews) = 0, 'anon sees no unapproved reviews');
select pg_temp.expect_error('select count(*) from public.leads', 'anon reading leads');
select pg_temp.expect_error('select count(*) from public.challenge_submissions', 'anon reading challenges');
select pg_temp.expect_error($q$insert into public.inquiries (name,email,service,budget,timeline,message) values ('Ab','a@b.co','x','y','z','long enough message')$q$, 'anon direct inquiry insert');
update public.services set title = 'Hacked';
select pg_temp.ok((select count(*) from public.services where title = 'Hacked') = 0, 'anon update affects no rows');
select pg_temp.expect_error($q$insert into public.site_content (key, value) values ('home', '{}')$q$, 'anon writing site content');
select pg_temp.ok(public.submit_inquiry('Ada Visitor', 'ada@example.test', '', 'Web application', '$1,000–$5,000', 'Flexible',
  'We need a customer portal for our team.', 'iphash-1', 'test') is not null, 'anon submits inquiry through function');
select (public.submit_challenge('Ada Visitor', 'ada@example.test', 'Ada Co', 'https://ada.example', 'Retail',
  'Our current site is slow and dated.', 'A clearer homepage and faster pages.', '', '', true, 'iphash-1', 'test')) as sub \gset
select pg_temp.ok(:'sub'::jsonb ? 'upload_token', 'anon submits challenge and receives upload token');
select pg_temp.expect_error($q$select public.submit_challenge('Ada','ada2@example.test','Co','https://a.example','Retail','0123456789','0123456789','','',false,'ip','ua')$q$, 'challenge without consent');
select pg_temp.expect_error($q$select public.submit_challenge('Ada','bad-email','Co','https://a.example','Retail','0123456789','0123456789','','',true,'ip','ua')$q$, 'challenge with invalid email');
select pg_temp.ok(public.challenge_upload_allowed((:'sub'::jsonb ->> 'upload_token') || '/brief.pdf'), 'upload allowed for fresh token');
select pg_temp.ok(not public.challenge_upload_allowed('00000000-0000-0000-0000-000000000000/brief.pdf'), 'upload refused for unknown token');
select pg_temp.ok(not public.challenge_upload_allowed((:'sub'::jsonb ->> 'upload_token') || '/../etc.pdf'), 'upload refused for path traversal');
insert into storage.objects (bucket_id, name) values ('challenge-attachments', (:'sub'::jsonb ->> 'upload_token') || '/brief.pdf');
select pg_temp.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('challenge-attachments', 'nope/brief.pdf')$q$), 'anon upload outside token folder');
select public.register_challenge_attachment((:'sub'::jsonb ->> 'upload_token')::uuid, (:'sub'::jsonb ->> 'upload_token') || '/brief.pdf', 'brief.pdf', 'application/pdf', 2048);
select pg_temp.expect_error(format($q$select public.register_challenge_attachment(%L::uuid, %L, 'x.exe', 'application/x-msdownload', 10)$q$,
  :'sub'::jsonb ->> 'upload_token', (:'sub'::jsonb ->> 'upload_token') || '/brief.pdf'), 'attachment with disallowed type');
select pg_temp.expect_error($q$select public.challenge_transition('00000000-0000-0000-0000-000000000001', 'accept')$q$, 'anon accepting a challenge');
select pg_temp.expect_error($q$select public.form_rate_check('inquiry', 'x', 'y@z.co')$q$, 'anon calling internal rate check');
-- Rate limit: third challenge for the same email within a day is refused.
select public.submit_challenge('Ada Visitor', 'ada@example.test', 'Ada Co', 'https://ada.example', 'Retail', '0123456789x', '0123456789x', '', '', true, 'iphash-2', 'test');
select public.submit_challenge('Ada Visitor', 'ada@example.test', 'Ada Co', 'https://ada.example', 'Retail', '0123456789x', '0123456789x', '', '', true, 'iphash-3', 'test');
select pg_temp.expect_error($q$select public.submit_challenge('Ada Visitor','ada@example.test','Ada Co','https://ada.example','Retail','0123456789x','0123456789x','','',true,'iphash-4','test')$q$, 'rate limit per email');
reset role;

-- ---------------------------------------------------------------- signed-in non-admin
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}', false);
select pg_temp.ok((select count(*) from public.leads) = 0, 'non-admin sees no leads');
select pg_temp.ok((select count(*) from public.challenge_submissions) = 0, 'non-admin sees no challenges');
select pg_temp.ok((select count(*) from public.portfolio_projects) = 0, 'non-admin cannot see drafts');
select pg_temp.expect_error($q$insert into public.user_roles (user_id, role) values ('00000000-0000-0000-0000-0000000000b2', 'admin')$q$, 'non-admin self-promotion');
update public.services set title = 'Hacked';
select pg_temp.ok((select count(*) from public.services where title = 'Hacked') = 0, 'non-admin update affects no rows');
select pg_temp.ok((select count(*) from public.profiles) = 1, 'non-admin sees only own profile');
reset role;

-- ---------------------------------------------------------------- admin
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', false);
select pg_temp.ok(public.is_admin(), 'admin recognised');
select pg_temp.ok((select count(*) from public.portfolio_projects) = 4, 'admin sees draft projects');
select pg_temp.ok((select count(*) from public.leads where source = 'Website') = 1 and (select count(*) from public.leads where source = '24-hour challenge') = 3, 'inquiry and challenges created leads');
select pg_temp.ok((select count(*) from public.notifications) >= 4, 'notifications recorded');
select id as cid from public.challenge_submissions order by created_at limit 1 \gset
select pg_temp.expect_error(format($q$update public.challenge_submissions set status = 'delivered' where id = %L$q$, :'cid'), 'direct status change');
select pg_temp.expect_error(format($q$update public.challenge_submissions set deadline_at = now() + interval '9 days' where id = %L$q$, :'cid'), 'direct deadline change');
update public.challenge_submissions set internal_notes = 'Looks promising', owner_id = '00000000-0000-0000-0000-0000000000a1' where id = :'cid';
select pg_temp.expect_error(format($q$select public.challenge_transition(%L, 'complete')$q$, :'cid'), 'completing before acceptance');
select public.challenge_transition(:'cid', 'review');
select public.challenge_transition(:'cid', 'accept');
select pg_temp.ok((select deadline_at = accepted_at + interval '24 hours' from public.challenge_submissions where id = :'cid'), 'accept sets 24h deadline from server clock');
select public.challenge_transition(:'cid', 'pause', 'Waiting for logo files');
select pg_temp.ok((select status = 'paused' and paused_at is not null from public.challenge_submissions where id = :'cid'), 'pause records paused_at');
-- Simulate 2 hours of waiting.
reset role;
select set_config('app.challenge_transition', 'on', false);
update public.challenge_submissions set paused_at = paused_at - interval '2 hours' where id = :'cid';
select set_config('app.challenge_transition', 'off', false);
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', false);
select public.challenge_transition(:'cid', 'resume');
select pg_temp.ok((select paused_seconds between 7199 and 7205 and deadline_at between accepted_at + interval '25 hours 59 minutes' and accepted_at + interval '26 hours 1 minute'
  from public.challenge_submissions where id = :'cid'), 'resume extends deadline by paused time');
select public.challenge_transition(:'cid', 'complete');
select pg_temp.expect_error(format($q$select public.challenge_transition(%L, 'deliver')$q$, :'cid'), 'deliver without preview link');
select public.challenge_transition(:'cid', 'deliver', 'Sent', '{"preview_url":"https://preview.example/ada"}');
select pg_temp.ok((select status = 'delivered' and delivered_at is not null from public.challenge_submissions where id = :'cid'), 'delivered');
select pg_temp.ok((select count(*) from public.challenge_activity where submission_id = :'cid') >= 7, 'activity trail recorded');
update public.challenge_activity set message = 'x' where submission_id = :'cid';
delete from public.challenge_activity where submission_id = :'cid';
select pg_temp.ok((select count(*) from public.challenge_activity where submission_id = :'cid' and message = 'x') = 0
  and (select count(*) from public.challenge_activity where submission_id = :'cid') >= 7, 'activity history is append-only');
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'challenge-attachments') = 1, 'admin can see attachments');
-- Publishing and slug redirects.
update public.portfolio_projects set status = 'published', title = 'Atlas portal' where slug = 'project-1';
update public.portfolio_projects set slug = 'atlas-portal' where slug = 'project-1';
select pg_temp.ok((select to_path from public.redirects where from_path = '/work/project-1') = '/work/atlas-portal', 'slug change creates 301 redirect');
-- Invoices can't be marked paid without payments.
insert into public.clients (id, name, email) values ('00000000-0000-0000-0000-00000000c001', 'Client', 'c@example.test');
insert into public.projects (id, client_id, title) values ('00000000-0000-0000-0000-00000000d001', '00000000-0000-0000-0000-00000000c001', 'Build');
insert into public.invoices (id, project_id, amount, status) values ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-00000000d001', 1000, 'Sent');
select pg_temp.expect_error($q$update public.invoices set status = 'Paid' where id = '00000000-0000-0000-0000-00000000e001'$q$, 'paid without payments');
insert into public.payments (invoice_id, amount) values ('00000000-0000-0000-0000-00000000e001', 1000);
update public.invoices set status = 'Paid' where id = '00000000-0000-0000-0000-00000000e001';
select pg_temp.ok((select status = 'Paid' from public.invoices where id = '00000000-0000-0000-0000-00000000e001'), 'paid once payments cover the amount');
select pg_temp.ok((select count(*) from public.audit_logs where table_name = 'portfolio_projects' and actor_id = '00000000-0000-0000-0000-0000000000a1') >= 2, 'audit log captures admin edits');
reset role;

set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
select pg_temp.ok((select count(*) from public.portfolio_projects) = 1, 'published project visible to the public');
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'challenge-attachments') = 0, 'anon cannot list attachments');
select pg_temp.expect_error('select count(*) from public.audit_logs', 'anon reading audit log');
reset role;
\echo 'All RLS and workflow checks passed.'
