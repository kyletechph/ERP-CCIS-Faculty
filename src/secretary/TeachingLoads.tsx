import { useRef, useState, type FormEvent } from "react";
import { Download, FileSpreadsheet, Pencil, Plus, Trash2, Users } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { must, supabase } from "../shared/lib/supabase";
import { useAsync } from "../shared/lib/hooks";
import { DAY_LABELS, DAY_PATTERN, hhmm, timeRange } from "../shared/lib/format";
import { studentCount } from "../shared/lib/queries";
import type { Assignment, Section, Student, Subject, Term } from "../shared/types";
import { Badge, Button, Card, Empty, ErrorNote, Field, Modal, PageHeader, Spinner, cx, useConfirm } from "../shared/components/ui";
import { useDeptData } from "./useDeptData";

export default function TeachingLoads() {
  const d = useDeptData();
  const [params, setParams] = useSearchParams();
  const fid = params.get("faculty") ?? "";
  const [studentsFor, setStudentsFor] = useState<Assignment | null>(null);
  const [editing, setEditing] = useState<Assignment | null>(null);
  const [err, setErr] = useState("");
  const { confirm, dialog } = useConfirm();
  const lists = useAsync<{ subjects: Subject[]; sections: Section[] }>(async () => ({
    subjects: must(await supabase.from("subjects").select("*").order("code")) as Subject[],
    sections: must(await supabase.from("sections").select("*").order("name")) as Section[],
  }), []);

  const mine = d.assignments.filter((a) => a.faculty_id === fid);
  const faculty = d.faculty.find((f) => f.id === fid);

  async function remove(a: Assignment) {
    if (!(await confirm({
      title: "Remove class assignment",
      message: `Remove ${a.subject.code} · ${a.section.name} from ${faculty?.full_name}? Its grade records will be deleted.`,
      confirmLabel: "Remove class",
      danger: true,
    }))) return;
    const { error } = await supabase.from("class_assignments").delete().eq("id", a.id);
    if (error) setErr(error.message); else d.reload();
  }

  return (
    <>
      <PageHeader crumbs={["Administration", "Teaching loads"]} title="Teaching loads" subtitle="Set the term, then assign subjects, sections, schedules and students to each faculty member." />
      <ErrorNote message={d.error || err} />
      <div className="space-y-5">
        <TermCard term={d.term} onSaved={d.reload} />

        {d.term && (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <select className="input w-auto min-w-64" value={fid} onChange={(e) => setParams(e.target.value ? { faculty: e.target.value } : {})} aria-label="Choose faculty">
                <option value="">Choose a faculty member…</option>
                {d.faculty.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}
              </select>
              {faculty && <span className="text-sm text-slate-500">{mine.length} class{mine.length === 1 ? "" : "es"} · {d.studentsOf(fid)} students</span>}
            </div>

            {!fid ? <Card><Empty title="Select a faculty member" hint="Their assigned classes will appear here." /></Card> : d.loading || lists.loading ? <Spinner /> : (
              <>
                <Card>
                  <div className="p-5"><h2 className="font-semibold text-ink">Assigned classes · {faculty?.full_name}</h2></div>
                  {mine.length === 0 ? <Empty title="No classes assigned yet" hint="Use the form below to add the first one." /> : (
                    <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
                      <thead><tr className="border-y border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">{["Subject", "Section", "Schedule & room", "Students", "Final", ""].map((h) => <th key={h} className="px-5 py-3">{h}</th>)}</tr></thead>
                      <tbody>{mine.map((a) => (
                        <tr key={a.id} className="border-b border-slate-100">
                          <td className="px-5 py-3"><b className="text-ink">{a.subject.code}</b> <span className="text-slate-400">· {a.subject.title}</span></td>
                          <td className="px-5 py-3">{a.section.name}</td>
                          <td className="px-5 py-3 text-slate-500">{DAY_PATTERN(a.days)} {timeRange(a.start_time, a.end_time)} · {a.room}</td>
                          <td className="px-5 py-3">{studentCount(a)}</td>
                          <td className="px-5 py-3">{a.final_status === "submitted" ? <Badge tone="green">Submitted</Badge> : <Badge tone="amber">Pending</Badge>}</td>
                          <td className="px-5 py-3"><div className="flex justify-end gap-2"><Button size="sm" onClick={() => setStudentsFor(a)}><Users className="h-3.5 w-3.5" />Students</Button><Button size="sm" onClick={() => setEditing(a)} aria-label="Edit schedule"><Pencil className="h-3.5 w-3.5" /></Button><Button size="sm" onClick={() => remove(a)} aria-label="Remove class"><Trash2 className="h-3.5 w-3.5" /></Button></div></td>
                        </tr>))}</tbody></table></div>
                  )}
                </Card>
                <AssignForm termId={d.term.id} facultyId={fid} allAssignments={d.assignments} subjects={lists.data?.subjects ?? []} sections={lists.data?.sections ?? []} onSaved={() => { d.reload(); lists.reload(); }} />
              </>
            )}
          </>
        )}
      </div>
      {studentsFor && <StudentsModal a={studentsFor} onClose={() => { setStudentsFor(null); d.reload(); }} />}
      {editing && <EditAssignmentModal a={editing} allAssignments={d.assignments} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); d.reload(); }} />}
      {dialog}
    </>
  );
}

