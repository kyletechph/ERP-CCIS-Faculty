import { useMemo, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { must, supabase } from "../shared/lib/supabase";
import { useAsync } from "../shared/lib/hooks";
import { addDays, employmentLabel, fmtDate, hhmm, iso } from "../shared/lib/format";
import type { CalendarEvent, EventType } from "../shared/types";
import { Badge, Banner, Button, Card, ErrorNote, PageHeader, Spinner, cx } from "../shared/components/ui";
import { useMyLoad } from "./useFacultyData";

const EV: Record<EventType, { label: string; chip: string; dot: string }> = {
  grade_deadline: { label: "Grade deadlines", chip: "border-amber-700 bg-amber-100 text-amber-900", dot: "bg-amber-700" },
  holiday: { label: "Holidays", chip: "border-emerald-700 bg-emerald-50 text-emerald-800", dot: "bg-emerald-700" },
  exam: { label: "Exams", chip: "border-violet-700 bg-violet-100 text-violet-800", dot: "bg-violet-700" },
  administrative: { label: "Administrative", chip: "border-brand-600 bg-brand-50 text-brand-700", dot: "bg-brand-600" },
};

export default function AcademicCalendar() {
  const { profile } = useAuth();
  const { term, assignments } = useMyLoad();
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [selected, setSelected] = useState(iso(new Date()));
  const [type, setType] = useState<"" | EventType>("");

  const start = iso(new Date(month.getFullYear(), month.getMonth(), 1));
  const end = iso(new Date(month.getFullYear(), month.getMonth() + 1, 0));
  const { data: events, loading, error } = useAsync<CalendarEvent[]>(async () =>
    must(await supabase.from("calendar_events").select("*").gte("event_date", start).lte("event_date", end).order("event_date")), [start]);
  const upcoming = useAsync<CalendarEvent[]>(async () =>
    must(await supabase.from("calendar_events").select("*").gte("event_date", iso(new Date())).order("event_date").limit(4)), []);

  const cells = useMemo(() => {
    const first = new Date(month); const lead = first.getDay();
    return Array.from({ length: 42 }, (_, i) => addDays(first, i - lead));
  }, [month]);

  const byDate = (d: string) => (events ?? []).filter((e) => e.event_date === d && (!type || e.type === type));
  const classesOn = (d: Date) => assignments.filter((a) => a.days.includes(d.getDay()));
  const sel = new Date(selected + "T00:00:00");
  const selEvents = (events ?? []).filter((e) => e.event_date === selected);
  if (!profile) return null;

  return (
    <>
      <PageHeader crumbs={["Faculty Portal", "Academic Deadlines Calendar"]} title="Academic Deadlines Calendar" subtitle={`${term ? `${term.semester} · ${term.academic_year}` : ""} · ${employmentLabel(profile.employment)} Faculty`}
        actions={<Link to="/faculty/requests"><Button variant="primary"><Plus className="h-4 w-4" />New request</Button></Link>} />
      <ErrorNote message={error} />
      <div className="mb-4"><Banner tone="blue" title="Dates are set by the CCIS department office">Confirm any changes to deadlines with the department secretary.</Banner></div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft className="h-4 w-4" />Previous</Button>
          <span className="px-2 text-lg font-semibold text-ink">{month.toLocaleString("en", { month: "long", year: "numeric" })}</span>
          <Button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight className="h-4 w-4" />Next</Button>
          <Button onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); }}>This month</Button>
        </div>
        <select className="input w-auto" value={type} onChange={(e) => setType(e.target.value as typeof type)} aria-label="Filter event type"><option value="">All event types</option>{Object.entries(EV).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Card className="overflow-hidden">
          {loading && <Spinner />}
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[11px] font-semibold tracking-wide text-slate-500">
            {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((d) => <div key={d} className="py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((d) => {
              const key = iso(d); const inMonth = d.getMonth() === month.getMonth();
              const evs = byDate(key); const cls = inMonth ? classesOn(d) : [];
              return (
                <button key={key} onClick={() => setSelected(key)} className={cx("min-h-[92px] border-b border-r border-slate-100 p-1.5 text-left align-top transition hover:bg-slate-50", selected === key && "bg-brand-50 ring-2 ring-inset ring-brand-600", !inMonth && "text-slate-300")}>
                  <span className={cx("text-xs", key === iso(new Date()) && "rounded bg-brand-600 px-1.5 py-0.5 text-white")}>{d.getDate()}</span>
                  {inMonth && evs.map((e) => <div key={e.id} className={cx("mt-1 truncate rounded border-l-2 px-1.5 py-0.5 text-[10px] font-medium", EV[e.type].chip)}>{e.due_time ? hhmm(e.due_time) + " " : ""}{e.title}</div>)}
                  {cls.slice(0, evs.length ? 1 : 2).map((a) => <div key={a.id} className="mt-1 truncate text-[10px] text-slate-400">{hhmm(a.start_time)} · {a.subject.code}</div>)}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-4 border-t border-slate-200 px-4 py-3 text-[11px] text-slate-500">
            {Object.values(EV).map((v) => <span key={v.label} className="flex items-center gap-1.5"><i className={cx("h-2 w-2 rounded-full", v.dot)} />{v.label}</span>)}
            <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-slate-400" />Teaching schedule</span>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="font-semibold text-ink">Upcoming deadlines</h3>
            <ul className="mt-3 divide-y divide-slate-100">
              {(upcoming.data ?? []).map((e) => { const d = new Date(e.event_date + "T00:00:00"); return (
                <li key={e.id} className="flex gap-3 py-3">
                  <div className="w-10 shrink-0 rounded-lg bg-slate-100 py-1 text-center"><p className="text-[10px] uppercase text-slate-500">{d.toLocaleString("en", { month: "short" })}</p><p className="text-lg font-semibold leading-none text-ink">{String(d.getDate()).padStart(2, "0")}</p></div>
                  <div className="text-sm"><p className="font-medium text-ink">{e.title}</p><p className="text-xs text-slate-500">{e.description}</p></div>
                </li>); })}
              {upcoming.data?.length === 0 && <li className="py-6 text-center text-sm text-slate-400">No upcoming deadlines.</li>}
            </ul>
          </Card>
          <Card className="p-5">
            <h3 className="font-semibold text-ink">{fmtDate(selected).replace(/, \d{4}$/, "")}</h3>
            <p className="text-xs text-slate-500">{sel.toLocaleDateString("en", { weekday: "long" })}</p>
            {selEvents.length === 0 && <p className="mt-3 text-sm text-slate-400">Nothing scheduled except your regular classes.</p>}
            {selEvents.map((e) => (
              <div key={e.id} className="mt-3 text-sm">
                <Badge tone={e.type === "grade_deadline" ? "amber" : e.type === "exam" ? "purple" : e.type === "holiday" ? "green" : "blue"}>{EV[e.type].label.replace(/s$/, "")}</Badge>
                <p className="mt-2 font-medium text-ink">{e.title}{e.due_time && ` · due ${hhmm(e.due_time)}`}</p>
                {e.description && <p className="text-slate-500">{e.description}</p>}
              </div>))}
            {classesOn(sel).map((a) => <p key={a.id} className="mt-2 text-xs text-slate-500">Teaching: {a.subject.code} · {a.section.name} · {hhmm(a.start_time)} · {a.room}</p>)}
            {selEvents.some((e) => e.type === "grade_deadline") && assignments.find((a) => a.final_status === "draft") && (
              <Link to={`/faculty/gradebook?a=${assignments.find((a) => a.final_status === "draft")!.id}`} className="mt-4 inline-block"><Button variant="primary"><ArrowRight className="h-4 w-4" />Open gradebook</Button></Link>)}
          </Card>
        </div>
      </div>
    </>
  );
}
