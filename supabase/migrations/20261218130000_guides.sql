-- Patch 15: "Guide" pages (answer-first articles: cost guides, comparisons, service explainers),
-- edited in Admin → Guides and served at /guides/<slug>. Additive: one new table.

create table if not exists public.guides (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title text not null check (char_length(title) between 5 and 160),
  seo_title text not null default '' check (char_length(seo_title) <= 160),
  meta_description text not null default '' check (char_length(meta_description) <= 320),
  summary text not null default '' check (char_length(summary) <= 1200),
  body text not null default '' check (char_length(body) <= 60000),
  faqs jsonb not null default '[]' check (jsonb_typeof(faqs) = 'array'),
  sources jsonb not null default '[]' check (jsonb_typeof(sources) = 'array'),
  last_checked date,
  status text not null default 'draft' check (status in ('draft', 'published')),
  position int not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists guides_status_idx on public.guides(status, position);

-- First publish sets published_at once.
create or replace function public.guides_publish_stamp()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger guides_publish_stamp before insert or update on public.guides
  for each row execute function public.guides_publish_stamp();
create trigger guides_touch before update on public.guides
  for each row execute function public.touch_updated_at();
create trigger guides_audit after insert or update or delete on public.guides
  for each row execute function public.write_audit_log();

alter table public.guides enable row level security;
create policy "Admins manage guides" on public.guides for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "Public reads published guides" on public.guides for select to anon, authenticated
  using (status = 'published');
grant select, insert, update, delete on public.guides to authenticated;
grant select on public.guides to anon;
grant all on public.guides to service_role;
