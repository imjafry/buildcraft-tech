-- buildcraft.tech — initial schema: website inquiries + admin CRM.
-- Copy into supabase/migrations/<timestamp>_initial_schema.sql and run `supabase db push`,
-- or paste into the Supabase SQL editor.

-- ---------- Roles ----------
create type public.app_role as enum ('admin');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;

create policy "Users read own roles" on public.user_roles
  for select to authenticated using (user_id = auth.uid());
grant select on public.user_roles to authenticated;

-- ---------- Shared ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create type public.lead_stage as enum ('New', 'Contacted', 'Proposal Sent', 'Won', 'Lost');
create type public.project_status as enum ('Planning', 'Active', 'Completed');
create type public.invoice_status as enum ('Draft', 'Sent', 'Paid', 'Overdue');

-- ---------- CRM ----------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  company text not null default '',
  source text not null default 'Website',
  stage public.lead_stage not null default 'New',
  value numeric(12,2) not null default 0,
  probability int not null default 0 check (probability between 0 and 100),
  follow_up date,
  notes text not null default '',
  tags text[] not null default '{}',
  activities text[] not null default '{}',
  tasks jsonb not null default '[]',
  attachments text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete set null,
  name text not null,
  company text not null default '',
  email text not null,
  source text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  title text not null,
  status public.project_status not null default 'Planning',
  details jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  amount numeric(12,2) not null default 0 check (amount >= 0),
  status public.invoice_status not null default 'Draft',
  due date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null default '',
  company text not null default '',
  quote text not null,
  rating int not null default 5 check (rating between 1 and 5),
  source text not null default '',
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['leads','clients','projects','invoices','reviews'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
    execute format('create policy "Admins manage %s" on public.%I for all to authenticated using (public.has_role(auth.uid(), ''admin'')) with check (public.has_role(auth.uid(), ''admin''))', t, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

create policy "Public reads published reviews" on public.reviews
  for select to anon, authenticated using (published = true);
grant select on public.reviews to anon;

-- ---------- Website inquiries (public insert-only) ----------
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) <= 255),
  company text check (char_length(company) <= 120),
  service text not null check (char_length(service) <= 100),
  budget text not null check (char_length(budget) <= 50),
  timeline text not null check (char_length(timeline) <= 50),
  message text not null check (char_length(message) between 10 and 5000),
  lead_id uuid references public.leads(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.inquiries enable row level security;
create policy "Anyone can submit an inquiry" on public.inquiries
  for insert to anon, authenticated with check (lead_id is null);
create policy "Admins manage inquiries" on public.inquiries
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
grant insert on public.inquiries to anon;
grant select, insert, update, delete on public.inquiries to authenticated;

-- Every website inquiry becomes a "New" lead automatically.
create or replace function public.inquiry_to_lead()
returns trigger language plpgsql security definer set search_path = public as $$
declare new_lead uuid;
begin
  insert into public.leads (name, email, company, source, notes, tags, activities)
  values (new.name, new.email, coalesce(new.company, ''), 'Website',
          new.service || ' · ' || new.budget || ' · ' || new.timeline || E'\n' || new.message,
          array[new.service], array['Inquiry received from Website'])
  returning id into new_lead;
  new.lead_id := new_lead;
  return new;
end $$;
create trigger inquiries_to_lead before insert on public.inquiries
  for each row execute function public.inquiry_to_lead();

create index leads_stage_idx on public.leads(stage);
create index projects_client_idx on public.projects(client_id);
create index invoices_project_idx on public.invoices(project_id);
create index inquiries_created_idx on public.inquiries(created_at desc);

-- After your first sign-up, make yourself admin:
-- insert into public.user_roles (user_id, role) values ('<your-auth-user-id>', 'admin');