function TermCard({ term, onSaved }: { term: Term | null; onSaved: () => void }) {
  const [mode, setMode] = useState<"closed" | "new" | "deadline">(term ? "closed" : "new");
  const [ay, setAy] = useState("AY 2026–2027");
  const [sem, setSem] = useState("1st Semester");
  const [dl, setDl] = useState(term?.grade_deadline ?? "");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    if (mode === "deadline" && term) {
      const { error } = await supabase.from("terms").update({ grade_deadline: dl || null }).eq("id", term.id);
      setBusy(false);
      if (error) return setErr(error.message);
      setMode("closed"); onSaved();
      return;
    }
    const { data: existing } = await supabase.from("terms").select("id").eq("academic_year", ay.trim()).eq("semester", sem).maybeSingle();
    if (existing) {
      setBusy(false);
      return setErr("That term already exists.");
    }
    if (term) {
      const { error: offErr } = await supabase.from("terms").update({ is_current: false }).eq("id", term.id);
      if (offErr) { setBusy(false); return setErr(offErr.message); }
    }
    const { error } = await supabase.from("terms").insert({ academic_year: ay.trim(), semester: sem, is_current: true, grade_deadline: dl || null });
    setBusy(false);
    if (error) return setErr(error.message);
    setMode("closed"); onSaved();
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-[10px] font-semibold tracking-wider text-slate-400">CURRENT TERM</p>
          <p className="font-semibold text-ink">{term ? `${term.semester} · ${term.academic_year}` : "No active term yet"}{term?.grade_deadline && <span className="ml-2 text-xs font-normal text-slate-500">Grades due {term.grade_deadline}</span>}</p></div>
        {term && mode === "closed" && (
          <div className="flex gap-2">
            <Button onClick={() => { setDl(term.grade_deadline ?? ""); setErr(""); setMode("deadline"); }}>Edit deadline</Button>
            <Button onClick={() => { setDl(""); setErr(""); setMode("new"); }}>Start a new term</Button>
          </div>
        )}
      </div>
      {mode === "deadline" && term && (
        <form onSubmit={save} className="mt-4 flex flex-wrap items-end gap-3">
          <Field label="Grade submission deadline"><input className="input w-auto" type="date" value={dl} onChange={(e) => setDl(e.target.value)} /></Field>
          <Button type="submit" variant="primary" loading={busy}>Save deadline</Button>
          <Button type="button" onClick={() => setMode("closed")}>Cancel</Button>
          <div className="w-full"><ErrorNote message={err} /></div>
        </form>
      )}
      {mode === "new" && (
        <form onSubmit={save} className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Academic year"><input className="input" value={ay} onChange={(e) => setAy(e.target.value)} required /></Field>
          <Field label="Semester"><select className="input" value={sem} onChange={(e) => setSem(e.target.value)}><option>1st Semester</option><option>2nd Semester</option><option>Summer</option></select></Field>
          <Field label="Grade submission deadline"><input className="input" type="date" value={dl} onChange={(e) => setDl(e.target.value)} /></Field>
          <div className="sm:col-span-3"><ErrorNote message={err} /></div>
          <div className="flex gap-2 sm:col-span-3"><Button type="submit" variant="primary" loading={busy}>{term ? "Set as current term" : "Create term"}</Button>{term && <Button type="button" onClick={() => setMode("closed")}>Cancel</Button>}</div>
        </form>
      )}
    </Card>
  );
}

