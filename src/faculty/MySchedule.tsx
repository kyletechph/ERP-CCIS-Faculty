import { useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Download, GraduationCap, Printer, X } from "lucide-react";
import { Link } from "react-router-dom";
import { addDays, DAY_PATTERN, downloadCsv, employmentLabel, fmtLongDate, mondayOf, time12, timeRange, weekLabel } from "../shared/lib/format";
import { studentCount } from "../shared/lib/queries";
import { useAuth } from "../auth/AuthProvider";
import { Badge, Banner, Button, Card, ErrorNote, PageHeader, Spinner, cx } from "../shared/components/ui";
import { WeekGrid } from "../shared/components/WeekGrid";
import type { Assignment } from "../shared/types";
import { useMyLoad } from "./useFacultyData";

export default function MySchedule() {
  const { profile } = useAuth();
  const { term, assignments, loading, error } = useMyLoad();
  const [monday, setMonday] = useState(() => mondayOf(new Date()));
  const [sel, setSel] = useState<{ a: Assignment; date: Date } | null>(null);
  const [subject, setSubject] = useState("");
  const [view, setView] = useState<"week" | "list">("week");
  if (!profile) return null;

  const shown = assignments.filter((a) => !subject || a.subject.code === subject);
  const subjects = [...new Set(assignments.map((a) => a.subject.code))];
  const meetings = shown.reduce((n, a) => n + a.days.length, 0);

  return (
    <>
      <PageHeader crumbs={["Faculty Portal", "My Schedule"]} title="My Schedule" subtitle={`${term ? `${term.semester} · ${term.academic_year}` : ""} · ${employmentLabel(profile.employment)} Faculty`}
        actions={<><Button onClick={() => window.print()}><Printer className="h-4 w-4" />Print schedule</Button>
          <Button variant="primary" onClick={() => downloadCsv("my-schedule.csv", [["Subject", "Section", "Days", "Time", "Room"], ...assignments.map((a) => [a.subject.code, a.section.name, DAY_PATTERN(a.days), timeRange(a.start_time, a.end_time), a.room])])}><Download className="h-4 w-4" />Export schedule</Button></>} />
      <ErrorNote message={error} />
      {loading ? <Spinner /> : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button onClick={() => setMonday(addDays(monday, -7))}><ChevronLeft className="h-4 w-4" />Previous</Button>
              <span className="px-2 font-semibold text-ink">{weekLabel(monday)}</span>
              <Button onClick={() => setMonday(addDays(monday, 7))}><ChevronRight className="h-4 w-4" />Next</Button>
              <Button onClick={() => setMonday(mondayOf(new Date()))}>This week</Button>
            </div>
            <div className="flex items-center gap-2">
              <select className="input w-auto" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Filter by subject"><option value="">All subjects</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select>
              {(["week", "list"] as const).map((v) => <button key={v} onClick={() => setView(v)} className={cx("rounded-lg px-3 py-2 text-sm font-medium", view === v ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-600")}>{v === "week" ? "Week" : "List"}</button>)}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
            <Card className="p-4">
              {view === "week"
                ? <WeekGrid assignments={shown} monday={monday} selectedId={sel?.a.id} onSelect={(a, date) => setSel({ a, date })} />
                : <ul className="divide-y divide-slate-100">{shown.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span><b className="text-ink">{a.subject.code}</b> · {a.subject.title} · {a.section.name}</span><span className="text-slate-500">{DAY_PATTERN(a.days)} {timeRange(a.start_time, a.end_time)} · {a.room}</span></li>))}</ul>}
              <p className="mt-3 text-xs text-slate-400">{meetings} scheduled meetings this week</p>
            </Card>

            <div className="space-y-4">
              {sel ? (
                <Card className="p-5">
                  <div className="mb-2 flex items-center justify-between"><h3 className="font-semibold text-ink">Class details</h3><button onClick={() => setSel(null)} aria-label="Close details"><X className="h-4 w-4 text-slate-400" /></button></div>
                  <Badge tone="blue">Selected meeting</Badge>
                  <p className="mt-3 text-xl font-semibold text-ink">{sel.a.subject.code}</p><p className="text-slate-500">{sel.a.subject.title}</p>
                  <dl className="mt-4 space-y-3 text-sm">
                    {[["DATE", fmtLongDate(sel.date)], ["TIME", `${time12(sel.a.start_time)} – ${time12(sel.a.end_time)}`], ["ROOM", sel.a.room], ["SECTION", `${sel.a.section.name} · ${studentCount(sel.a)} students`], ["RECURRENCE", DAY_PATTERN(sel.a.days)]].map(([k, v]) => (
                      <div key={k}><dt className="text-[10px] font-semibold tracking-wider text-slate-400">{k}</dt><dd className="font-medium text-ink">{v}</dd></div>))}
                  </dl>
                  <div className="mt-4 flex flex-col items-start gap-2">
                    <Link to={`/faculty/classes?q=${encodeURIComponent(sel.a.subject.code)}`}><Button variant="primary"><ArrowRight className="h-4 w-4" />View class &amp; roster</Button></Link>
                    <Link to={`/faculty/gradebook?a=${sel.a.id}`}><Button><GraduationCap className="h-4 w-4" />Open gradebook</Button></Link>
                  </div>
                </Card>
              ) : <Card className="p-5 text-sm text-slate-500">Select a class block to see its details.</Card>}
              <Banner tone="blue" title="Schedule is read-only">For room or schedule corrections, contact the CCIS department office or file a request.</Banner>
            </div>
          </div>

          <Card className="mt-4 p-5">
            <h3 className="font-semibold text-ink">Teaching reminders</h3>
            <p className="text-xs text-slate-500">Your schedule follows the official faculty teaching load.</p>
            <div className="mt-3 grid gap-4 text-sm sm:grid-cols-3">
              {assignments.slice(0, 3).map((a) => <div key={a.id}><p className="text-[10px] font-semibold tracking-wider text-slate-400">{DAY_PATTERN(a.days).toUpperCase()}</p><p className="font-medium text-ink">{a.subject.code} · {timeRange(a.start_time, a.end_time)} · {a.room}</p></div>)}
            </div>
          </Card>
        </>
      )}
    </>
  );
}
