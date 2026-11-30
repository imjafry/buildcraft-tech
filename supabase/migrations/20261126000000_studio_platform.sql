-- BuildCraft studio platform: website content, portfolio, 24-hour challenge workflow,
-- media library, SEO, notifications and audit log. Additive: runs after
-- 20261001000000_initial_schema.sql and 20261030000000_crm_workspace.sql.

-- =====================================================================
-- Helpers
-- =====================================================================
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and public.has_role(auth.uid(), 'admin')
$$;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.server_time()
returns timestamptz language sql stable as $$ select now() $$;
grant execute on function public.server_time() to anon, authenticated;

-- =====================================================================
-- Profiles (one per auth user; admins are granted through user_roles)
-- =====================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  avatar_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "Users read own profile" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy "Users update own profile" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
grant select on public.profiles to authenticated;
grant update (full_name, avatar_url, email, updated_at) on public.profiles to authenticated;
grant all on public.profiles to service_role;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
insert into public.profiles (id, email)
  select id, coalesce(email, '') from auth.users on conflict (id) do nothing;

create policy "Admins manage roles" on public.user_roles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- Audit log (written only by triggers)
-- =====================================================================
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null check (action in ('insert', 'update', 'delete')),
  table_name text not null,
  record_id text,
  changes jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.audit_logs enable row level security;
create policy "Admins read audit log" on public.audit_logs for select to authenticated
  using (public.is_admin());
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
create index if not exists audit_logs_created_idx on public.audit_logs(created_at desc);
create index if not exists audit_logs_record_idx on public.audit_logs(table_name, record_id);

create or replace function public.write_audit_log()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  old_row jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  new_row jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  diff jsonb := '{}';
  k text;
begin
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(new_row) loop
      if k not in ('updated_at') and (old_row -> k) is distinct from (new_row -> k) then
        diff := diff || jsonb_build_object(k, jsonb_build_object('from', old_row -> k, 'to', new_row -> k));
      end if;
    end loop;
    if diff = '{}' then return new; end if;
  elsif tg_op = 'INSERT' then
    diff := new_row;
  else
    diff := old_row;
  end if;
  insert into public.audit_logs (actor_id, action, table_name, record_id, changes)
  values (auth.uid(), lower(tg_op), tg_table_name,
          coalesce(new_row ->> 'id', old_row ->> 'id', new_row ->> 'key', old_row ->> 'key', new_row ->> 'path', old_row ->> 'path'),
          diff);
  return coalesce(new, old);
end $$;

-- =====================================================================
-- Website content
-- =====================================================================
-- Keyed JSON documents: site identity, home, about, challenge copy, footer, navigation.
create table if not exists public.site_content (
  key text primary key check (key ~ '^[a-z0-9_-]{2,40}$'),
  value jsonb not null default '{}',
  updated_by uuid,
  updated_at timestamptz not null default now()
);

