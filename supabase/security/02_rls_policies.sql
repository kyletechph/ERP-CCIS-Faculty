-- REQUIRES: security/01_helpers_and_guard.sql. Safe to run again.
-- Row Level Security for every table.
alter table public.profiles          enable row level security;
alter table public.terms             enable row level security;
alter table public.subjects          enable row level security;
alter table public.sections          enable row level security;
alter table public.class_assignments enable row level security;
alter table public.students          enable row level security;
alter table public.enrollments       enable row level security;
alter table public.grades            enable row level security;
alter table public.calendar_events   enable row level security;
alter table public.requests          enable row level security;
alter table public.notifications     enable row level security;

-- profiles (no INSERT policy: accounts are created by the Edge Function with the service role)
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_secretary());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_secretary())
  with check (id = auth.uid() or public.is_secretary());

-- reference data
create policy terms_read    on public.terms    for select to authenticated using (true);
drop policy if exists subjects_read on public.subjects;
create policy subjects_read on public.subjects for select to authenticated using (true);
drop policy if exists sections_read on public.sections;
create policy sections_read on public.sections for select to authenticated using (true);
create policy terms_write    on public.terms    for all to authenticated using (public.is_secretary()) with check (public.is_secretary());
drop policy if exists subjects_write on public.subjects;
create policy subjects_write on public.subjects for all to authenticated using (public.is_secretary()) with check (public.is_secretary());
drop policy if exists sections_write on public.sections;
create policy sections_write on public.sections for all to authenticated using (public.is_secretary()) with check (public.is_secretary());

-- teaching assignments
drop policy if exists assignments_select on public.class_assignments;
create policy assignments_select on public.class_assignments for select to authenticated
  using (faculty_id = auth.uid() or public.is_secretary());
drop policy if exists assignments_write on public.class_assignments;
create policy assignments_write on public.class_assignments for all to authenticated
  using (public.is_secretary()) with check (public.is_secretary());

-- students / enrollments: faculty only see students of sections they teach
drop policy if exists students_select on public.students;
create policy students_select on public.students for select to authenticated using (
  public.is_secretary() or exists (
    select 1 from public.enrollments e
    join public.class_assignments ca on ca.section_id = e.section_id
    where e.student_id = students.id and ca.faculty_id = auth.uid())
);
drop policy if exists students_write on public.students;
create policy students_write on public.students for all to authenticated
  using (public.is_secretary()) with check (public.is_secretary());
drop policy if exists enrollments_select on public.enrollments;
create policy enrollments_select on public.enrollments for select to authenticated using (
  public.is_secretary() or exists (
    select 1 from public.class_assignments ca where ca.section_id = enrollments.section_id and ca.faculty_id = auth.uid())
);
drop policy if exists enrollments_write on public.enrollments;
create policy enrollments_write on public.enrollments for all to authenticated
  using (public.is_secretary()) with check (public.is_secretary());

-- grades: faculty edit their own DRAFT rows only; submission goes through RPCs
drop policy if exists grades_select on public.grades;
create policy grades_select on public.grades for select to authenticated using (
  public.is_secretary() or exists (
    select 1 from public.class_assignments ca where ca.id = grades.assignment_id and ca.faculty_id = auth.uid())
);
drop policy if exists grades_update_draft on public.grades;
create policy grades_update_draft on public.grades for update to authenticated
  using (status = 'draft' and exists (
    select 1 from public.class_assignments ca where ca.id = grades.assignment_id and ca.faculty_id = auth.uid()))
  with check (status = 'draft');

-- calendar
drop policy if exists events_select on public.calendar_events;
create policy events_select on public.calendar_events for select to authenticated
  using (faculty_id is null or faculty_id = auth.uid() or public.is_secretary());
drop policy if exists events_write on public.calendar_events;
create policy events_write on public.calendar_events for all to authenticated
  using (public.is_secretary()) with check (public.is_secretary());

-- requests
drop policy if exists requests_select on public.requests;
create policy requests_select on public.requests for select to authenticated
  using (faculty_id = auth.uid() or public.is_secretary());
drop policy if exists requests_insert on public.requests;
create policy requests_insert on public.requests for insert to authenticated
  with check (faculty_id = auth.uid() and status = 'pending');
drop policy if exists requests_update on public.requests;
create policy requests_update on public.requests for update to authenticated
  using (public.is_secretary()) with check (public.is_secretary());

-- notifications
drop policy if exists notif_select on public.notifications;
create policy notif_select on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notif_update on public.notifications;
create policy notif_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists notif_insert on public.notifications;
create policy notif_insert on public.notifications for insert to authenticated with check (public.is_secretary());
