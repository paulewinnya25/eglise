-- FIX RLS création d'église — coller dans SQL Editor → Run

-- Fonctions (si absentes)
create or replace function public.is_church_member(p_church_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.church_members
    where church_id = p_church_id and user_id = auth.uid() and is_active = true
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

-- Trigger : créateur = ADMIN
create or replace function public.seed_church_admin()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.created_by is not null then
    insert into public.church_members (church_id, user_id, role)
    values (new.id, new.created_by, 'ADMIN')
    on conflict (church_id, user_id) do update set role = 'ADMIN', is_active = true;
  elsif auth.uid() is not null then
    insert into public.church_members (church_id, user_id, role)
    values (new.id, auth.uid(), 'ADMIN')
    on conflict (church_id, user_id) do update set role = 'ADMIN', is_active = true;
  end if;
  return new;
end;
$$;

drop trigger if exists on_church_created_admin on public.churches;
create trigger on_church_created_admin
  after insert on public.churches
  for each row execute function public.seed_church_admin();

create or replace function public.seed_church_modules()
returns trigger
language plpgsql security definer set search_path = public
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

-- Activer RLS + policies permissives pour utilisateurs connectés
alter table public.churches enable row level security;
alter table public.church_members enable row level security;
alter table public.church_modules enable row level security;

drop policy if exists "churches_select" on public.churches;
drop policy if exists "churches_insert" on public.churches;
drop policy if exists "churches_update" on public.churches;
drop policy if exists "churches_delete" on public.churches;

create policy "churches_select" on public.churches
  for select to authenticated
  using (
    created_by = auth.uid()
    or public.is_church_member(id)
  );

-- Tout utilisateur connecté peut créer une église
create policy "churches_insert" on public.churches
  for insert to authenticated
  with check (auth.uid() is not null);

create policy "churches_update" on public.churches
  for update to authenticated
  using (created_by = auth.uid() or public.is_church_admin(id));

drop policy if exists "church_members_select" on public.church_members;
drop policy if exists "church_members_write" on public.church_members;
drop policy if exists "church_members_insert" on public.church_members;

create policy "church_members_select" on public.church_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_church_member(church_id));

create policy "church_members_insert" on public.church_members
  for insert to authenticated
  with check (user_id = auth.uid() or public.is_church_staff(church_id));

create policy "church_members_update" on public.church_members
  for update to authenticated
  using (public.is_church_staff(church_id));

drop policy if exists "modules_select" on public.church_modules;
drop policy if exists "modules_write" on public.church_modules;

create policy "modules_select" on public.church_modules
  for select to authenticated
  using (public.is_church_member(church_id));

create policy "modules_write" on public.church_modules
  for all to authenticated
  using (public.is_church_admin(church_id))
  with check (public.is_church_admin(church_id));
