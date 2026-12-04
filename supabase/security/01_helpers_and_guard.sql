-- REQUIRES: setup/01_schema.sql. Safe to run again.
create or replace function public.is_secretary() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'secretary' and is_active);
$$;

-- Block faculty from editing privileged columns on their own profile.
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_secretary() then
    if new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
       or new.employment is distinct from old.employment
       or new.employee_id is distinct from old.employee_id
       or new.email is distinct from old.email
       or new.rank is distinct from old.rank
       or new.department is distinct from old.department then
      raise exception 'Only the department secretary can change these fields';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();
