-- BuildCraft — AI Lead Intelligence module (lead discovery, verification, website audits,
-- scoring, personalised outreach via IMAP/SMTP mailbox, WhatsApp leads, campaigns, jobs).
-- Additive only: every object is new and prefixed li_. No existing table is altered.
-- Runs after 20261128100000_admin_table_grants.sql.

-- =====================================================================
-- Configuration
-- =====================================================================
create table if not exists public.li_providers (
  id text primary key,
  name text not null,
  capabilities text[] not null default '{}',
  enabled boolean not null default true,
  supported boolean not null default true,
  support_note text not null default '',
  priority int not null default 100,
  settings jsonb not null default '{}',
  health_status text not null default 'unknown' check (health_status in ('unknown', 'healthy', 'degraded', 'down')),
  health_checked_at timestamptz,
  last_error text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.li_api_keys (
  id uuid primary key default gen_random_uuid(),
  provider_id text not null references public.li_providers(id) on delete cascade,
  label text not null check (length(label) between 1 and 80),
  enabled boolean not null default true,
  is_default boolean not null default false,
  priority int not null default 100,
  key_hint text not null default '',
  status text not null default 'untested' check (status in ('untested', 'ok', 'error', 'rate_limited', 'revoked')),
  settings jsonb not null default '{}',
  last_tested_at timestamptz,
  last_used_at timestamptz,
  last_error text not null default '',
  rate_limited_until timestamptz,
  success_count bigint not null default 0,
  error_count bigint not null default 0,
  rotated_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_id, label)
);
create unique index if not exists li_api_keys_one_default on public.li_api_keys(provider_id) where is_default;
create index if not exists li_api_keys_provider_idx on public.li_api_keys(provider_id, enabled, priority);

