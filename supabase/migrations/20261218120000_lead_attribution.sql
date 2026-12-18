-- Patch 14: record where each website enquiry came from (referrer host + utm_* of the visit).
-- Additive: new columns default to empty; the form functions keep their old arguments and gain
-- one optional _attribution argument, so callers that don't send it keep working.

alter table public.inquiries add column if not exists attribution jsonb not null default '{}';
alter table public.challenge_submissions add column if not exists attribution jsonb not null default '{}';
alter table public.leads add column if not exists referrer text not null default '';
create index if not exists leads_referrer_idx on public.leads(referrer) where referrer <> '';

-- Keeps only the expected keys, as short strings.
create or replace function public.clean_attribution(_a jsonb)
returns jsonb language sql immutable set search_path = public as $$
  select coalesce(jsonb_object_agg(k, left(v, 200)), '{}'::jsonb)
  from (
    select key as k, trim(value) as v
    from jsonb_each_text(case when jsonb_typeof(_a) = 'object' then _a else '{}'::jsonb end)
    where key in ('referrer', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'landing_path')
      and trim(value) <> ''
  ) s
$$;

-- Readable name of where a visit came from: utm_source first, then the referring host.
create or replace function public.attribution_label(_a jsonb)
returns text language plpgsql immutable set search_path = public as $$
declare
  src text := lower(coalesce(_a ->> 'utm_source', ''));
  host text := lower(regexp_replace(coalesce(_a ->> 'referrer', ''), '^www\.', ''));
  probe text;
begin
  foreach probe in array array[src, host] loop
    continue when probe = '' or probe like '%buildcraft.tech%';
    return case
      when probe ~ '(^|\.)(chatgpt\.com|chat\.openai\.com|openai\.com)$' or probe in ('chatgpt', 'openai') then 'ChatGPT'
      when probe ~ '(^|\.)perplexity\.ai$' or probe = 'perplexity' then 'Perplexity'
      when probe ~ '(^|\.)claude\.ai$' or probe = 'claude' then 'Claude'
      when probe ~ '(^|\.)gemini\.google\.com$' or probe = 'gemini' then 'Gemini'
      when probe ~ '(^|\.)copilot\.microsoft\.com$' or probe = 'copilot' then 'Copilot'
      when probe ~ '(^|\.)clutch\.co$' or probe = 'clutch' then 'Clutch'
      when probe ~ '(^|\.)(linkedin\.com|lnkd\.in)$' or probe = 'linkedin' then 'LinkedIn'
      when probe ~ '(^|\.)upwork\.com$' or probe = 'upwork' then 'Upwork'
      when probe ~ '(^|\.)github\.com$' or probe = 'github' then 'GitHub'
      when probe ~ '(^|\.)contra\.com$' or probe = 'contra' then 'Contra'
      when probe ~ '(^|\.)google\.[a-z.]+$' or probe = 'google' then 'Google'
      when probe ~ '(^|\.)bing\.com$' or probe = 'bing' then 'Bing'
      when probe ~ '(^|\.)duckduckgo\.com$' or probe = 'duckduckgo' then 'DuckDuckGo'
      when probe ~ '(^|\.)(facebook\.com|fb\.com|instagram\.com)$' or probe in ('facebook', 'instagram') then 'Facebook/Instagram'
      when probe ~ '(^|\.)(x\.com|twitter\.com|t\.co)$' or probe in ('x', 'twitter') then 'X'
      else left(probe, 80)
    end;
  end loop;
  return '';
end $$;

-- Contact form → lead, now with the referrer.
create or replace function public.inquiry_to_lead()
returns trigger language plpgsql security definer set search_path = public as $$
declare new_lead uuid; ref text := public.attribution_label(new.attribution);
begin
  insert into public.leads (name, email, company, source, referrer, service, budget, timeline, notes, tags, activities)
  values (new.name, new.email, coalesce(new.company, ''), 'Website', ref, new.service, new.budget, new.timeline,
          new.message, array[new.service],
          array['Inquiry received from the website' || case when ref <> '' then ' (via ' || ref || ')' else '' end])
  returning id into new_lead;
  new.lead_id := new_lead;
  insert into public.notifications (kind, title, body, link)
  values ('inquiry', 'New project inquiry from ' || new.name,
          new.service || ' · ' || new.budget || ' · ' || new.timeline
            || case when ref <> '' then ' · via ' || ref else '' end,
          '/admin/leads?lead=' || new_lead);
  return new;
