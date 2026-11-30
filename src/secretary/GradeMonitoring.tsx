import { useState } from "react";
import { Download } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { DAY_PATTERN, downloadCsv, timeRange } from "../shared/lib/format";
import { studentCount } from "../shared/lib/queries";
import { Badge, Button, Card, Empty, ErrorNote, PageHeader, Spinner } from "../shared/components/ui";
import { useDeptData } from "./useDeptData";

export default function GradeMonitoring() {
  const d = useDeptData();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("");
  const fid = params.get("faculty") ?? "";
  const nameOf = (id: string) => d.faculty.find((f) => f.id === id)?.full_name ?? "—";
  const list = d.assignments.filter((a) => (!fid || a.faculty_id === fid) && (!status || a.final_status === status));

  return (
    <>
      <PageHeader crumbs={["Administration", "Grade monitoring"]} title="Grade monitoring" subtitle="Track final grade submission per class section."
        actions={<Button onClick={() => downloadCsv("grade-monitoring.csv", [["Faculty", "Subject", "Section", "Students", "Schedule", "Status"], ...list.map((a) => [nameOf(a.faculty_id), a.subject.code, a.section.name, studentCount(a), `${DAY_PATTERN(a.days)} ${timeRange(a.start_time, a.end_time)}`, a.final_status])])}><Download className="h-4 w-4" />Export report</Button>} />
      <ErrorNote message={d.error} />
      <div className="mb-4 flex flex-wrap gap-3">
        <select className="input w-auto" value={fid} onChange={(e) => setParams(e.target.value ? { faculty: e.target.value } : {})} aria-label="Faculty filter"><option value="">All faculty</option>{d.faculty.map((f) => <option key={f.id} value={f.id}>{f.full_name}</option>)}</select>
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter"><option value="">All statuses</option><option value="draft">Pending</option><option value="submitted">Submitted</option></select>
      </div>
      <Card>
        {d.loading ? <Spinner /> : list.length === 0 ? <Empty title="No sections match" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">{["Faculty", "Subject", "Section", "Students", "Schedule & room", "Final submission"].map((h) => <th key={h} className="px-5 py-3">{h}</th>)}</tr></thead>
            <tbody>{list.map((a) => (
              <tr key={a.id} className="border-b border-slate-100">
                <td className="px-5 py-3 font-medium text-ink">{nameOf(a.faculty_id)}</td><td className="px-5 py-3">{a.subject.code} <span className="text-slate-400">· {a.subject.title}</span></td>
                <td className="px-5 py-3">{a.section.name}</td><td className="px-5 py-3">{studentCount(a)}</td>
                <td className="px-5 py-3 text-slate-500">{DAY_PATTERN(a.days)} {timeRange(a.start_time, a.end_time)} · {a.room}</td>
                <td className="px-5 py-3">{a.final_status === "submitted" ? <Badge tone="green">Submitted</Badge> : <Badge tone="amber">Pending</Badge>}</td>
              </tr>))}</tbody></table></div>
        )}
      </Card>
    </>
  );
}
