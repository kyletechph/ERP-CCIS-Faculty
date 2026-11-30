-- ALL-IN-ONE (steps 1-4 + demo seed). Paste into Supabase SQL Editor and Run once on a fresh project.

-- ===== setup/01_schema.sql =====
-- EduFlow · NWSSU CCIS Faculty Portal — tables and types (run first).
create extension if not exists pgcrypto;

create type user_role       as enum ('faculty', 'secretary');
create type employment_type as enum ('full_time', 'part_time');
create type grade_status    as enum ('draft', 'submitted');
create type request_type    as enum ('absence', 'schedule_change', 'room_change', 'other');
create type request_status  as enum ('pending', 'acknowledged', 'resolved', 'rejected');
create type event_type      as enum ('grade_deadline', 'holiday', 'exam', 'administrative');

-- One row per auth user. Created ONLY by the create-faculty Edge Function or secretary/01_set_secretary_role.sql.
create table public.profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  employee_id          text unique,
  full_name            text not null,
  email                text not null unique,
  role                 user_role not null default 'faculty',
  employment           employment_type not null default 'full_time',
  rank                 text,
  department           text not null default 'College of Computing and Information Sciences',
  phone                text,
  avatar_url           text,
  is_active            boolean not null default true,
  must_change_password boolean not null default false,
  created_by           uuid references public.profiles(id),
  created_at           timestamptz not null default now()
);

create table public.terms (
  id             uuid primary key default gen_random_uuid(),
  academic_year  text not null,
  semester       text not null,
  is_current     boolean not null default false,
  grade_deadline date,
  unique (academic_year, semester)
);
create unique index one_current_term on public.terms (is_current) where is_current;

create table public.subjects (
  id    uuid primary key default gen_random_uuid(),
  code  text not null unique,
  title text not null
);

create table public.sections (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  program    text not null,
  year_level smallint not null
);

create table public.class_assignments (
  id           uuid primary key default gen_random_uuid(),
  term_id      uuid not null references public.terms(id) on delete cascade,
  faculty_id   uuid not null references public.profiles(id) on delete cascade,
  subject_id   uuid not null references public.subjects(id),
  section_id   uuid not null references public.sections(id),
  days         smallint[] not null,          -- 1=Mon … 5=Fri
  start_time   time not null,
  end_time     time not null,
  room         text not null,
  final_status grade_status not null default 'draft',
  unique (term_id, faculty_id, subject_id, section_id)
);
create index on public.class_assignments (faculty_id, term_id);

create table public.students (
  id         uuid primary key default gen_random_uuid(),
  student_no text not null unique,
  full_name  text not null,
  program    text not null,
  year_level smallint not null
);

create table public.enrollments (
  section_id uuid not null references public.sections(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  primary key (section_id, student_id)
);

create table public.grades (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.class_assignments(id) on delete cascade,
  student_id    uuid not null references public.students(id) on delete cascade,
  midterm       numeric(3,2),
  final         numeric(3,2),
  status        grade_status not null default 'draft',
  updated_at    timestamptz not null default now(),
  unique (assignment_id, student_id),
  constraint midterm_scale check (midterm is null or (midterm between 1 and 5 and midterm * 4 = round(midterm * 4))),
  constraint final_scale   check (final   is null or (final   between 1 and 5 and final   * 4 = round(final   * 4)))
);
create index on public.grades (assignment_id);

create table public.calendar_events (
  id          uuid primary key default gen_random_uuid(),
  term_id     uuid references public.terms(id) on delete cascade,
  faculty_id  uuid references public.profiles(id) on delete cascade, -- null = everyone
  title       text not null,
  description text,
  event_date  date not null,
  due_time    time,
  type        event_type not null default 'administrative'
);
create index on public.calendar_events (event_date);

create table public.requests (
  id                  uuid primary key default gen_random_uuid(),
  faculty_id          uuid not null references public.profiles(id) on delete cascade,
  assignment_id       uuid references public.class_assignments(id) on delete set null,
  type                request_type not null,
  subject             text not null,
  message             text not null,
  status              request_status not null default 'pending',
  acknowledged_by     uuid references public.profiles(id),
  acknowledged_at     timestamptz,
  section_notified_at timestamptz,
  created_at          timestamptz not null default now()
);
create index on public.requests (faculty_id, created_at desc);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  title      text not null,
  body       text,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

-- ===== security/01_helpers_and_guard.sql =====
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
       or new.email is distinct from old.email then
      raise exception 'Only the department secretary can change these fields';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ===== security/02_rls_policies.sql =====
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
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_secretary());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_secretary())
  with check (id = auth.uid() or public.is_secretary());

