import type { Assignment } from "../types";
import { addDays, DAY_LABELS, hhmm, iso, timeRange } from "../lib/format";
import { cx } from "./ui";

/** Mon–Fri timetable. `compact` shows only the hours that contain classes (dashboard). */
export function WeekGrid({ assignments, monday, compact, selectedId, onSelect }: {
  assignments: Assignment[]; monday: Date; compact?: boolean; selectedId?: string | null; onSelect?: (a: Assignment, date: Date) => void;
}) {
  const startHour = (a: Assignment) => Number(a.start_time.slice(0, 2));
  const endHour = (a: Assignment) => {
    const h = Number(a.end_time.slice(0, 2));
    const m = Number(a.end_time.slice(3, 5));
    return m > 0 ? h : Math.max(startHour(a), h - 1);
  };
  const minH = assignments.length ? Math.min(8, ...assignments.map(startHour)) : 8;
  const maxH = assignments.length ? Math.max(16, ...assignments.map(endHour)) : 16;
  const hours = compact
    ? [...new Set(assignments.map(startHour))].sort((a, b) => a - b)
    : Array.from({ length: maxH - minH + 1 }, (_, i) => minH + i);
  const today = iso(new Date());

  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[720px] border-t border-l border-slate-200" style={{ gridTemplateColumns: "64px repeat(5, 1fr)" }}>
        <div className="border-r border-b border-slate-200 bg-slate-50 px-2 py-2 text-[10px] text-slate-400">GMT+8</div>
        {[1, 2, 3, 4, 5].map((d) => {
          const date = addDays(monday, d - 1);
          return (
            <div key={d} className={cx("border-r border-b border-slate-200 bg-slate-50 py-2 text-center text-[11px] font-semibold tracking-wide text-slate-500", iso(date) === today && "text-brand-600")}>
              {DAY_LABELS[d].toUpperCase()}{!compact && <span className="ml-1">{String(date.getDate()).padStart(2, "0")}</span>}
            </div>
          );
        })}
        {hours.map((h) => (
          <div key={h} className="contents">
            <div className="border-r border-b border-slate-200 px-2 py-3 text-[11px] text-slate-400">{String(h).padStart(2, "0")}:00</div>
            {[1, 2, 3, 4, 5].map((d) => {
              const items = assignments.filter((x) => x.days.includes(d) && (compact ? startHour(x) === h : startHour(x) <= h && endHour(x) >= h));
              const date = addDays(monday, d - 1);
              return (
                <div key={d} className={cx("flex flex-col gap-1 border-r border-b border-slate-200 p-1", compact ? "min-h-16" : "min-h-[72px]")}>
                  {items.length > 0 ? items.map((a) => {
                    const isStart = startHour(a) === h;
                    return (
                      <button key={a.id} onClick={() => onSelect?.(a, date)} disabled={!onSelect}
                        className={cx("w-full flex-1 rounded-md border px-2 py-1 text-left transition",
                          selectedId === a.id ? "border-brand-600 bg-brand-50" : "border-transparent bg-slate-100 hover:bg-brand-50")}>
                        <p className="text-[11px] font-semibold text-brand-600">{a.subject.code}{!isStart && " (cont.)"}</p>
                        <p className="text-[10px] text-slate-500">{compact ? `${timeRange(a.start_time, a.end_time)} · ${a.room}` : `${hhmm(a.start_time)}–${hhmm(a.end_time)} · ${a.room}`}</p>
                      </button>
                    );
                  }) : compact ? <span className="flex h-full items-center justify-center text-slate-300">—</span> : null}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
