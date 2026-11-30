-- EduFlow · NWSSU CCIS Faculty Portal — tables and types (run FIRST). Safe to run again: it skips what already exists.
create extension if not exists pgcrypto;

do $$ begin create type user_role as enum ('faculty', 'secretary'); exception when duplicate_object then null; end $$;
do $$ begin create type employment_type as enum ('full_time', 'part_time'); exception when duplicate_object then null; end $$;
do $$ begin create type grade_status as enum ('draft', 'submitted'); exception when duplicate_object then null; end $$;
do $$ begin create type request_type as enum ('absence', 'schedule_change', 'room_change', 'other'); exception when duplicate_object then null; end $$;
do $$ begin create type request_status as enum ('pending', 'acknowledged', 'resolved', 'rejected'); exception when duplicate_object then null; end $$;
do $$ begin create type event_type as enum ('grade_deadline', 'holiday', 'exam', 'administrative'); exception when duplicate_object then null; end $$;

-- One row per auth user. Created ONLY by the create-faculty Edge Function or secretary/01_set_secretary_role.sql.
create table if not exists public.profiles (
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

create table if not exists public.terms (
  id             uuid primary key default gen_random_uuid(),
  academic_year  text not null,
  semester       text not null,
  is_current     boolean not null default false,
  grade_deadline date,
  unique (academic_year, semester)
);
create unique index if not exists one_current_term on public.terms (is_current) where is_current;

create table if not exists public.subjects (
  id    uuid primary key default gen_random_uuid(),
  code  text not null unique,
  title text not null
);

create table if not exists public.sections (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  program    text not null,
  year_level smallint not null
);

create table if not exists public.class_assignments (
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
create index if not exists idx_class_assignments_faculty_id_term_id on public.class_assignments (faculty_id, term_id);

create table if not exists public.students (
  id         uuid primary key default gen_random_uuid(),
  student_no text not null unique,
  full_name  text not null,
  program    text not null,
  year_level smallint not null
);

create table if not exists public.enrollments (
  section_id uuid not null references public.sections(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  primary key (section_id, student_id)
);

create table if not exists public.grades (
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
create index if not exists idx_grades_assignment_id on public.grades (assignment_id);

create table if not exists public.calendar_events (
  id          uuid primary key default gen_random_uuid(),
  term_id     uuid references public.terms(id) on delete cascade,
  faculty_id  uuid references public.profiles(id) on delete cascade, -- null = everyone
  title       text not null,
  description text,
  event_date  date not null,
  due_time    time,
  type        event_type not null default 'administrative'
);
create index if not exists idx_calendar_events_event_date on public.calendar_events (event_date);

create table if not exists public.requests (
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
create index if not exists idx_requests_faculty_id_created_at_desc on public.requests (faculty_id, created_at desc);

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  title      text not null,
  body       text,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_user_id_created_at_desc on public.notifications (user_id, created_at desc);