-- reference data
create policy terms_read    on public.terms    for select to authenticated using (true);
create policy subjects_read on public.subjects for select to authenticated using (true);
create policy sections_read on public.sections for select to authenticated using (true);
create policy terms_write    on public.terms    for all to authenticated using (public.is_secretary()) with check (public.is_secretary());
create policy subjects_write on public.subjects for all to authenticated using (public.is_secretary()) with check (public.is_secretary());
create policy sections_write on public.sections for all to authenticated using (public.is_secretary()) with check (public.is_secretary());

-- teaching assignments
create policy assignments_select on public.class_assignments for select to authenticated
  using (faculty_id = auth.uid() or public.is_secretary());
create policy assignments_write on public.class_assignments for all to authenticated
  using (public.is_secretary()) with check (public.is_secretary());

-- students / enrollments: faculty only see students of sections they teach
create policy students_select on public.students for select to authenticated using (
  public.is_secretary() or exists (
    select 1 from public.enrollments e
    join public.class_assignments ca on ca.section_id = e.section_id
    where e.student_id = students.id and ca.faculty_id = auth.uid())
);
create policy students_write on public.students for all to authenticated
  using (public.is_secretary()) with check (public.is_secretary());
create policy enrollments_select on public.enrollments for select to authenticated using (
  public.is_secretary() or exists (
    select 1 from public.class_assignments ca where ca.section_id = enrollments.section_id and ca.faculty_id = auth.uid())
);
create policy enrollments_write on public.enrollments for all to authenticated
  using (public.is_secretary()) with check (public.is_secretary());

-- grades: faculty edit their own DRAFT rows only; submission goes through RPCs
create policy grades_select on public.grades for select to authenticated using (
  public.is_secretary() or exists (
    select 1 from public.class_assignments ca where ca.id = grades.assignment_id and ca.faculty_id = auth.uid())
);
create policy grades_update_draft on public.grades for update to authenticated
  using (status = 'draft' and exists (
    select 1 from public.class_assignments ca where ca.id = grades.assignment_id and ca.faculty_id = auth.uid()))
  with check (status = 'draft');

-- calendar
create policy events_select on public.calendar_events for select to authenticated
  using (faculty_id is null or faculty_id = auth.uid() or public.is_secretary());
create policy events_write on public.calendar_events for all to authenticated
  using (public.is_secretary()) with check (public.is_secretary());

-- requests
create policy requests_select on public.requests for select to authenticated
  using (faculty_id = auth.uid() or public.is_secretary());
create policy requests_insert on public.requests for insert to authenticated
  with check (faculty_id = auth.uid() and status = 'pending');
create policy requests_update on public.requests for update to authenticated
  using (public.is_secretary()) with check (public.is_secretary());

-- notifications
create policy notif_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_insert on public.notifications for insert to authenticated with check (public.is_secretary());

-- ===== security/03_storage_avatars.sql =====
-- Storage bucket for profile photos (public read, users write only inside their own folder).
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "avatars are public" on storage.objects for select using (bucket_id = 'avatars');
create policy "users upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users update own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete own avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ===== public/01_resolve_login_email.sql =====
-- Lets the login form accept an Employee ID as well as an email (callable before sign-in).
create or replace function public.resolve_login_email(identifier text) returns text
language sql stable security definer set search_path = public as $$
  select email from public.profiles
  where is_active and (lower(email) = lower(identifier) or lower(employee_id) = lower(identifier))
  limit 1;
$$;
grant execute on function public.resolve_login_email(text) to anon, authenticated;

-- ===== faculty/01_grade_submission.sql =====
-- Grade submission RPCs (SECURITY DEFINER so submitted rows lock safely).

