-- REQUIRES: setup/01_schema.sql. Safe to run again.
-- Lets the login form accept an Employee ID as well as an email (callable before sign-in).
create or replace function public.resolve_login_email(identifier text) returns text
language sql stable security definer set search_path = public as $$
  select email from public.profiles
  where is_active and (lower(email) = lower(identifier) or lower(employee_id) = lower(identifier))
  limit 1;
$$;
grant execute on function public.resolve_login_email(text) to anon, authenticated;