create table if not exists public.seo_metadata (
  path text primary key check (path ~ '^/[a-z0-9/_-]*$'),
  title text not null default '' check (char_length(title) <= 120),
  description text not null default '' check (char_length(description) <= 320),
  canonical_url text not null default '',
  og_title text not null default '',
  og_description text not null default '',
  og_image_url text not null default '',
  noindex boolean not null default false,
  structured_data jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.redirects (
  id uuid primary key default gen_random_uuid(),
  from_path text not null unique check (from_path ~ '^/'),
  to_path text not null check (to_path ~ '^/'),
  status_code int not null default 301 check (status_code in (301, 302, 308)),
  created_at timestamptz not null default now(),
  check (from_path <> to_path)
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 2 and 80),
  kicker text not null default '',
  summary text not null default '',
  description text not null default '',
  capabilities text[] not null default '{}',
  technologies text[] not null default '{}',
  deliverables text[] not null default '{}',
  visual text not null default 'application' check (visual in ('application', 'analytics', 'commerce', 'infrastructure')),
  position int not null default 0,
  published boolean not null default true,
  seo_title text not null default '',
  seo_description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.process_stages (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 60),
  summary text not null default '',
  detail text not null default '',
  outputs text[] not null default '{}',
  visual_labels text[] not null default '{}',
  position int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  scope text not null default 'challenge' check (scope in ('challenge', 'general', 'services')),
  question text not null check (char_length(question) between 5 and 240),
  answer text not null check (char_length(answer) between 2 and 3000),
  position int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- Portfolio
-- =====================================================================
create table if not exists public.project_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null unique,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 120),
  category_id uuid references public.project_categories(id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  featured boolean not null default false,
  position int not null default 0,
  client_name text not null default '',
  client_id uuid references public.clients(id) on delete set null,
  crm_project_id uuid references public.projects(id) on delete set null,
  year text not null default '',
  role text not null default '',
  summary text not null default '' check (char_length(summary) <= 600),
  -- Case-study sections, in the order the public template renders them.
  overview text not null default '',
  key_features jsonb not null default '[]',
  problems_solved jsonb not null default '[]',
  tech_groups jsonb not null default '[]',
  role_detail text not null default '',
  team text not null default '',
  technical_details jsonb not null default '[]',
  future_plans text not null default '',
  results jsonb not null default '[]',
  cover_url text not null default '',
  cover_alt text not null default '',
  -- Live preview: 'embed' frames preview_url when the site allows it; 'media' shows images/video only.
  live_url text not null default '',
  preview_mode text not null default 'none' check (preview_mode in ('embed', 'media', 'none')),
  preview_url text not null default '',
  preview_image_url text not null default '',
  preview_video_url text not null default '',
  preview_embeddable boolean,
  preview_checked_at timestamptz,
  show_external_link boolean not null default true,
  seo_title text not null default '',
  seo_description text not null default '',
  og_image_url text not null default '',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(key_features) = 'array' and jsonb_typeof(problems_solved) = 'array'
         and jsonb_typeof(tech_groups) = 'array' and jsonb_typeof(technical_details) = 'array'
         and jsonb_typeof(results) = 'array')
);
create index if not exists portfolio_projects_status_idx on public.portfolio_projects(status, position);

