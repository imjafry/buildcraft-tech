-- CRM workspace: richer clients, invoice line items, tasks, studio settings, project media storage.

-- Clients
alter table public.clients
  add column if not exists phone text not null default '',
  add column if not exists country text not null default '',
  add column if not exists status text not null default 'Active'
    check (status in ('Active', 'Prospect', 'Inactive')),
  add column if not exists notes text not null default '',
  add column if not exists tags text[] not null default '{}';

-- Invoices
alter table public.invoices
  add column if not exists number text unique,
  add column if not exists issued date default current_date,
  add column if not exists currency text not null default 'USD',
  add column if not exists notes text not null default '';

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null default '',
  quantity numeric(10,2) not null default 1 check (quantity >= 0),
  rate numeric(12,2) not null default 0 check (rate >= 0),
  position int not null default 0,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.invoice_items to authenticated;
grant all on public.invoice_items to service_role;
alter table public.invoice_items enable row level security;
create policy "Admins manage invoice items" on public.invoice_items for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create index invoice_items_invoice_idx on public.invoice_items(invoice_id);

-- Tasks
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  due date,
  priority text not null default 'Medium' check (priority in ('Low', 'Medium', 'High')),
  status text not null default 'To do' check (status in ('To do', 'In progress', 'Done')),
  related text not null default 'General',
  lead_id uuid references public.leads(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.tasks to authenticated;
grant all on public.tasks to service_role;
alter table public.tasks enable row level security;
create policy "Admins manage tasks" on public.tasks for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
create trigger tasks_touch before update on public.tasks
  for each row execute function public.touch_updated_at();

-- Studio settings (single row)
create table public.studio_settings (
  id int primary key default 1 check (id = 1),
  owner text not null default '',
  company text not null default '',
  contact_email text not null default '',
  location text not null default '',
  notifications jsonb not null default '{}',
  auto_reply_subject text not null default '',
  auto_reply_body text not null default '',
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.studio_settings to authenticated;
grant all on public.studio_settings to service_role;
alter table public.studio_settings enable row level security;
create policy "Admins manage settings" on public.studio_settings for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
insert into public.studio_settings (id) values (1) on conflict do nothing;

-- Service role access for existing tables
grant all on public.leads, public.clients, public.projects, public.invoices,
  public.reviews, public.inquiries to service_role;

-- Project media storage (public read, admin write)
insert into storage.buckets (id, name, public) values ('project-media', 'project-media', true)
  on conflict (id) do nothing;
create policy "Public reads project media" on storage.objects for select
  using (bucket_id = 'project-media');
create policy "Admins upload project media" on storage.objects for insert to authenticated
  with check (bucket_id = 'project-media' and public.has_role(auth.uid(), 'admin'));
create policy "Admins update project media" on storage.objects for update to authenticated
  using (bucket_id = 'project-media' and public.has_role(auth.uid(), 'admin'));
create policy "Admins delete project media" on storage.objects for delete to authenticated
  using (bucket_id = 'project-media' and public.has_role(auth.uid(), 'admin'));
