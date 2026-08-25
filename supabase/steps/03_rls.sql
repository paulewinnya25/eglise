-- ÉTAPE 3/4 — Sécurité (RLS) minimale pour créer/voir une église

create or replace function public.is_church_member(p_church_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.church_members
    where church_id = p_church_id and user_id = auth.uid() and is_active = true
  );
$$;

create or replace function public.is_church_staff(p_church_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.church_members
    where church_id = p_church_id and user_id = auth.uid() and is_active = true
      and role in ('ADMIN', 'PASTOR', 'TREASURER', 'DEPARTMENT_HEAD')
  );
$$;

create or replace function public.is_church_admin(p_church_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.church_members
    where church_id = p_church_id and user_id = auth.uid() and is_active = true and role = 'ADMIN'
  );
$$;

create or replace function public.church_role(p_church_id uuid)
returns user_role
language sql stable security definer set search_path = public
as $$
  select role from public.church_members
  where church_id = p_church_id and user_id = auth.uid() and is_active = true
  limit 1;
$$;

alter table public.churches enable row level security;
alter table public.church_members enable row level security;
alter table public.church_modules enable row level security;

drop policy if exists "churches_select" on public.churches;
create policy "churches_select" on public.churches
  for select to authenticated
  using (created_by = auth.uid() or public.is_church_member(id));

drop policy if exists "churches_insert" on public.churches;
create policy "churches_insert" on public.churches
  for insert to authenticated
  with check (auth.uid() is not null);

drop policy if exists "churches_update" on public.churches;
create policy "churches_update" on public.churches
  for update to authenticated
  using (public.is_church_admin(id));

drop policy if exists "church_members_select" on public.church_members;
create policy "church_members_select" on public.church_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_church_member(church_id));

drop policy if exists "church_members_write" on public.church_members;
create policy "church_members_write" on public.church_members
  for all to authenticated
  using (user_id = auth.uid() or public.is_church_staff(church_id))
  with check (user_id = auth.uid() or public.is_church_staff(church_id));

drop policy if exists "modules_select" on public.church_modules;
create policy "modules_select" on public.church_modules
  for select to authenticated
  using (public.is_church_member(church_id));

drop policy if exists "modules_write" on public.church_modules;
create policy "modules_write" on public.church_modules
  for all to authenticated
  using (public.is_church_admin(church_id))
  with check (public.is_church_admin(church_id));