create table if not exists public.portfolio_media (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.portfolio_projects(id) on delete cascade,
  url text not null,
  storage_path text not null default '',
  kind text not null default 'image' check (kind in ('image', 'video')),
  alt text not null default '',
  caption text not null default '',
  width int,
  height int,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists portfolio_media_project_idx on public.portfolio_media(project_id, position);

create or replace function public.portfolio_before_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  if tg_op = 'UPDATE' and old.slug <> new.slug and old.published_at is not null then
    -- Keep old public URLs working with a permanent redirect.
    insert into public.redirects (from_path, to_path, status_code)
    values ('/work/' || old.slug, '/work/' || new.slug, 301)
    on conflict (from_path) do update set to_path = excluded.to_path;
    update public.redirects set to_path = '/work/' || new.slug where to_path = '/work/' || old.slug;
    delete from public.redirects where from_path = '/work/' || new.slug;
  end if;
  return new;
end $$;
create trigger portfolio_projects_before_write before insert or update on public.portfolio_projects
  for each row execute function public.portfolio_before_write();

-- Reviews: approval + publishing controls and optional link to a case study.
alter table public.reviews
  add column if not exists approved boolean not null default false,
  add column if not exists featured boolean not null default false,
  add column if not exists position int not null default 0,
  add column if not exists source_url text not null default '',
  add column if not exists avatar_url text not null default '',
  add column if not exists client_id uuid references public.clients(id) on delete set null,
  add column if not exists portfolio_project_id uuid references public.portfolio_projects(id) on delete set null;
drop policy if exists "Public reads published reviews" on public.reviews;
create policy "Public reads approved published reviews" on public.reviews
  for select to anon, authenticated using (published and approved);

-- =====================================================================
-- CRM extensions
-- =====================================================================
alter table public.leads
  add column if not exists phone text not null default '',
  add column if not exists service text not null default '',
  add column if not exists budget text not null default '',
  add column if not exists timeline text not null default '',
  add column if not exists assigned_to uuid references public.profiles(id) on delete set null;

alter table public.projects
  add column if not exists description text not null default '',
  add column if not exists budget numeric(12,2) check (budget is null or budget >= 0),
  add column if not exists start_date date,
  add column if not exists due_date date,
  add column if not exists notes text not null default '';

alter table public.tasks
  add column if not exists description text not null default '',
  add column if not exists assigned_to uuid references public.profiles(id) on delete set null,
  add column if not exists challenge_submission_id uuid,
  add column if not exists completed_at timestamptz;

alter table public.inquiries
  add column if not exists ip_hash text not null default '',
  add column if not exists user_agent text not null default '';

-- Payments: an invoice is "Paid" only when recorded payments cover its amount.
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  paid_at date not null default current_date,
  method text not null default '',
  reference text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists payments_invoice_idx on public.payments(invoice_id);

create or replace function public.invoice_paid_guard()
returns trigger language plpgsql set search_path = public as $$
declare paid numeric;
begin
  if new.status = 'Paid' then
    select coalesce(sum(amount), 0) into paid from public.payments where invoice_id = new.id;
    if paid < new.amount then
      raise exception 'Record payments covering % before marking this invoice paid (recorded: %).', new.amount, paid
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end $$;
create trigger invoices_paid_guard before insert or update on public.invoices
  for each row execute function public.invoice_paid_guard();

-- =====================================================================
-- Notifications (in-app; email delivery status is recorded by the server)
-- =====================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  title text not null,
  body text not null default '',
  link text not null default '',
  email_status text not null default 'pending' check (email_status in ('pending', 'sent', 'failed', 'not_configured', 'skipped')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_created_idx on public.notifications(created_at desc);

-- =====================================================================
-- Public form throttling
-- =====================================================================
create table if not exists public.form_rate_log (
  id bigint generated always as identity primary key,
  kind text not null,
  ip_hash text not null default '',
  email_hash text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists form_rate_log_idx on public.form_rate_log(kind, created_at desc);

create or replace function public.form_rate_check(_kind text, _ip_hash text, _email text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  v_email_hash text := encode(digest(lower(trim(coalesce(_email, ''))), 'sha256'), 'hex');
  by_ip int; by_email int;
begin
  delete from public.form_rate_log where created_at < now() - interval '2 days';
  select count(*) into by_ip from public.form_rate_log
    where kind = _kind and ip_hash = coalesce(_ip_hash, '') and coalesce(_ip_hash, '') <> ''
      and created_at > now() - interval '1 hour';
  select count(*) into by_email from public.form_rate_log
    where kind = _kind and email_hash = v_email_hash
      and created_at > now() - interval '1 day';
  if by_ip >= 5 or by_email >= 3 then
    raise exception 'Too many submissions. Please try again later.' using errcode = 'P0429';
  end if;
  insert into public.form_rate_log (kind, ip_hash, email_hash) values (_kind, coalesce(_ip_hash, ''), v_email_hash);
end $$;
revoke all on function public.form_rate_check(text, text, text) from public, anon, authenticated;

-- =====================================================================
-- Contact inquiries go through a throttled function, not direct inserts
-- =====================================================================
drop policy if exists "Anyone can submit an inquiry" on public.inquiries;
revoke insert on public.inquiries from anon;

create or replace function public.inquiry_to_lead()
returns trigger language plpgsql security definer set search_path = public as $$
declare new_lead uuid;
begin
  insert into public.leads (name, email, company, source, service, budget, timeline, notes, tags, activities)
  values (new.name, new.email, coalesce(new.company, ''), 'Website', new.service, new.budget, new.timeline,
          new.message, array[new.service], array['Inquiry received from the website'])
  returning id into new_lead;
  new.lead_id := new_lead;
  insert into public.notifications (kind, title, body, link)
  values ('inquiry', 'New project inquiry from ' || new.name,
          new.service || ' · ' || new.budget || ' · ' || new.timeline, '/admin/leads?lead=' || new_lead);
  return new;
end $$;

create or replace function public.submit_inquiry(
  _name text, _email text, _company text, _service text, _budget text, _timeline text,
  _message text, _ip_hash text default '', _user_agent text default ''
) returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if _email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address.' using errcode = '22023';
  end if;
  perform public.form_rate_check('inquiry', _ip_hash, _email);
  insert into public.inquiries (name, email, company, service, budget, timeline, message, ip_hash, user_agent)
  values (trim(_name), trim(_email), nullif(trim(coalesce(_company, '')), ''), _service, _budget, _timeline,
          trim(_message), left(coalesce(_ip_hash, ''), 128), left(coalesce(_user_agent, ''), 300))
  returning id into new_id;
  return new_id;
end $$;
grant execute on function public.submit_inquiry(text, text, text, text, text, text, text, text, text) to anon, authenticated;

-- =====================================================================
-- 24-hour redesign challenge
-- =====================================================================
create table if not exists public.challenge_submissions (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('BC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  upload_token uuid not null unique default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 100),
  email text not null check (char_length(email) between 5 and 255),
  company text not null check (char_length(company) between 1 and 120),
  website_url text not null check (website_url ~* '^https?://' and char_length(website_url) <= 500),
  industry text not null check (char_length(industry) between 2 and 80),
  current_problems text not null check (char_length(current_problems) between 10 and 4000),
  desired_improvements text not null check (char_length(desired_improvements) between 10 and 4000),
  reference_sites text not null default '' check (char_length(reference_sites) <= 2000),
  additional_info text not null default '' check (char_length(additional_info) <= 4000),
  consent boolean not null check (consent),
  consent_at timestamptz not null default now(),
  status text not null default 'new' check (status in
    ('new', 'reviewing', 'needs_info', 'rejected', 'in_progress', 'paused', 'completed', 'delivered', 'closed')),
  owner_id uuid references public.profiles(id) on delete set null,
  accepted_at timestamptz,
  deadline_at timestamptz,
  paused_at timestamptz,
  paused_seconds int not null default 0 check (paused_seconds >= 0),
  completed_at timestamptz,
  delivered_at timestamptz,
  preview_url text not null default '' check (preview_url = '' or preview_url ~* '^https?://'),
  preview_note text not null default '',
  info_request text not null default '',
  rejection_reason text not null default '',
  internal_notes text not null default '',
  follow_up_at date,
  lead_id uuid references public.leads(id) on delete set null,
  ip_hash text not null default '',
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists challenge_status_idx on public.challenge_submissions(status, created_at desc);
alter table public.tasks
  drop constraint if exists tasks_challenge_submission_fk,
  add constraint tasks_challenge_submission_fk foreign key (challenge_submission_id)
    references public.challenge_submissions(id) on delete set null;

create table if not exists public.challenge_activity (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.challenge_submissions(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null,
  message text not null default '',
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists challenge_activity_idx on public.challenge_activity(submission_id, created_at);

create table if not exists public.challenge_attachments (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.challenge_submissions(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes int not null check (size_bytes between 1 and 10485760),
  created_at timestamptz not null default now()
);

-- Timer fields change only through challenge_transition(), which uses the database clock.
create or replace function public.challenge_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(current_setting('app.challenge_transition', true), '') <> 'on' and (
       new.status is distinct from old.status or new.accepted_at is distinct from old.accepted_at
    or new.deadline_at is distinct from old.deadline_at or new.paused_at is distinct from old.paused_at
    or new.paused_seconds is distinct from old.paused_seconds or new.completed_at is distinct from old.completed_at
    or new.delivered_at is distinct from old.delivered_at or new.upload_token is distinct from old.upload_token
    or new.reference is distinct from old.reference or new.created_at is distinct from old.created_at) then
    raise exception 'Use the challenge workflow actions to change status or timing.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger challenge_submissions_guard before update on public.challenge_submissions
  for each row execute function public.challenge_guard();

create or replace function public.submit_challenge(
  _full_name text, _email text, _company text, _website_url text, _industry text,
  _current_problems text, _desired_improvements text, _reference_sites text, _additional_info text,
  _consent boolean, _ip_hash text default '', _user_agent text default ''
) returns jsonb language plpgsql security definer set search_path = public as $$
declare rec public.challenge_submissions; new_lead uuid;
begin
  if _email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address.' using errcode = '22023';
  end if;
  if coalesce(_consent, false) is not true then
    raise exception 'Consent is required to submit the challenge.' using errcode = '22023';
  end if;
  perform public.form_rate_check('challenge', _ip_hash, _email);
  insert into public.leads (name, email, company, source, service, notes, tags, activities)
  values (trim(_full_name), trim(_email), trim(_company), '24-hour challenge', 'Website redesign',
          trim(_website_url) || E'\n' || trim(_current_problems), array['24-hour challenge'],
          array['24-hour challenge request received'])
  returning id into new_lead;
  insert into public.challenge_submissions (full_name, email, company, website_url, industry, current_problems,
    desired_improvements, reference_sites, additional_info, consent, ip_hash, user_agent, lead_id)
  values (trim(_full_name), trim(_email), trim(_company), trim(_website_url), trim(_industry), trim(_current_problems),
    trim(_desired_improvements), trim(coalesce(_reference_sites, '')), trim(coalesce(_additional_info, '')), true,
    left(coalesce(_ip_hash, ''), 128), left(coalesce(_user_agent, ''), 300), new_lead)
  returning * into rec;
  insert into public.challenge_activity (submission_id, kind, message)
  values (rec.id, 'submitted', 'Submitted from the 24-hour challenge page');
  insert into public.notifications (kind, title, body, link)
  values ('challenge', 'New 24-hour challenge: ' || rec.company, rec.website_url, '/admin/challenge/' || rec.id);
  return jsonb_build_object('id', rec.id, 'reference', rec.reference, 'upload_token', rec.upload_token);
end $$;
grant execute on function public.submit_challenge(text, text, text, text, text, text, text, text, text, boolean, text, text) to anon, authenticated;

-- Attachments: uploaded within an hour of submitting, max 5 files, into <upload_token>/<file>.
create or replace function public.challenge_upload_allowed(_object_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.challenge_submissions s
    where s.upload_token::text = split_part(_object_name, '/', 1)
      and s.created_at > now() - interval '1 hour'
      and (select count(*) from public.challenge_attachments a where a.submission_id = s.id) < 5
  ) and _object_name ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}$'
$$;
grant execute on function public.challenge_upload_allowed(text) to anon, authenticated;

create or replace function public.register_challenge_attachment(
  _upload_token uuid, _storage_path text, _file_name text, _mime_type text, _size_bytes int
) returns void language plpgsql security definer set search_path = public as $$
declare sub_id uuid;
begin
  if not public.challenge_upload_allowed(_storage_path) or split_part(_storage_path, '/', 1) <> _upload_token::text then
    raise exception 'This upload is not allowed.' using errcode = '42501';
  end if;
  if _mime_type not in ('image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf') then
    raise exception 'Only PNG, JPEG, WebP, GIF and PDF files are accepted.' using errcode = '22023';
  end if;
  if _size_bytes < 1 or _size_bytes > 10485760 then
    raise exception 'Files must be 10 MB or smaller.' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'challenge-attachments' and name = _storage_path) then
    raise exception 'Upload the file before registering it.' using errcode = '22023';
  end if;
  select id into sub_id from public.challenge_submissions where upload_token = _upload_token;
  insert into public.challenge_attachments (submission_id, storage_path, file_name, mime_type, size_bytes)
  values (sub_id, _storage_path, left(_file_name, 200), _mime_type, _size_bytes);
end $$;
grant execute on function public.register_challenge_attachment(uuid, text, text, text, int) to anon, authenticated;

create or replace function public.challenge_transition(_id uuid, _action text, _note text default '', _payload jsonb default '{}')
returns public.challenge_submissions language plpgsql security definer set search_path = public as $$
declare
  rec public.challenge_submissions;
  t timestamptz := now();
  paused_for int;
  allowed boolean;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can change a challenge.' using errcode = '42501';
  end if;
  select * into rec from public.challenge_submissions where id = _id for update;
  if not found then raise exception 'Challenge not found.' using errcode = 'P0002'; end if;

  allowed := case _action
    when 'review'       then rec.status in ('new', 'needs_info')
    when 'request_info' then rec.status in ('new', 'reviewing', 'needs_info')
    when 'accept'       then rec.status in ('new', 'reviewing', 'needs_info')
    when 'reject'       then rec.status in ('new', 'reviewing', 'needs_info', 'in_progress', 'paused')
    when 'pause'        then rec.status = 'in_progress'
    when 'resume'       then rec.status = 'paused'
    when 'complete'     then rec.status in ('in_progress', 'paused')
    when 'deliver'      then rec.status in ('completed', 'delivered')
    when 'reopen'       then rec.status in ('rejected', 'closed')
    when 'close'        then rec.status in ('delivered', 'completed', 'rejected')
    else false end;
  if not allowed then
    raise exception 'Cannot % a challenge that is %.', replace(_action, '_', ' '), replace(rec.status, '_', ' ')
      using errcode = '22023';
  end if;

  perform set_config('app.challenge_transition', 'on', true);
  paused_for := case when rec.paused_at is not null then greatest(0, extract(epoch from (t - rec.paused_at))::int) else 0 end;

  if _action = 'review' then
    update public.challenge_submissions set status = 'reviewing' where id = _id returning * into rec;
  elsif _action = 'request_info' then
    update public.challenge_submissions set status = 'needs_info', info_request = coalesce(_note, '')
      where id = _id returning * into rec;
  elsif _action = 'accept' then
    update public.challenge_submissions
      set status = 'in_progress', accepted_at = t, deadline_at = t + interval '24 hours',
          paused_at = null, paused_seconds = 0, completed_at = null, delivered_at = null
      where id = _id returning * into rec;
  elsif _action = 'reject' then
    update public.challenge_submissions
      set status = 'rejected', rejection_reason = coalesce(_note, ''),
          paused_seconds = paused_seconds + paused_for, paused_at = null
      where id = _id returning * into rec;
  elsif _action = 'pause' then
    update public.challenge_submissions set status = 'paused', paused_at = t, info_request = coalesce(nullif(_note, ''), info_request)
      where id = _id returning * into rec;
  elsif _action = 'resume' then
    update public.challenge_submissions
      set status = 'in_progress', paused_at = null, paused_seconds = paused_seconds + paused_for,
          deadline_at = deadline_at + make_interval(secs => paused_for)
      where id = _id returning * into rec;
  elsif _action = 'complete' then
    update public.challenge_submissions
      set status = 'completed', completed_at = t, paused_at = null,
          paused_seconds = paused_seconds + paused_for,
          deadline_at = deadline_at + make_interval(secs => paused_for)
      where id = _id returning * into rec;
  elsif _action = 'deliver' then
    if coalesce(_payload ->> 'preview_url', rec.preview_url) !~* '^https?://' then
      raise exception 'Add the preview link before delivering.' using errcode = '22023';
    end if;
    update public.challenge_submissions
      set status = 'delivered', delivered_at = t,
          preview_url = coalesce(_payload ->> 'preview_url', preview_url),
          preview_note = coalesce(_payload ->> 'preview_note', preview_note)
      where id = _id returning * into rec;
  elsif _action = 'reopen' then
    update public.challenge_submissions set status = 'reviewing' where id = _id returning * into rec;
  elsif _action = 'close' then
    update public.challenge_submissions set status = 'closed' where id = _id returning * into rec;
  end if;
  perform set_config('app.challenge_transition', 'off', true);

  insert into public.challenge_activity (submission_id, actor_id, kind, message, metadata)
  values (_id, auth.uid(), _action, coalesce(_note, ''), coalesce(_payload, '{}'));
  return rec;
end $$;
grant execute on function public.challenge_transition(uuid, text, text, jsonb) to authenticated;

-- =====================================================================
-- Media library
-- =====================================================================
create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  bucket text not null default 'project-media',
  path text not null,
  public_url text not null,
  file_name text not null,
  mime_type text not null default '',
  size_bytes int not null default 0,
  width int,
  height int,
  alt text not null default '',
  folder text not null default 'general' check (folder in ('general', 'projects', 'founder', 'documents', 'seo')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (bucket, path)
);

update storage.buckets set file_size_limit = 26214400,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml', 'image/avif',
    'video/mp4', 'video/webm', 'application/pdf']
  where id = 'project-media';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('challenge-attachments', 'challenge-attachments', false, 10485760,
        array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Visitors upload challenge attachments" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'challenge-attachments' and public.challenge_upload_allowed(name));
create policy "Admins read challenge attachments" on storage.objects for select to authenticated
  using (bucket_id = 'challenge-attachments' and public.is_admin());
create policy "Admins delete challenge attachments" on storage.objects for delete to authenticated
  using (bucket_id = 'challenge-attachments' and public.is_admin());

-- =====================================================================
-- Row level security for the new tables
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['site_content', 'seo_metadata', 'redirects', 'services', 'process_stages', 'faqs',
    'project_categories', 'portfolio_projects', 'portfolio_media', 'payments', 'notifications',
    'form_rate_log', 'challenge_submissions', 'challenge_activity', 'challenge_attachments', 'media_assets'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
  foreach t in array array['site_content', 'seo_metadata', 'redirects', 'services', 'process_stages', 'faqs',
    'project_categories', 'portfolio_projects', 'portfolio_media', 'payments', 'notifications',
    'challenge_submissions', 'challenge_attachments', 'media_assets'] loop
    execute format('create policy "Admins manage %s" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  foreach t in array array['site_content', 'seo_metadata', 'services', 'process_stages', 'faqs', 'portfolio_projects',
    'payments', 'challenge_submissions', 'media_assets'] loop
    if t not in ('payments', 'media_assets') then
      execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
    end if;
  end loop;
  foreach t in array array['site_content', 'seo_metadata', 'redirects', 'services', 'process_stages', 'faqs',
    'project_categories', 'portfolio_projects', 'portfolio_media', 'reviews', 'leads', 'clients', 'projects',
    'invoices', 'payments', 'tasks', 'challenge_submissions', 'media_assets', 'user_roles', 'studio_settings'] loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.write_audit_log()', t, t);
  end loop;
end $$;

-- Challenge activity is append-only.
create policy "Admins read challenge activity" on public.challenge_activity for select to authenticated using (public.is_admin());
create policy "Admins add challenge notes" on public.challenge_activity for insert to authenticated
  with check (public.is_admin() and kind in ('note', 'email') and actor_id = auth.uid());
grant select, insert on public.challenge_activity to authenticated;

-- Public read access: published website content only.
create policy "Public reads site content" on public.site_content for select to anon, authenticated using (true);
create policy "Public reads SEO metadata" on public.seo_metadata for select to anon, authenticated using (true);
create policy "Public reads redirects" on public.redirects for select to anon, authenticated using (true);
create policy "Public reads published services" on public.services for select to anon, authenticated using (published);
create policy "Public reads published process" on public.process_stages for select to anon, authenticated using (published);
create policy "Public reads published FAQs" on public.faqs for select to anon, authenticated using (published);
create policy "Public reads categories" on public.project_categories for select to anon, authenticated using (true);
create policy "Public reads published projects" on public.portfolio_projects for select to anon, authenticated
  using (status = 'published');
create policy "Public reads published project media" on public.portfolio_media for select to anon, authenticated
  using (exists (select 1 from public.portfolio_projects p where p.id = project_id and p.status = 'published'));
grant select on public.site_content, public.seo_metadata, public.redirects, public.services, public.process_stages,
  public.faqs, public.project_categories, public.portfolio_projects, public.portfolio_media, public.reviews to anon;

-- Lock everything else away from the anonymous role (Supabase grants it table access by default).
revoke all on public.leads, public.clients, public.projects, public.invoices, public.invoice_items, public.tasks,
  public.studio_settings, public.payments, public.notifications, public.form_rate_log, public.challenge_submissions,
  public.challenge_activity, public.challenge_attachments, public.media_assets, public.audit_logs,
  public.profiles, public.user_roles, public.inquiries from anon;

-- =====================================================================
-- Seed: the services, process and categories that exist on the current site.
-- Portfolio entries are seeded as drafts because their content is still placeholder.
-- =====================================================================
insert into public.project_categories (slug, name, position) values
  ('web-applications', 'Web applications', 1),
  ('dashboards-admin', 'Dashboards & admin', 2),
  ('e-commerce', 'E-commerce', 3),
  ('apis-backend', 'APIs & backend', 4)
on conflict (slug) do nothing;

insert into public.services (slug, title, kicker, summary, description, capabilities, technologies, deliverables, visual, position) values
  ('web-applications', 'Web applications', 'Product engineering',
   'SaaS platforms and portals built on React and Next.js.',
   'Customer-facing products and portals, engineered from the interface down to the data model so they stay fast and maintainable as they grow.',
   array['SaaS platforms', 'Client and partner portals', 'Authentication and roles', 'Responsive interfaces'],
   array['React', 'Next.js', 'Vue', 'TypeScript', 'Tailwind'],
   array['Product brief', 'Interactive prototype', 'Production application'], 'application', 1),
  ('dashboards-admin', 'Dashboards & admin', 'Business intelligence',
   'Data-heavy internal tools your team enjoys using.',
   'Internal tools that turn operational data into clear screens: tables, filters, workflows and reports your team can rely on every day.',
   array['Admin panels', 'Reporting dashboards', 'Workflow tools', 'Role-based access'],
   array['TypeScript', 'React', 'Tailwind', 'Node.js'],
   array['Information architecture', 'Dashboard build', 'Data integrations'], 'analytics', 2),
  ('e-commerce', 'E-commerce', 'Digital commerce',
   'Fast stores and custom checkout flows.',
   'Online stores and checkout flows built for speed and clarity, from catalogue structure to the last step of payment.',
   array['Storefronts', 'Custom checkout flows', 'Catalogue management', 'Performance tuning'],
   array['OpenCart', 'PHP', 'MySQL', 'Vue'],
   array['Store build', 'Checkout flow', 'Launch support'], 'commerce', 3),
  ('apis-backend', 'APIs & backend', 'Connected systems',
   'Node, Express and SQL services that scale.',
   'Backend services and APIs that connect products, partners and data — designed with clear contracts, validation and room to scale.',
   array['REST APIs', 'Integrations', 'Database design', 'Background jobs'],
   array['Node.js', 'Express', 'Spring Boot', 'MySQL', 'PostgreSQL'],
   array['API design', 'Service implementation', 'Documentation'], 'infrastructure', 4)
on conflict (slug) do nothing;

insert into public.process_stages (title, summary, detail, outputs, visual_labels, position)
select * from (values
  ('Discover', 'Goals, users and scope, aligned in a workshop.',
   'Start with the right questions. Define the product, map the user journey and turn priorities into a focused plan.',
   array['Product brief', 'User journeys', 'Scope & milestones'], array['Goals', 'Users', 'Scope', 'Plan'], 1),
  ('Design', 'Prototype and agree before writing code.',
   'Make the idea tangible. Explore the interface, connect the key screens and refine the experience before development.',
   array['Wireframes', 'Interactive prototype', 'Design system'], array['Layout', 'Components', 'Prototype', 'Review'], 2),
  ('Build', 'Weekly demos, clean code, tested releases.',
   'Build in clear increments. Connect the interface and services, test the critical paths and review progress together.',
   array['Full-stack development', 'Quality checks', 'Weekly demos'], array['Interface', 'Services', 'Tests', 'Release'], 3),
  ('Launch', 'Deploy, monitor and keep improving.',
   'Bring the product into the real world. Prepare deployment, check the live experience and use feedback to shape what comes next.',
   array['Deployment', 'Live checks', 'Next iteration'], array['Deploy', 'Monitor', 'Feedback', 'Improve'], 4)
) v where not exists (select 1 from public.process_stages);

insert into public.faqs (scope, question, answer, position)
select * from (values
  ('challenge', 'When does the 24 hours start?',
   'The clock starts when we accept your request and have everything we need from you. If we have to wait for information during the redesign, the timer pauses until it arrives.', 1),
  ('challenge', 'What will I receive?',
   'A private preview link to a redesigned website concept based on your current site and the goals you describe.', 2),
  ('challenge', 'Is the concept a finished website?',
   'No. It is a design and front-end concept that shows the direction. Moving content, integrations and hosting to a production website is a separate project.', 3),
  ('challenge', 'Is every request accepted?',
   'We review each request first and confirm whether it is a good fit before starting. If we need more information we will ask by email.', 4),
  ('challenge', 'What happens to the files I upload?',
   'Attachments are stored privately and are only visible to the studio while we review and work on your request.', 5)
) v(scope, question, answer, position) where not exists (select 1 from public.faqs);

insert into public.portfolio_projects (slug, title, category_id, status, position, summary, year, role, tech_groups)
select v.slug, v.title, c.id, 'draft', v.position, v.summary, '', '', v.tech
from (values
  ('project-1', '[Project name]', 'web-applications', 1, '[One-sentence summary of what you built and the result it created for the client.]',
    '[{"group":"Frontend","items":["React","Next.js","TypeScript","Tailwind"]},{"group":"Backend","items":["Node.js","MySQL"]}]'::jsonb),
  ('project-2', '[Project name]', 'dashboards-admin', 2, '[One-sentence summary of the dashboard and its impact.]',
    '[{"group":"Frontend","items":["React","TypeScript"]},{"group":"Backend","items":["Node.js","MySQL"]}]'::jsonb),
  ('project-3', '[Project name]', 'e-commerce', 3, '[One-sentence summary of the store and its impact.]',
    '[{"group":"Frontend","items":["Vue","Tailwind"]},{"group":"Backend","items":["PHP","MySQL"]}]'::jsonb),
  ('project-4', '[Project name]', 'apis-backend', 4, '[One-sentence summary of the platform and its impact.]',
    '[{"group":"Frontend","items":["Next.js"]},{"group":"Backend","items":["Node.js","Express","MySQL"]}]'::jsonb)
) v(slug, title, category, position, summary, tech)
join public.project_categories c on c.slug = v.category
on conflict (slug) do nothing;
