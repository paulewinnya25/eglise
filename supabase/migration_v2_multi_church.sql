-- Migration v2 : multi-églises, modules, présence, alertes, chat, visuels
-- IMPORTANT : exécuter dans Supabase SQL Editor après schema.sql

-- ========== ÉGLISES ==========
create table if not exists public.churches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  description text,
  city text,
  country text default 'Congo',
  logo_url text,
  primary_color text not null default '#14324f',
  accent_color text not null default '#b8956c',
  absence_threshold_days int not null default 14,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.church_members (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role user_role not null default 'MEMBER',
  is_active boolean not null default true,
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (church_id, user_id)
);

-- Modules activables par église
create table if not exists public.church_modules (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete cascade,
  module_key text not null,
  enabled boolean not null default true,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (church_id, module_key)
);

-- ========== Ajouter church_id aux tables existantes ==========
alter table public.departments add column if not exists church_id uuid references public.churches(id) on delete cascade;
alter table public.events add column if not exists church_id uuid references public.churches(id) on delete cascade;
alter table public.assets add column if not exists church_id uuid references public.churches(id) on delete cascade;
alter table public.treasury_records add column if not exists church_id uuid references public.churches(id) on delete cascade;

-- Nom de département unique par église (plus global)
do $$ begin
  alter table public.departments drop constraint if exists departments_name_key;
exception when undefined_object then null; end $$;
create unique index if not exists departments_church_name_uidx
  on public.departments (church_id, name);

-- Invitation / visuel événement
alter table public.events add column if not exists invitation_message text;
alter table public.events add column if not exists visual_data jsonb;
alter table public.events add column if not exists visual_theme text default 'navy_gold';

-- ========== PRÉSENCE ==========
do $$ begin
  create type attendance_status as enum ('PRESENT', 'ABSENT', 'EXCUSED', 'LATE');
exception when duplicate_object then null; end $$;

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  status attendance_status not null default 'PRESENT',
  notes text,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, member_id)
);

-- Alertes d'absence
do $$ begin
  create type alert_status as enum ('OPEN', 'ACKNOWLEDGED', 'RESOLVED');
exception when duplicate_object then null; end $$;