-- Submit one student's grade to the Registrar (requires both grades).
create or replace function public.submit_grade(p_grade_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g public.grades; a public.class_assignments;
begin
  select * into g from public.grades where id = p_grade_id;
  if not found then raise exception 'Grade record not found'; end if;
  select * into a from public.class_assignments where id = g.assignment_id;
  if a.faculty_id <> auth.uid() then raise exception 'Not your class'; end if;
  if g.status = 'submitted' then raise exception 'Already submitted and locked'; end if;
  if g.midterm is null or g.final is null then raise exception 'Midterm and final grades are both required'; end if;

  update public.grades set status = 'submitted', updated_at = now() where id = p_grade_id;

  if not exists (select 1 from public.grades where assignment_id = a.id and status = 'draft') then
    update public.class_assignments set final_status = 'submitted' where id = a.id;
  end if;
end $$;

-- Submit every complete draft in a section; fails if any draft is incomplete.
create or replace function public.submit_section_grades(p_assignment_id uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare a public.class_assignments; n integer;
begin
  select * into a from public.class_assignments where id = p_assignment_id;
  if not found or a.faculty_id <> auth.uid() then raise exception 'Not your class'; end if;
  if exists (select 1 from public.grades where assignment_id = a.id and status = 'draft' and (midterm is null or final is null)) then
    raise exception 'Some drafts are missing grades. Complete them before submitting the section.';
  end if;
  update public.grades set status = 'submitted', updated_at = now()
    where assignment_id = a.id and status = 'draft';
  get diagnostics n = row_count;
  update public.class_assignments set final_status = 'submitted' where id = a.id;
  return n;
end $$;

grant execute on function public.submit_grade(uuid) to authenticated;
grant execute on function public.submit_section_grades(uuid) to authenticated;

-- ===== setup/99_demo_seed.sql =====
-- OPTIONAL demo data that mirrors the design (Prof. Kyle's load).
-- 1) Have the secretary create the faculty account in the portal first.
-- 2) Run:  select public.seed_demo_for('kyle@nwssu.edu.ph');
create or replace function public.seed_demo_for(p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare
  fid uuid; tid uuid; s101 uuid; s303 uuid; s201 uuid;
  bsit2a uuid; bsit2b uuid; bscs2a uuid; lab uuid;
  a1 uuid; a2 uuid; a3 uuid; a4 uuid;
  firsts text[] := array['Sofia','Ethan','Liam','Gabriel','Isabella','Maria','Nathan','Chloe','Andrea','Miguel','Jasmine','Carlo','Bianca','Rafael','Hannah','Joaquin','Katrina','Lucas','Patricia','Daniel'];
  mids   text[] := array['M.','J.','F.','A.','R.','C.','L.','P.','B.','D.'];
  lasts  text[] := array['Dela Cruz','Villanueva','Bautista','Mendoza','Santos','Reyes','Garcia','Navarro','Ramos','Torres','Aquino','Castillo','Domingo','Flores','Gonzales','Lopez','Pascual','Salazar','Tan','Uy'];
  named  text[][] := array[
    ['2026-00142','Sofia M. Dela Cruz','1.50','1.25'],['2026-00209','Ethan J. Villanueva','1.75','2.00'],
    ['2026-00375','Liam F. Bautista','2.25',null],['2025-00817','Gabriel A. Mendoza','1.50','1.75'],
    ['2024-00356','Isabella R. Santos','1.25','1.00'],['2023-00521','Maria L. Reyes','1.75','1.50'],
    ['2025-00634','Nathan P. Garcia','3.00',null],['2024-00188','Chloe B. Navarro','2.50','2.25'],
    ['2023-00406','Andrea C. Ramos','1.25','1.50'],['2025-00293','Miguel D. Torres','2.00','2.25']];
  i int; sid uuid; sec record; scale numeric[] := array[1.00,1.25,1.50,1.75,2.00,2.25,2.50,2.75,3.00];
begin
  select id into fid from public.profiles where lower(email) = lower(p_email) and role = 'faculty';
  if fid is null then raise exception 'No faculty profile for %', p_email; end if;

  insert into public.terms (academic_year, semester, is_current, grade_deadline)
    values ('AY 2026–2027', '1st Semester', true, date '2026-11-06')
    on conflict (academic_year, semester) do update set is_current = true
    returning id into tid;

  insert into public.subjects (code, title) values
    ('CCIS 101','Web Development 1'),('IT 303','Systems Integration & Architecture 1'),('CS 201','Data Structures & Algorithms')
    on conflict (code) do nothing;
  select id into s101 from public.subjects where code = 'CCIS 101';
  select id into s303 from public.subjects where code = 'IT 303';
  select id into s201 from public.subjects where code = 'CS 201';

  insert into public.sections (name, program, year_level) values
    ('BSIT 2A','BSIT',2),('BSIT 2B','BSIT',2),('BSCS 2A','BSCS',2),('Lab Group','Computing laboratory',2)
    on conflict (name) do nothing;
  select id into bsit2a from public.sections where name = 'BSIT 2A';
  select id into bsit2b from public.sections where name = 'BSIT 2B';
  select id into bscs2a from public.sections where name = 'BSCS 2A';
  select id into lab    from public.sections where name = 'Lab Group';

  insert into public.class_assignments (term_id, faculty_id, subject_id, section_id, days, start_time, end_time, room, final_status) values
    (tid, fid, s101, bsit2a, '{1,3,5}', '10:00', '11:30', 'Lab 2', 'draft'),
    (tid, fid, s303, bsit2b, '{2,4}',   '08:00', '09:30', 'Rm 204', 'submitted'),
    (tid, fid, s201, bscs2a, '{2,4}',   '13:00', '14:30', 'Lab 3', 'submitted'),
    (tid, fid, s101, lab,    '{1,3,5}', '10:00', '11:30', 'Lab 2', 'submitted')
    on conflict (term_id, faculty_id, subject_id, section_id) do nothing;
  select id into a1 from public.class_assignments where faculty_id = fid and term_id = tid and section_id = bsit2a;
  select id into a2 from public.class_assignments where faculty_id = fid and term_id = tid and section_id = bsit2b;
  select id into a3 from public.class_assignments where faculty_id = fid and term_id = tid and section_id = bscs2a;
  select id into a4 from public.class_assignments where faculty_id = fid and term_id = tid and section_id = lab;

  for i in 1..10 loop
    insert into public.students (student_no, full_name, program, year_level)
      values (named[i][1], named[i][2], 'BSIT', 2) on conflict (student_no) do nothing;
    select id into sid from public.students where student_no = named[i][1];
    insert into public.enrollments values (bsit2a, sid) on conflict do nothing;
    insert into public.grades (assignment_id, student_id, midterm, final, status)
      values (a1, sid, named[i][3]::numeric, named[i][4]::numeric, case when named[i][4] is null then 'draft' else 'submitted' end)
      on conflict (assignment_id, student_id) do nothing;
  end loop;

  for sec in select * from (values (bsit2a,a1,'BSIT',26,'2026-1'),(bsit2b,a2,'BSIT',36,'2026-2'),(bscs2a,a3,'BSCS',36,'2026-3'),(lab,a4,'BSIT',34,'2026-4')) v(sec_id,asg_id,prog,cnt,pref) loop
    for i in 1..sec.cnt loop
      insert into public.students (student_no, full_name, program, year_level) values (
        sec.pref || lpad(i::text, 4, '0'),
        firsts[1 + (i % 20)] || ' ' || mids[1 + (i % 10)] || ' ' || lasts[1 + ((i * 7) % 20)],
        sec.prog, 2) on conflict (student_no) do nothing;
      select id into sid from public.students where student_no = sec.pref || lpad(i::text, 4, '0');
      insert into public.enrollments values (sec.sec_id, sid) on conflict do nothing;
      insert into public.grades (assignment_id, student_id, midterm, final, status)
        values (sec.asg_id, sid, scale[1 + (i % 9)], scale[1 + ((i + 3) % 9)], 'submitted')
        on conflict (assignment_id, student_id) do nothing;
    end loop;
  end loop;

  insert into public.calendar_events (term_id, faculty_id, title, description, event_date, due_time, type) values
    (tid, null, 'All Saints'' Day', 'Holiday', '2026-11-01', null, 'holiday'),
    (tid, fid,  'Grades due', 'Complete missing final grades before submitting the section to the Registrar.', '2026-11-06', '17:00', 'grade_deadline'),
    (tid, fid,  'Teaching load review', 'CCIS office review of teaching loads.', '2026-11-09', null, 'administrative'),
    (tid, fid,  'Exam plans due', 'Submit assessment plans.', '2026-11-12', '17:00', 'administrative'),
    (tid, fid,  'CCIS 101 practical', 'BSIT 2A · Lab 2', '2026-11-16', '10:00', 'exam'),
    (tid, fid,  'IT 303 assessment', 'BSIT 2B', '2026-11-17', '08:00', 'exam'),
    (tid, fid,  'CS 201 assessment', 'BSCS 2A', '2026-11-19', '13:00', 'exam'),
    (tid, fid,  'Faculty consultation', 'Open consultation hours.', '2026-11-23', null, 'administrative'),
    (tid, fid,  'Records review due', 'Review class records.', '2026-11-27', null, 'grade_deadline'),
    (tid, null, 'Bonifacio Day', 'Holiday', '2026-11-30', null, 'holiday');
end $$;
-- Only run from the SQL editor (service role); never expose to the client.
revoke execute on function public.seed_demo_for(text) from public, anon, authenticated;
