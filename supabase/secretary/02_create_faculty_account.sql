-- REQUIRES: setup/01_schema.sql and security/01_helpers_and_guard.sql. Safe to run again.
-- Lets the SECRETARY create a faculty login straight from the portal (no Edge Function needed).
create or replace function public.create_faculty_account(
  p_email text, p_password text, p_full_name text, p_employee_id text,
  p_employment employment_type default 'full_time', p_rank text default null, p_require_change boolean default true
) returns uuid
language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  uid uuid := gen_random_uuid();
  em  text := lower(trim(p_email));
  eid text := trim(p_employee_id);
begin
  if not public.is_secretary() then raise exception 'Only the department secretary can create faculty accounts'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'A valid email is required'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'Password must be at least 8 characters'; end if;
  if coalesce(trim(p_full_name), '') = '' then raise exception 'Full name is required'; end if;
  if coalesce(eid, '') = '' then raise exception 'Employee ID is required'; end if;
  if exists (select 1 from auth.users where lower(email) = em) or exists (select 1 from public.profiles where lower(email) = em) then
    raise exception 'An account with this email already exists';
  end if;
  if exists (select 1 from public.profiles where lower(employee_id) = lower(eid)) then
    raise exception 'This Employee ID already exists';
  end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', trim(p_full_name)), now(), now(),
    '', '', '', '');

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text,
    jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), 'email', now(), now(), now());

  insert into public.profiles (id, employee_id, full_name, email, role, employment, rank, must_change_password, created_by)
  values (uid, eid, trim(p_full_name), em, 'faculty', p_employment, nullif(trim(coalesce(p_rank, '')), ''), p_require_change, auth.uid());

  return uid;
end $$;

revoke all on function public.create_faculty_account(text, text, text, text, employment_type, text, boolean) from public, anon;
grant execute on function public.create_faculty_account(text, text, text, text, employment_type, text, boolean) to authenticated;
