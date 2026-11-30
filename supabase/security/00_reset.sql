-- RESET: removes everything this portal created so the install can be re-run cleanly. DELETES ALL PORTAL DATA.
drop table if exists public.notifications, public.requests, public.calendar_events, public.grades,
  public.enrollments, public.students, public.class_assignments, public.sections, public.subjects,
  public.terms, public.profiles cascade;
drop type if exists user_role, employment_type, grade_status, request_type, request_status, event_type cascade;
drop function if exists public.is_secretary() cascade;
drop function if exists public.guard_profile_update() cascade;
drop function if exists public.resolve_login_email(text) cascade;
drop function if exists public.submit_grade(uuid) cascade;
drop function if exists public.submit_section_grades(uuid) cascade;
drop function if exists public.seed_demo_for(text) cascade;
drop policy if exists "avatars are public" on storage.objects;
drop policy if exists "users upload own avatar" on storage.objects;
drop policy if exists "users update own avatar" on storage.objects;
drop policy if exists "users delete own avatar" on storage.objects;
