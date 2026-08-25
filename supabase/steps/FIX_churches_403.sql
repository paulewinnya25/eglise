-- FIX DÉFINITIF — churches RLS (SQL Editor → Run)
-- Puis : Settings → API → Reload schema (si dispo) ou attendez 10s

grant usage on schema public to authenticated;
grant all on table public.churches to authenticated;
grant all on table public.church_members to authenticated;
grant all on table public.church_modules to authenticated;

alter table public.churches enable row level security;
alter table public.church_members enable row level security;
alter table public.church_modules enable row level security;

-- Supprimer TOUTES les anciennes policies churches
do $$
declare r record;
begin
  for r in (select policyname from pg_policies where schemaname = 'public' and tablename = 'churches') loop
    execute format('drop policy if exists %I on public.churches', r.policyname);
  end loop;
  for r in (select policyname from pg_policies where schemaname = 'public' and tablename = 'church_members') loop
    execute format('drop policy if exists %I on public.church_members', r.policyname);
  end loop;
  for r in (select policyname from pg_policies where schemaname = 'public' and tablename = 'church_modules') loop
    execute format('drop policy if exists %I on public.church_modules', r.policyname);
  end loop;
end $$;

-- Policies simples : tout utilisateur connecté
create policy "churches_all_auth" on public.churches
  for all to authenticated
  using (true)
  with check (true);

create policy "church_members_all_auth" on public.church_members
  for all to authenticated
  using (true)
  with check (true);

create policy "church_modules_all_auth" on public.church_modules
  for all to authenticated
  using (true)
  with check (true);

-- Trigger admin
create or replace function public.seed_church_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.church_members (church_id, user_id, role, is_active)
  values (new.id, coalesce(new.created_by, auth.uid()), 'ADMIN', true)
  on conflict (church_id, user_id) do update
    set role = 'ADMIN', is_active = true;
  return new;
end;
$$;

drop trigger if exists on_church_created_admin on public.churches;
create trigger on_church_created_admin
  after insert on public.churches
  for each row execute function public.seed_church_admin();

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

notify pgrst, 'reload schema';
