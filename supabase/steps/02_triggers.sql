-- ÉTAPE 2/4 — Triggers : modules + admin auto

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
