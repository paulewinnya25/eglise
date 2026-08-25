-- ÉTAPE 4/4 — Présences, alertes, chat, colonnes church_id

alter table public.departments add column if not exists church_id uuid references public.churches(id) on delete cascade;
alter table public.events add column if not exists church_id uuid references public.churches(id) on delete cascade;
alter table public.assets add column if not exists church_id uuid references public.churches(id) on delete cascade;
alter table public.treasury_records add column if not exists church_id uuid references public.churches(id) on delete cascade;
alter table public.events add column if not exists invitation_message text;
alter table public.events add column if not exists visual_data jsonb;
alter table public.events add column if not exists visual_theme text default 'navy_gold';

do $$ begin create type attendance_status as enum ('PRESENT', 'ABSENT', 'EXCUSED', 'LATE');
exception when duplicate_object then null; end $$;

do $$ begin create type alert_status as enum ('OPEN', 'ACKNOWLEDGED', 'RESOLVED');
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

create table if not exists public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references public.churches(id) on delete cascade,
  title text not null,
  thread_type text not null default 'general',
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

alter table public.attendance_records enable row level security;
alter table public.absence_alerts enable row level security;
alter table public.chat_threads enable row level security;
alter table public.chat_messages enable row level security;

drop policy if exists "attendance_select" on public.attendance_records;
create policy "attendance_select" on public.attendance_records for select to authenticated using (public.is_church_member(church_id));
drop policy if exists "attendance_write" on public.attendance_records;
create policy "attendance_write" on public.attendance_records for all to authenticated using (public.is_church_staff(church_id)) with check (public.is_church_staff(church_id));

drop policy if exists "alerts_select" on public.absence_alerts;
create policy "alerts_select" on public.absence_alerts for select to authenticated using (public.is_church_staff(church_id) or member_id = auth.uid());
drop policy if exists "alerts_write" on public.absence_alerts;
create policy "alerts_write" on public.absence_alerts for all to authenticated using (public.is_church_staff(church_id)) with check (public.is_church_staff(church_id));

drop policy if exists "threads_select" on public.chat_threads;
create policy "threads_select" on public.chat_threads for select to authenticated using (public.is_church_member(church_id));
drop policy if exists "threads_write" on public.chat_threads;
create policy "threads_write" on public.chat_threads for all to authenticated using (public.is_church_member(church_id)) with check (public.is_church_member(church_id));
drop policy if exists "messages_select" on public.chat_messages;
create policy "messages_select" on public.chat_messages for select to authenticated using (public.is_church_member(church_id));
drop policy if exists "messages_write" on public.chat_messages;
create policy "messages_write" on public.chat_messages for insert to authenticated with check (public.is_church_member(church_id));

alter table public.departments drop constraint if exists departments_name_key;
create unique index if not exists departments_church_name_uidx on public.departments (church_id, name);
