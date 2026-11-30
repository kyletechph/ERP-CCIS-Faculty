import { Download, MoreHorizontal } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { downloadCsv, employmentLabel } from "../shared/lib/format";
import { Avatar, Badge, Button, Card, Empty, ErrorNote, PageHeader, Spinner, StatCard } from "../shared/components/ui";
import NoticeCard from "./NoticeCard";
import { GRADE_BADGE, useDeptData } from "./useDeptData";

export default function Overview() {
  const d = useDeptData();
  const nav = useNavigate();
  const full = d.faculty.filter((f) => f.employment === "full_time").length;
  const part = d.faculty.length - full;
  const sheets = d.assignments.length, done = d.assignments.filter((a) => a.final_status === "submitted").length;
  const active = d.notices.filter((n) => n.status === "pending" || n.status === "acknowledged");
  const pct = (n: number) => (d.faculty.length ? Math.round((n / d.faculty.length) * 100) : 0);

  return (
    <>
      <PageHeader crumbs={["Administration", "Overview"]} title="Department overview" subtitle="Faculty, grade submissions and notices — all in one place."
        actions={<><span className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">{d.term ? `${d.term.semester.replace("Semester", "Sem")} · ${d.term.academic_year}` : "No active term"}</span>
          <Button onClick={() => downloadCsv("faculty-grade-monitoring.csv", [["Faculty", "Employee ID", "Employment", "Subjects", "Students", "Grade submission"], ...d.faculty.map((f) => [f.full_name, f.employee_id, employmentLabel(f.employment), d.byFaculty(f.id).map((a) => a.subject.code).join(" · "), d.studentsOf(f.id), GRADE_BADGE[d.gradeState(f.id)].label])])}><Download className="h-4 w-4" />Export report</Button></>} />
      <ErrorNote message={d.error} />
      {d.loading ? <Spinner /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Total CCIS Faculty" value={d.faculty.length} note="Verified faculty records" />
            <StatCard label="Full-Time Count" value={full} note={`${pct(full)}% of faculty`} />
            <StatCard label="Part-Time Count" value={part} note={`${pct(part)}% of faculty`} />
            <StatCard label={`Submitted Grade Sheets (${sheets ? Math.round((done / sheets) * 100) : 0}%)`} value={`${done} / ${sheets}`} note={`${sheets - done} sheets awaiting submission`} />
            <StatCard label={`Active Absence Notifications (${active.length})`} value={active.length} note={`${active.filter((n) => n.status === "pending").length} new · ${active.filter((n) => n.status === "acknowledged").length} acknowledged`} />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
            <Card>
              <div className="flex items-start justify-between p-5"><div><h2 className="font-semibold text-ink">Faculty &amp; grade monitoring</h2><p className="text-xs text-slate-500">Institution-wide · {d.term ? `${d.term.semester} ${d.term.academic_year}` : ""}</p></div><MoreHorizontal className="h-4 w-4 text-slate-400" /></div>
              {d.faculty.length === 0 ? <Empty title="No faculty accounts yet" hint="Use Faculty directory → Add faculty account to create the first one." /> : (
                <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
                  <thead><tr className="border-y border-slate-200 bg-slate-50 text-left text-[11px] font-medium tracking-wide text-slate-500">{["FACULTY", "EMPLOYMENT", "SUBJECTS & SECTIONS", "GRADE SUBMISSION", "ACTION"].map((h) => <th key={h} className="px-5 py-3">{h}</th>)}</tr></thead>
                  <tbody>{d.faculty.slice(0, 6).map((f) => { const g = GRADE_BADGE[d.gradeState(f.id)]; const subs = [...new Set(d.byFaculty(f.id).map((a) => a.subject.code))]; return (
                    <tr key={f.id} className="border-b border-slate-100">
                      <td className="px-5 py-4"><div className="flex items-center gap-3"><Avatar name={f.full_name} url={f.avatar_url} size={40} /><div><p className="font-semibold text-ink">{f.full_name}</p><p className="text-xs text-slate-500">{f.rank ?? "Faculty"}</p></div></div></td>
                      <td className="px-5 py-4"><Badge tone={f.employment === "full_time" ? "blue" : "purple"}>{employmentLabel(f.employment)}</Badge></td>
                      <td className="px-5 py-4"><p className="font-medium text-ink">{subs.join(" · ") || "—"}</p><p className="text-xs text-slate-500">{d.byFaculty(f.id).map((a) => a.section.name).join(", ")}{d.studentsOf(f.id) ? ` · ${d.studentsOf(f.id)} students` : ""}</p></td>
                      <td className="px-5 py-4"><Badge tone={g.tone}>{g.label}</Badge></td>
                      <td className="px-5 py-4"><Button onClick={() => nav(`/secretary/grades?faculty=${f.id}`)}>View Roster</Button></td>
                    </tr>); })}</tbody></table></div>
              )}
              <div className="flex items-center justify-between px-5 py-4 text-xs text-slate-500"><span>Showing 1–{Math.min(6, d.faculty.length)} of {d.faculty.length} faculty</span><button onClick={() => nav("/secretary/directory")} className="font-medium text-brand-600 hover:underline">View all →</button></div>
            </Card>

            <div>
              <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-ink">Absence &amp; Notice Alert Center</h2><Badge tone="blue">{active.length} active</Badge></div>
              <div className="space-y-4">
                {active.length === 0 && <Card><Empty title="No active notices" /></Card>}
                {active.map((n) => <NoticeCard key={n.id} r={n} onChanged={d.reloadNotices} />)}
              </div>
              <p className="mt-3 text-[11px] text-slate-400">Acknowledging a notice records receipt only. Section messages require a separate review and send action.</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
