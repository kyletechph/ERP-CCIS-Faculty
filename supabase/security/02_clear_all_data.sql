-- REQUIRES: setup/01_schema.sql. Empties the portal: removes ALL demo/test data AND all faculty accounts.
-- Keeps: the table structure, the secretary account(s), and the Edge Function.
delete from public.notifications;
delete from public.requests;
delete from public.calendar_events;
delete from public.grades;
delete from public.enrollments;
delete from public.students;
delete from public.class_assignments;
delete from public.sections;
delete from public.subjects;
delete from public.terms;
-- Faculty logins: deleting the auth user also removes the profile row (cascade).
delete from auth.users where id in (select id from public.profiles where role = 'faculty');
drop function if exists public.seed_demo_for(text);
