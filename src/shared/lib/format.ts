export const DAY_LABELS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DAY_PATTERN = (days: number[]) => {
  const key = [...days].sort().join("");
  if (key === "135") return "MWF";
  if (key === "24") return "Tue / Thu";
  return days.map((d) => DAY_LABELS[d]).join(" / ");
};

export const hhmm = (t: string) => t.slice(0, 5);
export function time12(t: string) {
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${ap}`;
}
export const timeRange = (a: string, b: string) => `${hhmm(a)}–${hhmm(b)}`;

export const initials = (name: string) =>
  name.replace(/^(Prof\.|Dr\.|Engr\.)\s*/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

export const employmentLabel = (e: string) => (e === "part_time" ? "Part-Time" : "Full-Time");
export const fmtGrade = (n: number | null) => (n == null ? "" : Number(n).toFixed(2));

export function validGrade(v: string): boolean {
  if (v.trim() === "") return true; // empty = missing, handled separately
  const n = Number(v);
  return Number.isFinite(n) && n >= 1 && n <= 5 && Math.abs(n * 4 - Math.round(n * 4)) < 1e-9;
}

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function mondayOf(d: Date) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = x.getDay() === 0 ? 7 : x.getDay();
  x.setDate(x.getDate() - (dow - 1));
  return x;
}
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export function weekLabel(monday: Date) {
  const fri = addDays(monday, 4);
  const m1 = monday.toLocaleString("en", { month: "long" });
  const m2 = fri.toLocaleString("en", { month: "long" });
  return m1 === m2 ? `${m1} ${monday.getDate()}–${fri.getDate()}, ${fri.getFullYear()}`
                   : `${m1} ${monday.getDate()} – ${m2} ${fri.getDate()}, ${fri.getFullYear()}`;
}
export const fmtDate = (s: string) => new Date(s.length === 10 ? s + "T00:00:00" : s).toLocaleDateString("en", { month: "long", day: "numeric", year: "numeric" });
export const fmtLongDate = (d: Date) => d.toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
export const ago = (s: string) => {
  const mins = Math.round((Date.now() - new Date(s).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return new Date(s).toLocaleDateString("en", { month: "short", day: "numeric" });
};

export const yearLabel = (y: number) => (y === 1 ? "1st" : y === 2 ? "2nd" : y === 3 ? "3rd" : `${y}th`);

export function downloadCsv(filename: string, rows: (string | number | null)[][]) {
  const esc = (v: string | number | null) => {
    const s = String(v ?? "");
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