-- Encrypted key material. No policies and no grants for anon/authenticated: only the
-- service role (server code) can read or write it. The browser never sees it.
create table if not exists public.li_api_key_secrets (
  key_id uuid primary key references public.li_api_keys(id) on delete cascade,
  ciphertext text not null,
  iv text not null,
  version int not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists public.li_provider_usage (
  id bigint generated always as identity primary key,
  provider_id text not null,
  key_id uuid references public.li_api_keys(id) on delete set null,
  task text not null default '',
  outcome text not null check (outcome in ('success', 'error', 'rate_limited', 'timeout', 'unavailable')),
  http_status int,
  latency_ms int,
  units numeric(14,4) not null default 0,
  estimated_cost numeric(12,6) not null default 0,
  error text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists li_provider_usage_created_idx on public.li_provider_usage(created_at desc);
create index if not exists li_provider_usage_key_idx on public.li_provider_usage(key_id, created_at desc);
create index if not exists li_provider_usage_provider_idx on public.li_provider_usage(provider_id, created_at desc);

-- Which providers (in order) handle each task.
create table if not exists public.li_task_routing (
  task text primary key check (task in ('discovery', 'website_analysis', 'contact_research', 'email_verification',
    'qualification', 'personalization', 'performance')),
  provider_order text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.li_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Per-country eligibility for unsolicited B2B email. Defaults are conservative and must be
-- reviewed: "consent_required" and "needs_review" both block automatic sending.
create table if not exists public.li_country_rules (
  country_code text primary key check (country_code ~ '^[A-Z]{2}$'),
  country_name text not null,
  in_europe boolean not null default true,
  email_basis text not null default 'needs_review'
    check (email_basis in ('needs_review', 'legitimate_interest', 'consent_required', 'blocked')),
  notes text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.li_exclusions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('domain', 'name', 'email', 'phone')),
  value text not null,
  reason text not null default '',
  created_at timestamptz not null default now(),
  unique (kind, value)
);

create table if not exists public.li_suppression (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  reason text not null check (reason in ('unsubscribed', 'bounced', 'complaint', 'not_interested', 'manual')),
  source text not null default '',
  created_at timestamptz not null default now()
);

-- =====================================================================
-- Discovery and leads
-- =====================================================================
create table if not exists public.li_searches (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  countries text[] not null default '{}',
  cities text[] not null default '{}',
  industries text[] not null default '{}',
  target_count int not null default 20 check (target_count between 1 and 500),
  filters jsonb not null default '{}',
  exclusions text[] not null default '{}',
  status text not null default 'queued' check (status in ('queued', 'running', 'completed', 'failed', 'cancelled')),
  workflow_id text,
  found_count int not null default 0,
  new_count int not null default 0,
  duplicate_count int not null default 0,
  qualified_count int not null default 0,
  rejected_count int not null default 0,
  progress jsonb not null default '{}',
  error text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists li_searches_created_idx on public.li_searches(created_at desc);

create table if not exists public.li_businesses (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  name text not null,
  normalized_name text not null,
  industry text not null default '',
  category text not null default '',
  city text not null default '',
  country_code text not null default '',
  address text not null default '',
  latitude double precision,
  longitude double precision,
  website_url text not null default '',
  website_domain text not null default '',
  phone text not null default '',
  contact_person text not null default '',
  primary_email text not null default '',
  whatsapp_number text not null default '',
  socials jsonb not null default '{}',
  external_ids jsonb not null default '{}',
  source_provider text not null default '',
  independence text not null default 'unknown' check (independence in ('independent', 'chain', 'unknown')),
  independence_reason text not null default '',
  activity_status text not null default 'unknown' check (activity_status in ('operating', 'closed', 'unknown')),
  website_status text not null default 'unknown' check (website_status in ('unknown', 'none', 'free_subdomain',
    'http_only', 'broken', 'outdated', 'needs_improvement', 'good')),
  website_platform text not null default '',
  email_status text not null default 'none' check (email_status in ('verified', 'unverified', 'none')),
  whatsapp_status text not null default 'none' check (whatsapp_status in ('verified', 'phone_only', 'none')),
  lead_status text not null default 'discovered' check (lead_status in ('discovered', 'verifying', 'verified',
    'qualified', 'rejected', 'excluded')),
  rejection_reasons text[] not null default '{}',
  outreach_status text not null default 'none' check (outreach_status in ('none', 'drafted', 'contacted', 'replied',
    'interested', 'meeting', 'not_interested', 'converted', 'unsubscribed', 'bounced')),
  score int check (score between 0 and 100),
  score_category text not null default '',
  source_confidence numeric(4,3) not null default 0,
  opportunity_summary text not null default '',
  outreach_angle text not null default '',
  notes text not null default '',
  tags text[] not null default '{}',
  search_id uuid references public.li_searches(id) on delete set null,
  crm_lead_id uuid references public.leads(id) on delete set null,
  verified_at timestamptz,
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists li_businesses_status_idx on public.li_businesses(lead_status, score desc);
create index if not exists li_businesses_country_idx on public.li_businesses(country_code, industry);
create index if not exists li_businesses_domain_idx on public.li_businesses(website_domain) where website_domain <> '';
create index if not exists li_businesses_phone_idx on public.li_businesses(phone) where phone <> '';
create index if not exists li_businesses_activity_idx on public.li_businesses(last_activity_at desc);
create index if not exists li_businesses_search_idx on public.li_businesses(search_id);

create table if not exists public.li_evidence (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.li_businesses(id) on delete cascade,
  claim text not null check (claim in ('existence', 'activity', 'independence', 'email', 'phone', 'address',
    'whatsapp', 'contact_person', 'website', 'website_issue', 'social')),
  source_url text not null,
  source_type text not null check (source_type in ('official_website', 'google_maps', 'google_places', 'openstreetmap',
    'directory', 'social_profile', 'pagespeed', 'inspection', 'dns', 'manual')),
  summary text not null default '',
  excerpt text not null default '',
  verification_status text not null default 'unverified' check (verification_status in ('verified', 'unverified', 'rejected')),
  confidence numeric(4,3) not null default 0 check (confidence between 0 and 1),
  retrieved_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  fingerprint text generated always as (md5(claim || '|' || source_url || '|' || summary)) stored
);
create index if not exists li_evidence_business_idx on public.li_evidence(business_id, claim);
create unique index if not exists li_evidence_unique on public.li_evidence(business_id, fingerprint);

create table if not exists public.li_contacts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.li_businesses(id) on delete cascade,
  kind text not null check (kind in ('email', 'phone', 'whatsapp', 'person', 'social')),
  value text not null,
  normalized text not null,
  label text not null default '',
  verification_status text not null default 'unverified'
    check (verification_status in ('verified', 'unverified', 'failed', 'phone_only')),
  verification_detail jsonb not null default '{}',
  evidence_id uuid references public.li_evidence(id) on delete set null,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  unique (business_id, kind, normalized)
);
create index if not exists li_contacts_lookup_idx on public.li_contacts(kind, normalized);

create table if not exists public.li_website_audits (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.li_businesses(id) on delete cascade,
  url text not null default '',
  final_url text not null default '',
  status text not null check (status in ('completed', 'failed', 'no_website')),
  overall_score int check (overall_score between 0 and 100),
  http_status int,
  https boolean,
  platform text not null default '',
  redirect_chain jsonb not null default '[]',
  metrics jsonb not null default '{}',
  lighthouse jsonb,
  issues jsonb not null default '[]',
  recommendations text[] not null default '{}',
  redesign_direction text not null default '',
  business_impact text not null default '',
  ai_provider text not null default '',
  error text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists li_website_audits_business_idx on public.li_website_audits(business_id, created_at desc);

create table if not exists public.li_lead_scores (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.li_businesses(id) on delete cascade,
  total int not null check (total between 0 and 100),
  category text not null,
  breakdown jsonb not null,
  weights jsonb not null,
  explanation text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists li_lead_scores_business_idx on public.li_lead_scores(business_id, created_at desc);

create table if not exists public.li_lead_events (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.li_businesses(id) on delete cascade,
  kind text not null,
  message text not null default '',
  data jsonb not null default '{}',
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists li_lead_events_business_idx on public.li_lead_events(business_id, created_at desc);

-- =====================================================================
-- Outreach
-- =====================================================================
-- Mailbox accounts (IMAP for reading, SMTP for sending), e.g. studio@buildcraft.tech on Amelu.
create table if not exists public.li_mail_accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  display_name text not null default '',
  username text not null,
  imap_host text not null,
  imap_port int not null default 993 check (imap_port in (993, 143)),
  imap_security text not null default 'tls' check (imap_security in ('tls', 'starttls')),
  smtp_host text not null,
  smtp_port int not null default 465 check (smtp_port in (465, 587, 2525)),
  smtp_security text not null default 'tls' check (smtp_security in ('tls', 'starttls')),
  sent_folder text not null default '',
  drafts_folder text not null default '',
  status text not null default 'untested' check (status in ('untested', 'connected', 'error', 'disabled')),
  is_default boolean not null default false,
  inbox_uidvalidity bigint,
  inbox_last_uid bigint not null default 0,
  last_synced_at timestamptz,
  last_checked_at timestamptz,
  last_error text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists li_mail_one_default on public.li_mail_accounts(is_default) where is_default;

-- Mailbox password, encrypted. Service role only.
create table if not exists public.li_mail_secrets (
  account_id uuid primary key references public.li_mail_accounts(id) on delete cascade,
  ciphertext text not null,
  iv text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.li_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'active', 'paused', 'completed', 'cancelled')),
  mode text not null default 'draft_only' check (mode in ('draft_only', 'send')),
  approved_at timestamptz,
  approved_by uuid references auth.users(id) on delete set null,
  scheduled_at timestamptz,
  mail_account_id uuid references public.li_mail_accounts(id) on delete set null,
  daily_limit int not null default 20 check (daily_limit between 1 and 2000),
  hourly_limit int not null default 6 check (hourly_limit between 1 and 500),
  min_interval_seconds int not null default 180 check (min_interval_seconds between 30 and 86400),
  followups_enabled boolean not null default true,
  followups_auto_send boolean not null default false,
  followup_days int[] not null default '{3,5,7}',
  selection jsonb not null default '{}',
  notes text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.li_campaign_leads (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.li_campaigns(id) on delete cascade,
  business_id uuid not null references public.li_businesses(id) on delete cascade,
  to_email text not null default '',
  status text not null default 'pending' check (status in ('pending', 'drafted', 'approved', 'sent', 'replied',
    'bounced', 'unsubscribed', 'not_interested', 'failed', 'skipped', 'stopped', 'completed')),
  thread_root text not null default '',
  stopped_reason text not null default '',
  last_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, business_id)
);
create index if not exists li_campaign_leads_status_idx on public.li_campaign_leads(campaign_id, status);

create table if not exists public.li_messages (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique,
  business_id uuid not null references public.li_businesses(id) on delete cascade,
  campaign_id uuid references public.li_campaigns(id) on delete set null,
  campaign_lead_id uuid references public.li_campaign_leads(id) on delete set null,
  kind text not null default 'initial' check (kind in ('initial', 'followup_1', 'followup_2', 'followup_3', 'test')),
  to_email text not null,
  subject text not null default '',
  body text not null default '',
  status text not null default 'draft' check (status in ('draft', 'approved', 'scheduled', 'sending', 'sent',
    'failed', 'cancelled')),
  mail_account_id uuid references public.li_mail_accounts(id) on delete set null,
  draft_uid text not null default '',
  message_id_header text not null default '',
  thread_root text not null default '',
  smtp_response text not null default '',
  scheduled_for timestamptz,
  sent_at timestamptz,
  attempts int not null default 0,
  error text not null default '',
  ai_provider text not null default '',
  validation jsonb not null default '{}',
  generation_meta jsonb not null default '{}',
  edited_by_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists li_messages_business_idx on public.li_messages(business_id, created_at desc);
create index if not exists li_messages_status_idx on public.li_messages(status, scheduled_for);
create index if not exists li_messages_sent_idx on public.li_messages(mail_account_id, sent_at desc) where status = 'sent';
create index if not exists li_messages_msgid_idx on public.li_messages(message_id_header) where message_id_header <> '';
create index if not exists li_messages_campaign_idx on public.li_messages(campaign_id, status);

create table if not exists public.li_followups (
  id uuid primary key default gen_random_uuid(),
  campaign_lead_id uuid not null references public.li_campaign_leads(id) on delete cascade,
  step int not null check (step between 1 and 3),
  due_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'drafted', 'sent', 'cancelled')),
  message_id uuid references public.li_messages(id) on delete set null,
  cancelled_reason text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_lead_id, step)
);
create index if not exists li_followups_due_idx on public.li_followups(status, due_at);

-- Inbox messages read over IMAP (headers + matching), used for reply and bounce detection.
create table if not exists public.li_inbox_messages (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.li_mail_accounts(id) on delete cascade,
  folder text not null default 'INBOX',
  uidvalidity bigint not null,
  uid bigint not null,
  message_id_header text not null default '',
  in_reply_to text not null default '',
  from_address text not null default '',
  from_name text not null default '',
  subject text not null default '',
  received_at timestamptz,
  kind text not null default 'other' check (kind in ('reply', 'bounce', 'auto_reply', 'other')),
  business_id uuid references public.li_businesses(id) on delete set null,
  message_ref uuid references public.li_messages(id) on delete set null,
  seen boolean not null default false,
  created_at timestamptz not null default now(),
  unique (account_id, folder, uidvalidity, uid)
);
create index if not exists li_inbox_received_idx on public.li_inbox_messages(account_id, received_at desc);
create index if not exists li_inbox_business_idx on public.li_inbox_messages(business_id);

create table if not exists public.li_whatsapp_proposals (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.li_businesses(id) on delete cascade,
  number text not null,
  evidence_id uuid references public.li_evidence(id) on delete set null,
  message text not null default '',
  status text not null default 'ready' check (status in ('ready', 'link_opened', 'contacted_manually', 'replied', 'archived')),
  link_opened_at timestamptz,
  contacted_at timestamptz,
  ai_provider text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =====================================================================
-- Automation and background jobs
-- =====================================================================
create table if not exists public.li_workflows (
  id text primary key check (id in ('discovery', 'outreach_prep', 'approved_outreach')),
  name text not null,
  description text not null default '',
  enabled boolean not null default false,
  paused boolean not null default false,
  interval_minutes int not null default 1440 check (interval_minutes between 5 and 43200),
  config jsonb not null default '{}',
  last_run_at timestamptz,
  next_run_at timestamptz,
  last_status text not null default '',
  last_error text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.li_jobs (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  payload jsonb not null default '{}',
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  priority int not null default 100,
  attempts int not null default 0,
  max_attempts int not null default 3,
  run_after timestamptz not null default now(),
  locked_until timestamptz,
  locked_by text not null default '',
  idempotency_key text unique,
  search_id uuid references public.li_searches(id) on delete cascade,
  campaign_id uuid references public.li_campaigns(id) on delete cascade,
  workflow_id text references public.li_workflows(id) on delete set null,
  business_id uuid references public.li_businesses(id) on delete cascade,
  result jsonb not null default '{}',
  last_error text not null default '',
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index if not exists li_jobs_ready_idx on public.li_jobs(status, run_after, priority) where status in ('queued', 'running');
create index if not exists li_jobs_created_idx on public.li_jobs(created_at desc);
create index if not exists li_jobs_search_idx on public.li_jobs(search_id);

create table if not exists public.li_job_logs (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.li_jobs(id) on delete cascade,
  level text not null default 'info' check (level in ('info', 'warn', 'error')),
  message text not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists li_job_logs_job_idx on public.li_job_logs(job_id, created_at);

-- Claims ready jobs with a lease. Expired leases (crashed workers) are reclaimed.
-- Callable by the service role only.
create or replace function public.li_claim_jobs(_worker text, _limit int default 3, _lease_seconds int default 120)
returns setof public.li_jobs language plpgsql security definer set search_path = public as $$
begin
  return query
  with ready as (
    select j.id from public.li_jobs j
    where (j.status = 'queued' and j.run_after <= now())
       or (j.status = 'running' and j.locked_until < now())
    order by j.priority, j.run_after
    limit greatest(1, least(_limit, 20))
    for update skip locked
  )
  update public.li_jobs j
     set status = 'running',
         attempts = j.attempts + 1,
         locked_by = _worker,
         locked_until = now() + make_interval(secs => _lease_seconds),
         started_at = coalesce(j.started_at, now())
    from ready where j.id = ready.id
  returning j.*;
end $$;
revoke all on function public.li_claim_jobs(text, int, int) from public, anon, authenticated;
grant execute on function public.li_claim_jobs(text, int, int) to service_role;

-- Messages sent through a Gmail connection since a point in time (for rate limits).
create or replace function public.li_sent_since(_account uuid, _since timestamptz)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.li_messages
  where status = 'sent' and mail_account_id = _account and sent_at >= _since
$$;
revoke all on function public.li_sent_since(uuid, timestamptz) from public, anon;
grant execute on function public.li_sent_since(uuid, timestamptz) to authenticated, service_role;

-- =====================================================================
-- Row level security, grants, triggers
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['li_providers', 'li_api_keys', 'li_api_key_secrets', 'li_provider_usage', 'li_task_routing',
    'li_settings', 'li_country_rules', 'li_exclusions', 'li_suppression', 'li_searches', 'li_businesses', 'li_evidence',
    'li_contacts', 'li_website_audits', 'li_lead_scores', 'li_lead_events', 'li_mail_accounts', 'li_mail_secrets', 'li_inbox_messages',
    'li_campaigns', 'li_campaign_leads', 'li_messages', 'li_followups', 'li_whatsapp_proposals', 'li_workflows',
    'li_jobs', 'li_job_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;

  -- Admin-readable/writable tables (secrets excluded).
  foreach t in array array['li_providers', 'li_api_keys', 'li_task_routing', 'li_settings', 'li_country_rules',
    'li_exclusions', 'li_suppression', 'li_searches', 'li_businesses', 'li_evidence', 'li_contacts',
    'li_website_audits', 'li_lead_scores', 'li_campaigns', 'li_campaign_leads', 'li_messages', 'li_followups',
    'li_whatsapp_proposals', 'li_workflows'] loop
    execute format('create policy "Admins manage %s" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;

  -- Read-only for admins (written by server code).
  foreach t in array array['li_provider_usage', 'li_lead_events', 'li_mail_accounts', 'li_inbox_messages', 'li_jobs', 'li_job_logs'] loop
    execute format('create policy "Admins read %s" on public.%I for select to authenticated using (public.is_admin())', t, t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;

  -- Secrets: nobody but the service role.
  execute 'revoke all on public.li_api_key_secrets from authenticated';
  execute 'revoke all on public.li_mail_secrets from authenticated';

  foreach t in array array['li_providers', 'li_api_keys', 'li_task_routing', 'li_settings', 'li_country_rules',
    'li_searches', 'li_businesses', 'li_mail_accounts', 'li_campaigns', 'li_campaign_leads', 'li_messages',
    'li_followups', 'li_whatsapp_proposals', 'li_workflows', 'li_api_key_secrets', 'li_mail_secrets'] loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;

  -- Audit trail for configuration and outreach records (never the secret tables).
  foreach t in array array['li_providers', 'li_api_keys', 'li_task_routing', 'li_settings', 'li_country_rules',
    'li_exclusions', 'li_suppression', 'li_mail_accounts', 'li_campaigns', 'li_workflows'] loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.write_audit_log()', t, t);
  end loop;
end $$;

-- Admins may add manual notes to a lead's activity timeline.
create policy "Admins add li_lead_events" on public.li_lead_events for insert to authenticated
  with check (public.is_admin());
grant insert on public.li_lead_events to authenticated;

-- Admins may stop/cancel jobs (status only) but never forge results.
create policy "Admins cancel li_jobs" on public.li_jobs for update to authenticated
  using (public.is_admin()) with check (public.is_admin() and status in ('cancelled', 'queued'));
grant update (status, run_after) on public.li_jobs to authenticated;

-- =====================================================================
-- Seed data
-- =====================================================================
insert into public.li_providers (id, name, capabilities, supported, support_note, priority, settings) values
  ('openstreetmap', 'OpenStreetMap (Overpass API)', '{discovery,contact_research}', true,
   'Free public API. No key needed. Respect the Overpass usage policy (low request rates).', 30,
   '{"endpoint": "https://overpass-api.de/api/interpreter"}'),
  ('google_places', 'Google Places API (New)', '{discovery,contact_research}', true,
   'Official Google API. Returns business status, website and phone (never email).', 20, '{}'),
  ('brightdata', 'Bright Data SERP API', '{discovery,contact_research}', true,
   'Uses the SERP API /request endpoint with Google Maps parsed JSON. Set the zone name in key settings.', 10,
   '{"zone": "serp_api1"}'),
  ('openai_compatible', 'OpenAI-compatible API', '{website_analysis,qualification,personalization}', true,
   'Any OpenAI-compatible Chat Completions endpoint (OpenAI, OpenRouter, Groq, Together, local). Set base URL and model per key.', 30,
   '{"base_url": "https://api.openai.com/v1", "model": "gpt-4o-mini"}'),
  ('anthropic', 'Anthropic API', '{website_analysis,qualification,personalization}', true,
   'Messages API. Set the model per key.', 20, '{"model": "claude-sonnet-4-5"}'),
  ('gemini', 'Google Gemini API', '{website_analysis,qualification,personalization}', true,
   'generateContent API. Set the model per key.', 40, '{"model": "gemini-2.0-flash"}'),
  ('pagespeed', 'Google PageSpeed Insights', '{performance}', true,
   'Official Lighthouse lab data and Chrome UX field data. Works without a key at low volume; a key raises quotas.', 10, '{"strategy": "mobile"}'),
  ('muse_ai', 'Muse AI', '{}', false,
   'muse.ai is a video hosting platform; it has no public lead-research, enrichment or text-generation API. Use the OpenAI-compatible adapter for any custom model endpoint.', 999, '{}')
on conflict (id) do nothing;

insert into public.li_task_routing (task, provider_order) values
  ('discovery', '{brightdata,google_places,openstreetmap}'),
  ('contact_research', '{openstreetmap,google_places,brightdata}'),
  ('website_analysis', '{anthropic,openai_compatible,gemini}'),
  ('email_verification', '{}'),
  ('qualification', '{anthropic,openai_compatible,gemini}'),
  ('personalization', '{anthropic,openai_compatible,gemini}'),
  ('performance', '{pagespeed}')
on conflict (task) do nothing;

insert into public.li_settings (key, value) values
  ('scoring_weights', '{"website_problems": 30, "business_suitability": 20, "activity_verification": 15, "contact_quality": 15, "redesign_opportunity": 10, "evidence_quality": 10}'),
  ('qualification', '{"min_score": 60, "require_verified_email": true, "require_independent": true}'),
  ('pricing', '{"europe": {"currency": "EUR", "min": 800, "max": 1200}, "other": {"currency": "USD", "min": 1000, "max": 1500}}'),
  ('identity', '{"founder": "Jafry", "agency": "BuildCraft", "site_url": "https://buildcraft.tech", "upwork_url": "https://www.upwork.com/freelancers/~01d69a42b78b6bb20f", "founder_intro": "I''m Jafry, founder of BuildCraft. We''re a growing, founder-led web development startup, backed by my 7+ years of experience working with international clients through freelancing platforms and on-site roles.", "postal_address": ""}'),
  ('sending', '{"automatic_sending_enabled": false, "daily_limit": 20, "hourly_limit": 6, "min_interval_seconds": 180, "max_attempts": 3}'),
  ('followups', '{"enabled": true, "days": [3, 5, 7], "auto_send": false}'),
  ('discovery_defaults', '{"countries": ["PT", "ES", "IE", "NL", "BE"], "industries": ["restaurant", "cafe", "dentist", "hair_salon"], "target_count": 20, "public_email_required": true, "independent_only": true}')
on conflict (key) do nothing;

insert into public.li_country_rules (country_code, country_name, email_basis, notes) values
  ('AT', 'Austria', 'consent_required', 'TKG 2021 §174: prior consent generally required for marketing email, including to businesses. Verify with counsel.'),
  ('BE', 'Belgium', 'needs_review', ''), ('BG', 'Bulgaria', 'needs_review', ''), ('HR', 'Croatia', 'needs_review', ''),
  ('CY', 'Cyprus', 'needs_review', ''), ('CZ', 'Czechia', 'needs_review', ''), ('DK', 'Denmark', 'needs_review', ''),
  ('EE', 'Estonia', 'needs_review', ''), ('FI', 'Finland', 'needs_review', ''), ('FR', 'France', 'needs_review', ''),
  ('DE', 'Germany', 'consent_required', 'UWG §7: unsolicited advertising email generally requires prior express consent, also B2B. Verify with counsel.'),
  ('GR', 'Greece', 'needs_review', ''), ('HU', 'Hungary', 'needs_review', ''), ('IE', 'Ireland', 'needs_review', ''),
  ('IT', 'Italy', 'needs_review', ''), ('LV', 'Latvia', 'needs_review', ''), ('LT', 'Lithuania', 'needs_review', ''),
  ('LU', 'Luxembourg', 'needs_review', ''), ('MT', 'Malta', 'needs_review', ''), ('NL', 'Netherlands', 'needs_review', ''),
  ('PL', 'Poland', 'needs_review', ''), ('PT', 'Portugal', 'needs_review', ''), ('RO', 'Romania', 'needs_review', ''),
  ('SK', 'Slovakia', 'needs_review', ''), ('SI', 'Slovenia', 'needs_review', ''), ('ES', 'Spain', 'needs_review', ''),
  ('SE', 'Sweden', 'needs_review', ''), ('IS', 'Iceland', 'needs_review', ''), ('LI', 'Liechtenstein', 'needs_review', ''),
  ('NO', 'Norway', 'needs_review', ''), ('CH', 'Switzerland', 'needs_review', ''), ('GB', 'United Kingdom', 'needs_review', '')
on conflict (country_code) do nothing;

insert into public.li_workflows (id, name, description, interval_minutes, config) values
  ('discovery', 'New lead discovery', 'Search selected countries, remove chains and duplicates, inspect websites, verify contacts, score and save qualified leads.', 1440,
   '{"countries": ["PT", "ES"], "cities": [], "industries": ["restaurant", "cafe"], "max_leads": 20}'),
  ('outreach_prep', 'Outreach preparation', 'Generate personalised emails and WhatsApp proposals for high-scoring leads, validate content and evidence, check suppression, save drafts to the mailbox.', 1440,
   '{"min_score": 75, "max_leads": 20, "create_mail_drafts": true}'),
  ('approved_outreach', 'Approved outreach', 'Send approved campaign messages within limits, record sends, read the inbox, detect replies and bounces, stop follow-ups.', 15,
   '{}')
on conflict (id) do nothing;
