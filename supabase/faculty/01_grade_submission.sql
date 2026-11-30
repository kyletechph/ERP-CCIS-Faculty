-- REQUIRES: setup/01_schema.sql. Safe to run again.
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