create table if not exists public.absence_alerts (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  days_absent int not null,
  last_attendance_at timestamptz,
  message text not null,
  status alert_status not null default 'OPEN',
  notified_roles text[] not null default array['ADMIN','PASTOR','DEPARTMENT_HEAD'],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ========== CHAT ==========
create table if not exists public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete cascade,
  title text not null,
  thread_type text not null default 'general', -- general | absence | announcement
  member_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  is_auto boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  church_id uuid not null references public.churches(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  body text not null,
  is_auto boolean not null default false,
  created_at timestamptz not null default now()
);

-- ========== Helpers multi-tenant ==========
create or replace function public.is_church_member(p_church_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.church_members
    where church_id = p_church_id
      and user_id = auth.uid()
      and is_active = true
  );
$$;

create or replace function public.church_role(p_church_id uuid)
returns user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.church_members
  where church_id = p_church_id and user_id = auth.uid() and is_active = true
  limit 1;
$$;

create or replace function public.is_church_staff(p_church_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.church_members
    where church_id = p_church_id
      and user_id = auth.uid()
      and is_active = true
      and role in ('ADMIN', 'PASTOR', 'TREASURER', 'DEPARTMENT_HEAD')
  );
$$;

create or replace function public.is_church_admin(p_church_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.church_members
    where church_id = p_church_id
      and user_id = auth.uid()
      and is_active = true
      and role = 'ADMIN'
  );
$$;

-- Modules par défaut à la création d'une église
create or replace function public.seed_church_modules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.church_modules (church_id, module_key, enabled) values
    (new.id, 'members', true),
    (new.id, 'departments', true),
    (new.id, 'events', true),
    (new.id, 'treasury', true),
    (new.id, 'assets', true),
    (new.id, 'attendance', true),
    (new.id, 'chat', true),
    (new.id, 'invitations', true)
  on conflict (church_id, module_key) do nothing;
  return new;
end;
$$;

drop trigger if exists on_church_created_modules on public.churches;
create trigger on_church_created_modules
  after insert on public.churches
  for each row execute function public.seed_church_modules();

-- Créateur devient admin de l'église
create or replace function public.seed_church_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.created_by is not null then
    insert into public.church_members (church_id, user_id, role)
    values (new.id, new.created_by, 'ADMIN')
    on conflict (church_id, user_id) do update set role = 'ADMIN', is_active = true;
  end if;
  return new;
end;
$$;

drop trigger if exists on_church_created_admin on public.churches;
create trigger on_church_created_admin
  after insert on public.churches
  for each row execute function public.seed_church_admin();

-- updated_at triggers
drop trigger if exists churches_updated_at on public.churches;
create trigger churches_updated_at before update on public.churches
  for each row execute function public.set_updated_at();

drop trigger if exists church_members_updated_at on public.church_members;
create trigger church_members_updated_at before update on public.church_members
  for each row execute function public.set_updated_at();

drop trigger if exists attendance_records_updated_at on public.attendance_records;
create trigger attendance_records_updated_at before update on public.attendance_records
  for each row execute function public.set_updated_at();

drop trigger if exists absence_alerts_updated_at on public.absence_alerts;
create trigger absence_alerts_updated_at before update on public.absence_alerts
  for each row execute function public.set_updated_at();

-- ========== RLS ==========
alter table public.churches enable row level security;
alter table public.church_members enable row level security;
alter table public.church_modules enable row level security;
alter table public.attendance_records enable row level security;
alter table public.absence_alerts enable row level security;
alter table public.chat_threads enable row level security;
alter table public.chat_messages enable row level security;

-- Churches: membres voient leurs églises; authentifié peut créer
drop policy if exists "churches_select" on public.churches;
create policy "churches_select" on public.churches
  for select to authenticated
  using (
    exists (
      select 1 from public.church_members cm
      where cm.church_id = id and cm.user_id = auth.uid() and cm.is_active
    )
  );

drop policy if exists "churches_insert" on public.churches;
create policy "churches_insert" on public.churches
  for insert to authenticated
  with check (auth.uid() = created_by);

drop policy if exists "churches_update" on public.churches;
create policy "churches_update" on public.churches
  for update to authenticated
  using (public.is_church_admin(id));

-- Church members
drop policy if exists "church_members_select" on public.church_members;
create policy "church_members_select" on public.church_members
  for select to authenticated
  using (public.is_church_member(church_id));

drop policy if exists "church_members_write" on public.church_members;
create policy "church_members_write" on public.church_members
  for all to authenticated
  using (public.is_church_staff(church_id))
  with check (public.is_church_staff(church_id));

-- Modules
drop policy if exists "modules_select" on public.church_modules;
create policy "modules_select" on public.church_modules
  for select to authenticated
  using (public.is_church_member(church_id));

drop policy if exists "modules_write" on public.church_modules;
create policy "modules_write" on public.church_modules
  for all to authenticated
  using (public.is_church_admin(church_id))
  with check (public.is_church_admin(church_id));

-- Attendance
drop policy if exists "attendance_select" on public.attendance_records;
create policy "attendance_select" on public.attendance_records
  for select to authenticated
  using (public.is_church_member(church_id));

drop policy if exists "attendance_write" on public.attendance_records;
create policy "attendance_write" on public.attendance_records
  for all to authenticated
  using (public.is_church_staff(church_id))
  with check (public.is_church_staff(church_id));

-- Alerts
drop policy if exists "alerts_select" on public.absence_alerts;
create policy "alerts_select" on public.absence_alerts
  for select to authenticated
  using (
    public.church_role(church_id) in ('ADMIN','PASTOR','DEPARTMENT_HEAD','TREASURER')
    or member_id = auth.uid()
  );

drop policy if exists "alerts_write" on public.absence_alerts;
create policy "alerts_write" on public.absence_alerts
  for all to authenticated
  using (public.is_church_staff(church_id))
  with check (public.is_church_staff(church_id));

-- Chat
drop policy if exists "threads_select" on public.chat_threads;
create policy "threads_select" on public.chat_threads
  for select to authenticated
  using (public.is_church_member(church_id));

drop policy if exists "threads_write" on public.chat_threads;
create policy "threads_write" on public.chat_threads
  for all to authenticated
  using (public.is_church_member(church_id))
  with check (public.is_church_member(church_id));

drop policy if exists "messages_select" on public.chat_messages;
create policy "messages_select" on public.chat_messages
  for select to authenticated
  using (public.is_church_member(church_id));

drop policy if exists "messages_write" on public.chat_messages;
create policy "messages_write" on public.chat_messages
  for insert to authenticated
  with check (public.is_church_member(church_id));

-- Assouplir policies existantes pour filtrer via church (lecture si membre)
-- Note: si anciennes policies trop strictes, on les remplace progressivement

drop policy if exists "departments_select" on public.departments;
create policy "departments_select" on public.departments
  for select to authenticated
  using (church_id is null or public.is_church_member(church_id));

drop policy if exists "departments_write" on public.departments;
create policy "departments_write" on public.departments
  for all to authenticated
  using (church_id is null or public.is_church_staff(church_id))
  with check (church_id is null or public.is_church_staff(church_id));

drop policy if exists "events_select" on public.events;
create policy "events_select" on public.events
  for select to authenticated
  using (church_id is null or public.is_church_member(church_id));

drop policy if exists "events_write" on public.events;
create policy "events_write" on public.events
  for all to authenticated
  using (church_id is null or public.is_church_staff(church_id))
  with check (church_id is null or public.is_church_staff(church_id));

drop policy if exists "assets_select" on public.assets;
create policy "assets_select" on public.assets
  for select to authenticated
  using (church_id is null or public.is_church_member(church_id));

drop policy if exists "assets_write" on public.assets;
create policy "assets_write" on public.assets
  for all to authenticated
  using (church_id is null or public.is_church_staff(church_id))
  with check (church_id is null or public.is_church_staff(church_id));

drop policy if exists "treasury_select" on public.treasury_records;
create policy "treasury_select" on public.treasury_records
  for select to authenticated
  using (
    (church_id is null and public.current_user_role() in ('ADMIN','PASTOR','TREASURER'))
    or (church_id is not null and public.church_role(church_id) in ('ADMIN','PASTOR','TREASURER'))
  );

drop policy if exists "treasury_write" on public.treasury_records;
create policy "treasury_write" on public.treasury_records
  for all to authenticated
  using (
    (church_id is null and public.current_user_role() in ('ADMIN','TREASURER'))
    or (church_id is not null and public.church_role(church_id) in ('ADMIN','TREASURER'))
  )
  with check (
    (church_id is null and public.current_user_role() in ('ADMIN','TREASURER'))
    or (church_id is not null and public.church_role(church_id) in ('ADMIN','TREASURER'))
  );

-- Index perf
create index if not exists idx_church_members_user on public.church_members(user_id);
create index if not exists idx_church_members_church on public.church_members(church_id);
create index if not exists idx_attendance_member on public.attendance_records(member_id, church_id);
create index if not exists idx_attendance_event on public.attendance_records(event_id);
create index if not exists idx_events_church on public.events(church_id);
create index if not exists idx_alerts_church_status on public.absence_alerts(church_id, status);
