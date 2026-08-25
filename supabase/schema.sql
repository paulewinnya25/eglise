-- Ministère Abigail — schéma Supabase
-- À exécuter dans : Supabase Dashboard → SQL Editor → New query

-- Extensions
create extension if not exists "pgcrypto";

-- Enums
do $$ begin
  create type user_role as enum ('ADMIN', 'PASTOR', 'TREASURER', 'DEPARTMENT_HEAD', 'MEMBER');
exception when duplicate_object then null; end $$;

do $$ begin
  create type event_type as enum ('SERVICE', 'CONFERENCE', 'MEETING', 'CELEBRATION', 'OUTREACH', 'OTHER');
exception when duplicate_object then null; end $$;

do $$ begin
  create type event_status as enum ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'POSTPONED');
exception when duplicate_object then null; end $$;

do $$ begin
  create type asset_category as enum ('BUILDING', 'VEHICLE', 'EQUIPMENT', 'FURNITURE', 'TECHNOLOGY', 'OTHER');
exception when duplicate_object then null; end $$;

do $$ begin
  create type asset_condition as enum ('EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'NEEDS_REPAIR');
exception when duplicate_object then null; end $$;

do $$ begin
  create type treasury_record_type as enum ('INCOME', 'EXPENSE');
exception when duplicate_object then null; end $$;

do $$ begin
  create type treasury_category as enum (
    'OFFERINGS', 'TITHES', 'DONATIONS', 'PROJECTS',
    'UTILITIES', 'MAINTENANCE', 'SALARIES', 'OTHER'
  );
exception when duplicate_object then null; end $$;

-- Profiles (lié à auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  first_name text not null,
  last_name text not null,
  role user_role not null default 'MEMBER',
  phone text,
  address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Départements
create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  description text,
  color text not null default '#1B4D6E',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Membres de département
create table if not exists public.department_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete cascade,
  position text,
  start_date timestamptz not null default now(),
  end_date timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, department_id)
);

-- Événements
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  start_date timestamptz not null,
  end_date timestamptz,
  location text,
  event_type event_type not null default 'OTHER',
  department_id uuid references public.departments(id) on delete set null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  estimated_cost numeric(12,2) default 0,
  actual_cost numeric(12,2) default 0,
  max_attendees int,
  status event_status not null default 'PLANNED',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Patrimoine
create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  category asset_category not null default 'OTHER',
  value numeric(12,2),
  purchase_date date,
  location text,
  condition asset_condition not null default 'GOOD',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Trésorerie
create table if not exists public.treasury_records (
  id uuid primary key default gen_random_uuid(),
  type treasury_record_type not null,
  amount numeric(12,2) not null check (amount >= 0),
  description text not null,
  category treasury_category not null default 'OTHER',
  date timestamptz not null default now(),
  user_id uuid references public.profiles(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- updated_at helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists departments_updated_at on public.departments;
create trigger departments_updated_at before update on public.departments
  for each row execute function public.set_updated_at();

drop trigger if exists department_members_updated_at on public.department_members;
create trigger department_members_updated_at before update on public.department_members
  for each row execute function public.set_updated_at();

drop trigger if exists events_updated_at on public.events;
create trigger events_updated_at before update on public.events
  for each row execute function public.set_updated_at();

drop trigger if exists assets_updated_at on public.assets;
create trigger assets_updated_at before update on public.assets
  for each row execute function public.set_updated_at();

drop trigger if exists treasury_records_updated_at on public.treasury_records;
create trigger treasury_records_updated_at before update on public.treasury_records
  for each row execute function public.set_updated_at();

-- Créer un profil à l'inscription
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, first_name, last_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'first_name', 'Membre'),
    coalesce(new.raw_user_meta_data->>'last_name', ''),
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'MEMBER')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helpers rôles
create or replace function public.current_user_role()
returns user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('ADMIN', 'PASTOR', 'TREASURER', 'DEPARTMENT_HEAD')
      and is_active = true
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'ADMIN'
      and is_active = true
  );
$$;

-- RLS
alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.department_members enable row level security;
alter table public.events enable row level security;
alter table public.assets enable row level security;
alter table public.treasury_records enable row level security;

-- Profiles policies
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_admin" on public.profiles;
create policy "profiles_insert_admin" on public.profiles
  for insert to authenticated
  with check (public.is_admin() or auth.uid() = id);

-- Departments
drop policy if exists "departments_select" on public.departments;
create policy "departments_select" on public.departments
  for select to authenticated using (true);

drop policy if exists "departments_write" on public.departments;
create policy "departments_write" on public.departments
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- Department members
drop policy if exists "dept_members_select" on public.department_members;
create policy "dept_members_select" on public.department_members
  for select to authenticated using (true);

drop policy if exists "dept_members_write" on public.department_members;
create policy "dept_members_write" on public.department_members
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- Events
drop policy if exists "events_select" on public.events;
create policy "events_select" on public.events
  for select to authenticated using (true);

drop policy if exists "events_write" on public.events;
create policy "events_write" on public.events
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- Assets
drop policy if exists "assets_select" on public.assets;
create policy "assets_select" on public.assets
  for select to authenticated using (true);

drop policy if exists "assets_write" on public.assets;
create policy "assets_write" on public.assets
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- Treasury
drop policy if exists "treasury_select" on public.treasury_records;
create policy "treasury_select" on public.treasury_records
  for select to authenticated
  using (
    public.current_user_role() in ('ADMIN', 'PASTOR', 'TREASURER')
  );

drop policy if exists "treasury_write" on public.treasury_records;
create policy "treasury_write" on public.treasury_records
  for all to authenticated
  using (public.current_user_role() in ('ADMIN', 'TREASURER'))
  with check (public.current_user_role() in ('ADMIN', 'TREASURER'));

-- Données initiales (départements)
insert into public.departments (name, description, color) values
  ('Chorale', 'Groupe de chant et de musique', '#1B4D6E'),
  ('Jeunesse', 'Ministère auprès des jeunes', '#2A6F7F'),
  ('Enfants', 'Ministère auprès des enfants', '#3D7EA6'),
  ('Accueil', 'Service d''accueil et d''hospitalité', '#5B8C6A'),
  ('Technique', 'Support technique et audiovisuel', '#8B7355'),
  ('Évangélisation', 'Ministère d''évangélisation', '#6B4F7A')
on conflict (name) do nothing;