function findScheduleConflict(all: Assignment[], candidate: { id?: string; facultyId: string; sectionId: string; days: number[]; start: string; end: string; room: string }) {
  const roomNorm = candidate.room.trim().toLowerCase();
  for (const a of all) {
    if (candidate.id && a.id === candidate.id) continue;
    const overlap = a.days.some((d) => candidate.days.includes(d)) && hhmm(a.start_time) < candidate.end && candidate.start < hhmm(a.end_time);
    if (!overlap) continue;
    if (a.faculty_id === candidate.facultyId) return `Faculty schedule conflict with ${a.subject.code} · ${a.section.name} (${DAY_PATTERN(a.days)} ${timeRange(a.start_time, a.end_time)}).`;
    if (a.section.id === candidate.sectionId) return `Section ${a.section.name} already has ${a.subject.code} at ${DAY_PATTERN(a.days)} ${timeRange(a.start_time, a.end_time)}.`;
    if (roomNorm && a.room.trim().toLowerCase() === roomNorm) return `Room ${a.room} is already booked for ${a.subject.code} · ${a.section.name} (${DAY_PATTERN(a.days)} ${timeRange(a.start_time, a.end_time)}).`;
  }
  return null;
}

function AssignForm({ termId, facultyId, allAssignments, subjects, sections, onSaved }: { termId: string; facultyId: string; allAssignments: Assignment[]; subjects: Subject[]; sections: Section[]; onSaved: () => void }) {
  const blank = { subjectId: "", code: "", title: "", sectionId: "", secName: "", program: "", year: "2", days: [] as number[], start: "08:00", end: "09:30", room: "" };
  const [f, setF] = useState(blank);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [ok, setOk] = useState("");
  const set = <K extends keyof typeof blank>(k: K, v: (typeof blank)[K]) => setF((s) => ({ ...s, [k]: v }));
  const mins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const dur = mins(f.end) - mins(f.start);
  const addHours = (hrs: number) => {
    const t = mins(f.start) + Math.round(hrs * 60);
    if (t >= 24 * 60) return setErr("That would run past midnight. Choose an earlier start time.");
    setErr(""); set("end", `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`);
  };
  const durLabel = dur > 0 ? `${Math.floor(dur / 60) ? Math.floor(dur / 60) + " hr" : ""}${Math.floor(dur / 60) && dur % 60 ? " " : ""}${dur % 60 ? (dur % 60) + " min" : ""}` : "";
  const toggle = (d: number) => set("days", f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort());

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(""); setOk("");
    if (!f.days.length) return setErr("Pick at least one day.");
    if (f.end <= f.start) return setErr("The end time is earlier than the start time. Check AM/PM — for example 10:00 AM to 1:00 PM, not 1:00 AM.");
    const clash = findScheduleConflict(allAssignments, { facultyId, sectionId: f.sectionId, days: f.days, start: f.start, end: f.end, room: f.room });
    if (clash) return setErr(clash);
    setBusy(true);
    try {
      let subjectId = f.subjectId, sectionId = f.sectionId;
      if (subjectId === "new") {
        subjectId = (must(await supabase.from("subjects").insert({ code: f.code.trim(), title: f.title.trim() }).select("id").single()) as { id: string }).id;
      }
      if (sectionId === "new") {
        sectionId = (must(await supabase.from("sections").insert({ name: f.secName.trim(), program: f.program.trim() || f.secName.trim().split(" ")[0], year_level: Number(f.year) }).select("id").single()) as { id: string }).id;
      }
      must(await supabase.from("class_assignments").insert({ term_id: termId, faculty_id: facultyId, subject_id: subjectId, section_id: sectionId, days: f.days, start_time: f.start, end_time: f.end, room: f.room.trim() }).select("id"));
      setF(blank); setOk("Class assigned."); onSaved();
    } catch (x) {
      const m = (x as Error).message;
      setErr(m.includes("duplicate") ? "That subject and section is already assigned to this faculty this term, or the code/name already exists." : m);
    }
    setBusy(false);
  }

  return (
    <Card className="p-5">
      <h2 className="mb-4 font-semibold text-ink">Assign a class</h2>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Subject"><select className="input" value={f.subjectId} onChange={(e) => set("subjectId", e.target.value)} required><option value="">Choose…</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.title}</option>)}<option value="new">+ New subject</option></select></Field>
        <Field label="Section"><select className="input" value={f.sectionId} onChange={(e) => set("sectionId", e.target.value)} required><option value="">Choose…</option>{sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}<option value="new">+ New section</option></select></Field>
        {f.subjectId === "new" && <><Field label="Subject code"><input className="input" value={f.code} onChange={(e) => set("code", e.target.value)} placeholder="CCIS 101" required /></Field><Field label="Subject title"><input className="input" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Web Development 1" required /></Field></>}
        {f.sectionId === "new" && <><Field label="Section name"><input className="input" value={f.secName} onChange={(e) => set("secName", e.target.value)} placeholder="BSIT 2A" required /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Program"><input className="input" value={f.program} onChange={(e) => set("program", e.target.value)} placeholder="BSIT" /></Field><Field label="Year level"><select className="input" value={f.year} onChange={(e) => set("year", e.target.value)}>{[1, 2, 3, 4].map((y) => <option key={y}>{y}</option>)}</select></Field></div></>}
        <div className="sm:col-span-2"><span className="mb-1 block text-xs font-medium text-slate-600">Days</span>
          <div className="flex flex-wrap gap-2">{[1, 2, 3, 4, 5].map((d) => <button type="button" key={d} onClick={() => toggle(d)} className={cx("rounded-lg border px-3 py-1.5 text-sm font-medium", f.days.includes(d) ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-white text-slate-600")}>{DAY_LABELS[d]}</button>)}</div></div>
        <Field label="Start time"><input className="input" type="time" value={f.start} onChange={(e) => set("start", e.target.value)} required /></Field>
        <Field label="End time (any length)" hint={durLabel ? `Class length: ${durLabel}` : "Set an end time later than the start (check AM/PM)."}><input className="input" type="time" value={f.end} onChange={(e) => set("end", e.target.value)} required /></Field>
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2"><span className="text-xs text-slate-500">Quick length:</span>
          {[1, 1.5, 2, 3, 4].map((h) => <button type="button" key={h} onClick={() => addHours(h)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50">{h} hr{h === 1 ? "" : "s"}</button>)}
          <span className="text-xs text-slate-400">or type any end time</span></div>
        <Field label="Room"><input className="input" value={f.room} onChange={(e) => set("room", e.target.value)} placeholder="Lab 2" required /></Field>
        <div className="sm:col-span-2"><ErrorNote message={err} />{ok && <p className="text-sm text-emerald-700">{ok} Use “Students” on the class to add its student list.</p>}</div>
        <div className="sm:col-span-2"><Button type="submit" variant="primary" loading={busy}><Plus className="h-4 w-4" />Assign class</Button></div>
      </form>
    </Card>
  );
}

function EditAssignmentModal({ a, allAssignments, onClose, onSaved }: { a: Assignment; allAssignments: Assignment[]; onClose: () => void; onSaved: () => void }) {
  const [days, setDays] = useState<number[]>(a.days);
  const [start, setStart] = useState(hhmm(a.start_time));
  const [end, setEnd] = useState(hhmm(a.end_time));
  const [room, setRoom] = useState(a.room);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const toggle = (d: number) => setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr("");
    if (!days.length) return setErr("Pick at least one day.");
    if (end <= start) return setErr("End time must be later than start time.");
    const clash = findScheduleConflict(allAssignments, { id: a.id, facultyId: a.faculty_id, sectionId: a.section.id, days, start, end, room });
    if (clash) return setErr(clash);
    setBusy(true);
    const { error } = await supabase.from("class_assignments").update({ days, start_time: start, end_time: end, room: room.trim() }).eq("id", a.id);
    setBusy(false);
    if (error) setErr(error.message); else onSaved();
  }

  return (
    <Modal title={`Edit schedule · ${a.subject.code} (${a.section.name})`} onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-slate-600">Days</span>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map((d) => (
              <button type="button" key={d} onClick={() => toggle(d)} className={cx("rounded-lg border px-3 py-1.5 text-sm font-medium", days.includes(d) ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-white text-slate-600")}>{DAY_LABELS[d]}</button>
            ))}
          </div>
        </div>
        <Field label="Start time"><input className="input" type="time" value={start} onChange={(e) => setStart(e.target.value)} required /></Field>
        <Field label="End time"><input className="input" type="time" value={end} onChange={(e) => setEnd(e.target.value)} required /></Field>
        <div className="sm:col-span-2"><Field label="Room"><input className="input" value={room} onChange={(e) => setRoom(e.target.value)} required /></Field></div>
        <div className="sm:col-span-2"><ErrorNote message={err} /></div>
        <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" loading={busy}>Save schedule</Button></div>
      </form>
    </Modal>
  );
}

function StudentsModal({ a, onClose }: { a: Assignment; onClose: () => void }) {
  const [text, setText] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  const { confirm, dialog } = useConfirm();
  const list = useAsync<{ student: Student }[]>(async () =>
    must(await supabase.from("enrollments").select("student:students(*)").eq("section_id", a.section.id)) as unknown as { student: Student }[], [a.section.id]);
  const rows = [...(list.data ?? [])].sort((x, y) => x.student.student_no.localeCompare(y.student.student_no));
  const fileRef = useRef<HTMLInputElement>(null);

  /** Reads .xlsx / .xls / .csv. Understands "Student ID" + "Full Name", or "Last Name" / "First Name" / "Middle Name" columns. */
  async function importFile(file: File) {
    setErr(""); setMsg("");
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const grid = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "" });
      const cell = (r: unknown[], i: number) => (i >= 0 ? String(r[i] ?? "").trim() : "");
      const hi = grid.findIndex((r) => r.some((c) => /id|name/i.test(String(c))));
      const head = hi >= 0 ? grid[hi].map((c) => String(c).trim().toLowerCase()) : [];
      const find = (re: RegExp) => head.findIndex((h) => re.test(h));
      const iId = find(/(student.*(id|no|number))|^id$|^no\.?$/) >= 0 ? find(/(student.*(id|no|number))|^id$|^no\.?$/) : 0;
      const iLast = find(/last|surname|family/), iFirst = find(/first|given/), iMid = find(/middle/);
      let iName = find(/full.?name|^name$/);
      if (iName < 0 && iLast < 0 && iFirst < 0) iName = 1;
      const lines = grid.slice(hi >= 0 ? hi + 1 : 0)
        .filter((r) => r.some((c) => String(c).trim()))
        .map((r) => {
          const name = iName >= 0 ? cell(r, iName) : [cell(r, iFirst), cell(r, iMid), cell(r, iLast)].filter(Boolean).join(" ");
          return `${cell(r, iId)}, ${name}`;
        })
        .filter((l) => !l.startsWith(",") && !l.endsWith(", "));
      if (!lines.length) return setErr("No students found. Use columns “Student ID” and “Full Name” (download the template).");
      setText(lines.join("\n")); setMsg(`${lines.length} students read from ${file.name}. Review the list below, then click Add students.`);
    } catch { setErr("Could not read that file. Use .xlsx, .xls or .csv."); }
    if (fileRef.current) fileRef.current.value = "";
  }

  async function downloadTemplate() {
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.aoa_to_sheet([["Student ID", "Full Name"], ["2026-00001", "Juan A. Dela Cruz"], ["2026-00002", "Maria L. Santos"]]);
    ws["!cols"] = [{ wch: 14 }, { wch: 32 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Class list");
    XLSX.writeFile(wb, "class-list-template.xlsx");
  }

  async function add() {
    setErr(""); setMsg("");
    const parsed = text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
      const m = l.split(/[,\t]/); return { student_no: (m.shift() ?? "").trim(), full_name: m.join(",").trim() };
    });
    if (!parsed.length || parsed.some((p) => !p.student_no || !p.full_name)) return setErr("Each line must look like: 2026-00142, Sofia M. Dela Cruz");
    setBusy(true);
    try {
      const up = must(await supabase.from("students").upsert(parsed.map((p) => ({ ...p, program: a.section.program, year_level: a.section.year_level })), { onConflict: "student_no" }).select("id")) as { id: string }[];
      must(await supabase.from("enrollments").upsert(up.map((s) => ({ section_id: a.section.id, student_id: s.id })), { onConflict: "section_id,student_id", ignoreDuplicates: true }).select());
      setText(""); setMsg(`${up.length} student(s) added.`); list.reload();
    } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  }

  async function drop(s: Student) {
    if (!(await confirm({
      title: "Remove student",
      message: `Remove ${s.full_name} from ${a.section.name}? Draft grades are removed too.`,
      confirmLabel: "Remove",
      danger: true,
    }))) return;
    const { error } = await supabase.from("enrollments").delete().eq("section_id", a.section.id).eq("student_id", s.id);
    if (error) setErr(error.message); else list.reload();
  }

  return (
    <Modal title={`Students · ${a.section.name} (${a.subject.code})`} onClose={onClose} wide>
      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
        <Button variant="primary" onClick={() => fileRef.current?.click()}><FileSpreadsheet className="h-4 w-4" />Import Excel / CSV</Button>
        <Button onClick={downloadTemplate}><Download className="h-4 w-4" />Download template</Button>
        <span className="text-xs text-slate-500">Columns: Student ID, Full Name (or Last / First / Middle Name)</span>
      </div>
      <Field label="Or type / edit students (one per line: Student ID, Full name)">
        <textarea className="input min-h-28 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} placeholder={"2026-00142, Sofia M. Dela Cruz\n2026-00209, Ethan J. Villanueva"} />
      </Field>
      <div className="mt-3 flex items-center gap-3"><Button variant="primary" loading={busy} onClick={add}>Add students</Button>{msg && <span className="text-sm text-emerald-700">{msg}</span>}</div>
      <div className="mt-2"><ErrorNote message={err} /></div>
      <p className="mb-2 mt-5 text-sm font-semibold text-ink">Enrolled ({rows.length})</p>
      {list.loading ? <Spinner /> : rows.length === 0 ? <p className="text-sm text-slate-400">No students yet.</p> : (
        <ul className="max-h-56 divide-y divide-slate-100 overflow-auto rounded-lg border border-slate-200 text-sm">
          {rows.map(({ student: s }) => <li key={s.id} className="flex items-center justify-between px-3 py-2"><span><span className="text-slate-400">{s.student_no}</span> · <span className="text-ink">{s.full_name}</span></span><button onClick={() => drop(s)} aria-label={`Remove ${s.full_name}`} className="text-slate-400 hover:text-red-600"><Trash2 className="h-4 w-4" /></button></li>)}
        </ul>
      )}
      {dialog}
    </Modal>
  );
}