end $$;

drop function if exists public.submit_inquiry(text, text, text, text, text, text, text, text, text);
create or replace function public.submit_inquiry(
  _name text, _email text, _company text, _service text, _budget text, _timeline text,
  _message text, _ip_hash text default '', _user_agent text default '', _attribution jsonb default '{}'
) returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid;
begin
  if _email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address.' using errcode = '22023';
  end if;
  perform public.form_rate_check('inquiry', _ip_hash, _email);
  insert into public.inquiries (name, email, company, service, budget, timeline, message, ip_hash, user_agent, attribution)
  values (trim(_name), trim(_email), nullif(trim(coalesce(_company, '')), ''), _service, _budget, _timeline,
          trim(_message), left(coalesce(_ip_hash, ''), 128), left(coalesce(_user_agent, ''), 300),
          public.clean_attribution(_attribution))
  returning id into new_id;
  return new_id;
end $$;
grant execute on function public.submit_inquiry(text, text, text, text, text, text, text, text, text, jsonb) to anon, authenticated;

drop function if exists public.submit_challenge(text, text, text, text, text, text, text, text, text, boolean, text, text);
create or replace function public.submit_challenge(
  _full_name text, _email text, _company text, _website_url text, _industry text,
  _current_problems text, _desired_improvements text, _reference_sites text, _additional_info text,
  _consent boolean, _ip_hash text default '', _user_agent text default '', _attribution jsonb default '{}'
) returns jsonb language plpgsql security definer set search_path = public as $$
declare rec public.challenge_submissions; new_lead uuid;
  attr jsonb := public.clean_attribution(_attribution);
  ref text := public.attribution_label(public.clean_attribution(_attribution));
begin
  if _email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address.' using errcode = '22023';
  end if;
  if coalesce(_consent, false) is not true then
    raise exception 'Consent is required to submit the challenge.' using errcode = '22023';
  end if;
  perform public.form_rate_check('challenge', _ip_hash, _email);
  insert into public.leads (name, email, company, source, referrer, service, notes, tags, activities)
  values (trim(_full_name), trim(_email), trim(_company), '24-hour challenge', ref, 'Website redesign',
          trim(_website_url) || E'\n' || trim(_current_problems), array['24-hour challenge'],
          array['24-hour challenge request received' || case when ref <> '' then ' (via ' || ref || ')' else '' end])
  returning id into new_lead;
  insert into public.challenge_submissions (full_name, email, company, website_url, industry, current_problems,
    desired_improvements, reference_sites, additional_info, consent, ip_hash, user_agent, lead_id, attribution)
  values (trim(_full_name), trim(_email), trim(_company), trim(_website_url), trim(_industry), trim(_current_problems),
    trim(_desired_improvements), trim(coalesce(_reference_sites, '')), trim(coalesce(_additional_info, '')), true,
    left(coalesce(_ip_hash, ''), 128), left(coalesce(_user_agent, ''), 300), new_lead, attr)
  returning * into rec;
  insert into public.challenge_activity (submission_id, kind, message)
  values (rec.id, 'submitted', 'Submitted from the 24-hour challenge page'
    || case when ref <> '' then ' (via ' || ref || ')' else '' end);
  insert into public.notifications (kind, title, body, link)
  values ('challenge', 'New 24-hour challenge: ' || rec.company,
          rec.website_url || case when ref <> '' then ' · via ' || ref else '' end, '/admin/challenge/' || rec.id);
  return jsonb_build_object('id', rec.id, 'reference', rec.reference, 'upload_token', rec.upload_token);
end $$;
grant execute on function public.submit_challenge(text, text, text, text, text, text, text, text, text, boolean, text, text, jsonb) to anon, authenticated;
