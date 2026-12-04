import { useState } from "react";
import { Download, Eye } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { must, supabase } from "../shared/lib/supabase";
import { useAsync } from "../shared/lib/hooks";
import { DAY_PATTERN, downloadCsv, fmtGrade, timeRange, yearLabel } from "../shared/lib/format";
import { studentCount } from "../shared/lib/queries";
import type { Assignment, GradeRow } from "../shared/types";
import { Badge, Button, Card, Empty, ErrorNote, Modal, PageHeader, Spinner } from "../shared/components/ui";
import { useDeptData } from "./useDeptData";

export default function GradeMonitoring() {
  const d = useDeptData();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("");
  const [inspect, setInspect] = useState<Assignment | null>(null);
  const fid = params.get("faculty") ?? "";
  const nameOf = (id: string) => d.faculty.find((f) => f.id === id)?.full_name ?? "—";
  const list = d.assignments.filter((a) => (!fid || a.faculty_id === fid) && (!status || a.final_status === status));

  return (
    <>
      <PageHeader crumbs={["Administration", "Grade monitoring"]} title="Grade monitoring" subtitle="Track final grade submission per class section and inspect rosters."
        actions={<Button onClick={() => downloadCsv("grade-monitoring.csv", [["Faculty", "Subject", "Section", "Students", "Schedule", "Status"], ...list.map((a) => [nameOf(a.faculty_id), a.subject.code, a.section.name, studentCount(a), `${DAY_PATTERN(a.days)} ${timeRange(a.start_time, a.end_time)}`, a.final_status])])}><Download className="h-4 w-4" />Export report</Button>} />
      <ErrorNote message={d.error} />
      <div className="mb-4 flex flex-wrap gap-3">
        <select className="input w-auto" value={fid} onChange={(e) => setParams(e.target.value ? { faculty: e.target.value } : {})} aria-label="Faculty filter"><option value="">All faculty</option>{d.faculty.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}</select>
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter"><option value="">All statuses</option><option value="draft">Pending</option><option value="submitted">Submitted</option></select>
      </div>
      <Card>
        {d.loading ? <Spinner /> : list.length === 0 ? <Empty title="No sections match" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
            <thead><tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">{["Faculty", "Subject", "Section", "Students", "Schedule & room", "Final submission", ""].map((h) => <th key={h} className="px-5 py-3">{h}</th>)}</tr></thead>
            <tbody>{list.map((a) => (
              <tr key={a.id} className="border-b border-slate-100">
                <td className="px-5 py-3 font-medium text-ink">{nameOf(a.faculty_id)}</td><td className="px-5 py-3">{a.subject.code} <span className="text-slate-400">· {a.subject.title}</span></td>
                <td className="px-5 py-3">{a.section.name}</td><td className="px-5 py-3">{studentCount(a)}</td>
                <td className="px-5 py-3 text-slate-500">{DAY_PATTERN(a.days)} {timeRange(a.start_time, a.end_time)} · {a.room}</td>
                <td className="px-5 py-3">{a.final_status === "submitted" ? <Badge tone="green">Submitted</Badge> : <Badge tone="amber">Pending</Badge>}</td>
                <td className="px-5 py-3 text-right"><Button size="sm" onClick={() => setInspect(a)}><Eye className="h-3.5 w-3.5" />View grades</Button></td>
              </tr>))}</tbody></table></div>
        )}
      </Card>
      {inspect && <RosterGradesModal assignment={inspect} facultyName={nameOf(inspect.faculty_id)} onClose={() => setInspect(null)} />}
    </>
  );
}

function RosterGradesModal({ assignment, facultyName, onClose }: { assignment: Assignment; facultyName: string; onClose: () => void }) {
  const { data, loading, error } = useAsync<GradeRow[]>(async () =>
    must(await supabase.from("grades").select("*, student:students(*)").eq("assignment_id", assignment.id)) as unknown as GradeRow[], [assignment.id]);
  const rows = [...(data ?? [])].sort((a, b) => a.student.student_no.localeCompare(b.student.student_no));

  return (
    <Modal title={`${assignment.subject.code} · ${assignment.section.name}`} onClose={onClose} wide>
      <p className="mb-3 text-xs text-slate-500">Faculty: <b className="text-ink">{facultyName}</b> · {rows.length} enrolled</p>
      <ErrorNote message={error} />
      {loading ? <Spinner /> : rows.length === 0 ? <Empty title="No students enrolled in this section yet." /> : (
        <div className="max-h-96 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">{["Student ID", "Name", "Year", "Midterm", "Final", "Status"].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} className="border-b border-slate-100 last:border-0">
                <td className="px-3 py-2 text-slate-400">{r.student.student_no}</td>
                <td className="px-3 py-2 font-medium text-ink">{r.student.full_name}</td>
                <td className="px-3 py-2 text-slate-500">{r.student.program} {yearLabel(r.student.year_level)}</td>
                <td className="px-3 py-2">{fmtGrade(r.midterm) || "—"}</td>
                <td className="px-3 py-2">{fmtGrade(r.final) || "—"}</td>
                <td className="px-3 py-2">{r.status === "submitted" ? <Badge tone="teal">Submitted</Badge> : <Badge tone="amber">Draft</Badge>}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
      <div className="mt-4 flex justify-end gap-2">
        {rows.length > 0 && (
          <Button size="sm" onClick={() => downloadCsv(`${assignment.subject.code}-${assignment.section.name}-grades.csv`, [["Student ID", "Full Name", "Midterm", "Final", "Status"], ...rows.map((r) => [r.student.student_no, r.student.full_name, fmtGrade(r.midterm), fmtGrade(r.final), r.status])])}>
            <Download className="h-3.5 w-3.5" />Export CSV
          </Button>
        )}
        <Button variant="primary" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  );
}
