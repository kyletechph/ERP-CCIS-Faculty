import { useState } from "react";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useAuth } from "../auth/AuthProvider";
import { addDays, DAY_PATTERN, downloadCsv, employmentLabel, mondayOf, timeRange, weekLabel } from "../shared/lib/format";
import { studentCount } from "../shared/lib/queries";
import { Badge, Button, Card, ErrorNote, PageHeader, Spinner, StatCard } from "../shared/components/ui";
import { WeekGrid } from "../shared/components/WeekGrid";
import GradeTable from "./GradeTable";
import { useMyLoad } from "./useFacultyData";

export default function Dashboard() {
  const { profile } = useAuth();
  const { term, assignments, subjects, pending, totalStudents, loading, error, reload } = useMyLoad();
  const [monday, setMonday] = useState(() => mondayOf(new Date()));
  const [pick, setPick] = useState<string | null>(null);
  if (!profile) return null;
  const selected = assignments.find((a) => a.id === pick) ?? pending[0] ?? assignments[0];
  const termLabel = term ? `${term.semester} · ${term.academic_year}` : "No active term";

  function exportReport() {
    downloadCsv("teaching-load.csv", [["Subject", "Title", "Section", "Days", "Time", "Room", "Students", "Final submission"],
      ...assignments.map((a) => [a.subject.code, a.subject.title, a.section.name, DAY_PATTERN(a.days), timeRange(a.start_time, a.end_time), a.room, studentCount(a), a.final_status])]);
  }

  return (
    <>
      <PageHeader crumbs={["Faculty Portal", "Dashboard"]} title="My Assigned Classes & Schedule Overview"
        subtitle={`${termLabel} · ${employmentLabel(profile.employment)} Faculty`}
        actions={<><Badge tone="slate" className="px-3 py-2 text-xs">{termLabel}</Badge><Button variant="primary" onClick={exportReport}><Download className="h-4 w-4" />Export report</Button></>} />
      <ErrorNote message={error} />
      {loading ? <Spinner /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Assigned Subjects" badge={term?.academic_year.replace("AY ", "AY ").replace("–20", "–")} value={subjects.length} note={subjects.join(" · ") || "No assignments yet"} />
            <StatCard label="Total Handle Sections" badge="Active" value={assignments.length} note={assignments.map((a) => a.section.name).join(" · ") || "—"} />
            <StatCard label="Total Students" badge="Enrolled" tone="green" value={totalStudents} note={`Across all ${assignments.length} handled sections`} />
            <StatCard label="Pending Grade Submissions" badge="Action needed" tone="amber" value={pending.length} note={pending.map((a) => `${a.section.name} · Final grades pending`).join(", ") || "All sections submitted"} />
          </div>

          <Card>
            <div className="flex items-center justify-between p-5">
              <div><h2 className="font-semibold text-ink">Weekly Teaching Schedule</h2><p className="text-xs text-slate-500">{profile.full_name} · {weekLabel(monday)} · {employmentLabel(profile.employment)}</p></div>
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <button aria-label="Previous week" onClick={() => setMonday(addDays(monday, -7))} className="rounded p-1 hover:bg-slate-100"><ChevronLeft className="h-4 w-4" /></button>
                {weekLabel(monday).replace(/, \d{4}$/, "")}
                <button aria-label="Next week" onClick={() => setMonday(addDays(monday, 7))} className="rounded p-1 hover:bg-slate-100"><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="px-5"><WeekGrid assignments={assignments} monday={monday} compact selectedId={selected?.id} onSelect={(a) => setPick(a.id)} /></div>
            {selected && (
              <div className="m-5 flex items-center gap-3 rounded-xl border border-brand-100 bg-brand-50/60 px-4 py-3 text-sm">
                <Badge tone="blue" className="bg-brand-600 text-white">{selected.subject.code}</Badge>
                <span>{selected.section.name} – {selected.subject.title} ({selected.subject.code}) · {DAY_PATTERN(selected.days)} {timeRange(selected.start_time, selected.end_time)} · {selected.room}</span>
              </div>
            )}
          </Card>

          {selected ? (
            <div>
              <div className="mb-3 flex items-center gap-3">
                <h2 className="font-semibold text-ink">Section Roster &amp; Gradebook View</h2>
                <select className="input w-auto py-1.5" value={selected.id} onChange={(e) => setPick(e.target.value)} aria-label="Choose section">
                  {assignments.map((a) => <option key={a.id} value={a.id}>{a.section.name} – {a.subject.title} ({a.subject.code})</option>)}
                </select>
              </div>
              <GradeTable assignment={selected} onChanged={reload} />
            </div>
          ) : <Card className="p-8 text-center text-slate-500">No classes are assigned to you for this term yet. Please contact the CCIS department office.</Card>}
        </div>
      )}
    </>
  );
}
