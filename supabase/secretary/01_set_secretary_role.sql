-- REQUIRES: setup/01_schema.sql + a user created in Authentication > Users. Safe to run again.
-- BOOTSTRAP THE FIRST SECRETARY (run once).
-- 1) Supabase Dashboard → Authentication → Users → "Add user" → create the secretary's email + password
--    (tick "Auto Confirm User").
-- 2) Put that email below and run this script in the SQL editor.
insert into public.profiles (id, employee_id, full_name, email, role, employment, rank)
select id, 'SEC-0001', 'Department Secretary', email, 'secretary', 'full_time', 'Department Secretary'
from auth.users
where email = 'ccissecretary@gmail.com'      -- <-- change this
on conflict (id) do update set role = 'secretary', is_active = true;
