import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Download } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { DAY_PATTERN, downloadCsv, employmentLabel, timeRange, yearLabel } from "../shared/lib/format";
import { studentCount } from "../shared/lib/queries";
import { Badge, Button, Card, Empty, ErrorNote, PageHeader, Spinner, StatCard } from "../shared/components/ui";
import { useMyLoad } from "./useFacultyData";

export default function AssignedClasses() {
  const { profile } = useAuth();
  const [params] = useSearchParams();
  const { term, assignments, subjects, pending, totalStudents, loading, error } = useMyLoad();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [status, setStatus] = useState("");
  useEffect(() => { setQ(params.get("q") ?? ""); }, [params]);
  if (!profile) return null;

  const list = assignments.filter((a) =>
    (`${a.subject.code} ${a.subject.title} ${a.section.name}`).toLowerCase().includes(q.toLowerCase()) && (!status || a.final_status === status));
  const cards = list.filter((a, i, arr) => arr.findIndex((x) => x.subject.id === a.subject.id) === i);

  return (
    <>
      <PageHeader crumbs={["Faculty Portal", "Assigned Classes"]} title="Assigned Classes" subtitle={`${term ? `${term.semester} · ${term.academic_year}` : ""} · ${employmentLabel(profile.employment)} Faculty`}
        actions={<Button variant="primary" onClick={() => downloadCsv("teaching-load.csv", [["Subject", "Section", "Students", "Schedule", "Room", "Final submission"], ...assignments.map((a) => [a.subject.code, a.section.name, studentCount(a), `${DAY_PATTERN(a.days)} ${timeRange(a.start_time, a.end_time)}`, a.room, a.final_status])])}><Download className="h-4 w-4" />Export teaching load</Button>} />
      <ErrorNote message={error} />
      {loading ? <Spinner /> : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Assigned subjects" value={subjects.length} note={subjects.join(" · ")} />
            <StatCard label="Handled sections" value={assignments.length} note={assignments.map((a) => a.section.name).join(" · ")} />
            <StatCard label="Total students" value={totalStudents} note={`Across all ${assignments.length} handled sections`} />
            <StatCard label="Pending final submission" value={pending.length} valueClass={pending.length ? "text-amber-700" : ""} note={pending.map((a) => `${a.section.name} · ${a.subject.code}`).join(", ") || "None"} />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input className="input w-64" placeholder="Search subject or section…" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by submission status"><option value="">All submission statuses</option><option value="draft">Pending</option><option value="submitted">Submitted</option></select>
            <span className="ml-auto text-xs text-slate-400">{cards.length} subjects · {list.length} sections</span>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {cards.map((a) => {
              const sections = list.filter((x) => x.subject.id === a.subject.id);
              const pend = sections.filter((x) => x.final_status === "draft").length;
              return (
                <Card key={a.id} className="p-5">
                  <div className="flex items-center justify-between"><Badge tone="blue">{a.subject.code}</Badge>{pend ? <Badge tone="amber">{pend} section pending</Badge> : <Badge tone="green">Grades submitted</Badge>}</div>
                  <h3 className="mt-4 text-lg font-semibold text-ink">{a.subject.title}</h3>
                  <p className="mt-2 text-sm text-slate-500">{sections.map((s) => s.section.name).join(" · ")} · {sections.reduce((n, s) => n + studentCount(s), 0)} students</p>
                  <p className="mt-1 text-xs text-slate-500">{DAY_PATTERN(a.days)} · {timeRange(a.start_time, a.end_time)} · {a.room}</p>
                  <div className="mt-4 flex gap-2"><Link to={`/faculty/gradebook?a=${a.id}`}><Button variant="primary"><ArrowRight className="h-4 w-4" />Open gradebook</Button></Link></div>
                </Card>
              );
            })}
          </div>

          <Card>
            <div className="p-5"><h2 className="font-semibold text-ink">Handled sections</h2><p className="text-xs text-slate-500">Official class assignments for {profile.full_name}</p></div>
            {list.length === 0 ? <Empty title="No classes match your filters" /> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm">
                <thead><tr className="border-y border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">{["Subject", "Section", "Program & year", "Students", "Schedule & room", "Final submission", "Action"].map((h) => <th key={h} className="px-5 py-3">{h}</th>)}</tr></thead>
                <tbody>{list.map((a) => (
                  <tr key={a.id} className="border-b border-slate-100">
                    <td className="px-5 py-3 text-slate-500">{a.subject.code}</td><td className="px-5 py-3 font-medium text-ink">{a.section.name}</td>
                    <td className="px-5 py-3 text-slate-500">{a.section.program} – {yearLabel(a.section.year_level)} Yr</td><td className="px-5 py-3">{studentCount(a)}</td>
                    <td className="px-5 py-3 text-slate-500">{DAY_PATTERN(a.days)} {timeRange(a.start_time, a.end_time)} · {a.room}</td>
                    <td className="px-5 py-3">{a.final_status === "submitted" ? <Badge tone="teal">Submitted</Badge> : <Badge tone="amber">Pending</Badge>}</td>
                    <td className="px-5 py-3"><Link to={`/faculty/gradebook?a=${a.id}`} className="font-medium text-brand-600 hover:underline">View class →</Link></td>
                  </tr>))}</tbody></table></div>
            )}
            <p className="px-5 py-3 text-right text-xs text-slate-400">Teaching assignments are managed by the CCIS department.</p>
          </Card>

          {pending[0] && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-4 w-4" /><div><p className="font-medium">{pending[0].section.name} still needs your attention</p><p className="text-[13px]">Draft records are missing final grades. Review the gradebook before completing the section submission.</p></div></div>
              <Link to={`/faculty/gradebook?a=${pending[0].id}`}><Button><ArrowRight className="h-4 w-4" />Open {pending[0].section.name} gradebook</Button></Link>
            </div>
          )}
        </div>
      )}
    </>
  );
}
