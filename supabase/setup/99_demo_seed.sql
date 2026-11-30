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
