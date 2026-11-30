-- REQUIRES: setup/01_schema.sql. Safe to run again.
-- When the secretary assigns a class or enrolls a student, the gradebook rows are created automatically.
create or replace function public.sync_grades_for_assignment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.grades (assignment_id, student_id)
  select new.id, e.student_id from public.enrollments e where e.section_id = new.section_id
  on conflict (assignment_id, student_id) do nothing;
  return new;
end $$;

create or replace function public.sync_grades_for_enrollment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.grades (assignment_id, student_id)
    select ca.id, new.student_id from public.class_assignments ca where ca.section_id = new.section_id
    on conflict (assignment_id, student_id) do nothing;
    return new;
  else
    delete from public.grades g using public.class_assignments ca
    where g.assignment_id = ca.id and ca.section_id = old.section_id and g.student_id = old.student_id and g.status = 'draft';
    return old;
  end if;
end $$;

drop trigger if exists trg_assignment_grades on public.class_assignments;
create trigger trg_assignment_grades after insert on public.class_assignments
  for each row execute function public.sync_grades_for_assignment();

drop trigger if exists trg_enrollment_grades on public.enrollments;
create trigger trg_enrollment_grades after insert or delete on public.enrollments
  for each row execute function public.sync_grades_for_enrollment();
