import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Download, Lock, Save, Search } from "lucide-react";
import { must, supabase } from "../shared/lib/supabase";
import { useAsync } from "../shared/lib/hooks";
import { downloadCsv, fmtGrade, validGrade, yearLabel } from "../shared/lib/format";
import type { Assignment, GradeRow } from "../shared/types";
import { Badge, Banner, Button, Card, Empty, ErrorNote, Pagination, Spinner, cx, useConfirm } from "../shared/components/ui";

const PAGE = 10;
type Edit = { midterm: string; final: string };

export default function GradeTable({ assignment, full, onChanged }: { assignment: Assignment; full?: boolean; onChanged?: () => void }) {
  const { data, loading, error, reload } = useAsync<GradeRow[]>(async () =>
    must(await supabase.from("grades").select("*, student:students(*)").eq("assignment_id", assignment.id)) as unknown as GradeRow[], [assignment.id]);

  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "draft" | "submitted">("all");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { confirm, dialog } = useConfirm();
  const dirtyCount = Object.keys(edits).length;

  useEffect(() => {
    if (!dirtyCount) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirtyCount]);

  const rows = useMemo(() => [...(data ?? [])].sort((a, b) => (a.status === b.status ? 0 : a.status === "draft" ? 1 : -1) || a.student.student_no.localeCompare(b.student.student_no)), [data]);
  const drafts = rows.filter((r) => r.status === "draft");
  const cur = (r: GradeRow): Edit => edits[r.id] ?? { midterm: fmtGrade(r.midterm), final: fmtGrade(r.final) };

  const missing = drafts.filter((r) => !cur(r).midterm.trim() || !cur(r).final.trim()).length;
  const invalid = drafts.filter((r) => !validGrade(cur(r).midterm) || !validGrade(cur(r).final)).length;

  const visible = rows.filter((r) =>
    (filter === "all" || r.status === filter) &&
    (r.student.full_name + r.student.student_no).toLowerCase().includes(q.toLowerCase()));
  const pages = Math.max(1, Math.ceil(visible.length / PAGE));
  const shown = visible.slice((Math.min(page, pages) - 1) * PAGE, Math.min(page, pages) * PAGE);

  const set = (r: GradeRow, k: keyof Edit, v: string) => setEdits((e) => ({ ...e, [r.id]: { ...cur(r), [k]: v } }));

  async function save(r: GradeRow): Promise<boolean> {
    const c = cur(r);
    if (!validGrade(c.midterm) || !validGrade(c.final)) { setMsg({ ok: false, text: "Grades must be between 1.00 and 5.00 in steps of 0.25." }); return false; }
    const { error } = await supabase.from("grades").update({
      midterm: c.midterm.trim() ? Number(c.midterm) : null, final: c.final.trim() ? Number(c.final) : null, updated_at: new Date().toISOString(),
    }).eq("id", r.id);
    if (error) { setMsg({ ok: false, text: error.message }); return false; }
    return true;
  }

  async function saveDraft(r: GradeRow) {
    setBusy(r.id); setMsg(null);
    if (await save(r)) { setMsg({ ok: true, text: `Draft saved for ${r.student.full_name}.` }); setEdits(({ [r.id]: _, ...rest }) => rest); reload(); }
    setBusy(null);
  }

  async function submit(r: GradeRow) {
    setBusy(r.id); setMsg(null);
    if (await save(r)) {
      const { error } = await supabase.rpc("submit_grade", { p_grade_id: r.id });
      if (error) setMsg({ ok: false, text: error.message });
      else { setMsg({ ok: true, text: `Submitted to Registrar: ${r.student.full_name}.` }); setEdits(({ [r.id]: _, ...rest }) => rest); reload(); onChanged?.(); }
    }
    setBusy(null);
  }

  async function saveAllDrafts() {
    const edited = drafts.filter((r) => Boolean(edits[r.id]));
    if (!edited.length) return;
    setBusy("all"); setMsg(null);
    let saved = 0;
    for (const r of edited) {
      if (!(await save(r))) { setBusy(null); return; }
      saved++;
    }
    setEdits({});
    setMsg({ ok: true, text: `Saved ${saved} draft grade${saved === 1 ? "" : "s"}.` });
    reload();
    setBusy(null);
  }

  async function submitSection() {
    if (!(await confirm({
      title: "Submit section grades",
      message: `Submit all ${drafts.length} remaining draft(s) in ${assignment.section.name} to the Registrar? Submitted grades are locked.`,
      confirmLabel: "Submit section",
    }))) return;
    setBusy("section"); setMsg(null);
    for (const r of drafts) if (edits[r.id] && !(await save(r))) { setBusy(null); return; }
    const { data: n, error } = await supabase.rpc("submit_section_grades", { p_assignment_id: assignment.id });
    if (error) setMsg({ ok: false, text: error.message });
    else { setMsg({ ok: true, text: `${n} record(s) submitted. Section is now final.` }); setEdits({}); reload(); onChanged?.(); }
    setBusy(null);
  }

  function exportCsv() {
    downloadCsv(`${assignment.subject.code}-${assignment.section.name}-grades.csv`, [
      ["Student ID", "Full name", "Program", "Year", "Midterm", "Final", "Status"],
      ...rows.map((r) => [r.student.student_no, r.student.full_name, r.student.program, r.student.year_level, fmtGrade(r.midterm), fmtGrade(r.final), r.status]),
    ]);
  }

  const submittedCount = rows.length - drafts.length;
  const inputCls = (bad: boolean, empty: boolean) => cx("input w-24 py-1.5", bad && "border-red-400", !bad && empty && "border-amber-400 bg-amber-50/40");

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h3 className="font-semibold text-ink">{assignment.section.name} – {assignment.subject.title}</h3>
          {full && <p className="mt-0.5 text-xs text-slate-500">{submittedCount} submitted &amp; locked · {drafts.length} draft{drafts.length === 1 ? "" : "s"}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative"><Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input className="input w-48 py-1.5 pl-8" placeholder="Search student or ID…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></label>
          <select className="input w-auto py-1.5" value={filter} onChange={(e) => { setFilter(e.target.value as typeof filter); setPage(1); }} aria-label="Filter records">
            <option value="all">All records</option><option value="draft">Drafts</option><option value="submitted">Submitted</option>
          </select>
          {full && <Button size="sm" onClick={exportCsv}><Download className="h-3.5 w-3.5" />Export CSV</Button>}
          {dirtyCount > 0 && (
            <Button size="sm" variant="primary" loading={busy === "all"} onClick={saveAllDrafts}>
              <Save className="h-3.5 w-3.5" />Save all drafts ({dirtyCount})
            </Button>
          )}
        </div>
      </div>

      {drafts.length > 0 && (
        <div className="border-y border-amber-200 bg-amber-50 px-5 py-2.5 text-sm text-amber-900">
          <AlertTriangle className="mr-2 inline h-4 w-4" />Grade submission window active — submitted records are locked. You can edit the {drafts.length} remaining draft{drafts.length === 1 ? "" : "s"}.
        </div>
      )}

      {full && drafts.length > 0 && (
        <div className="m-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="mb-2 text-sm font-semibold text-ink">Validation summary</p>
          <div className="flex flex-wrap gap-2">
            <Badge tone={missing ? "amber" : "green"}>{missing} missing grade{missing === 1 ? "" : "s"}</Badge>
            <Badge tone={invalid ? "red" : "green"}>{invalid} invalid entr{invalid === 1 ? "y" : "ies"}</Badge>
            <Badge tone="slate">Scale 1.00–5.00 (0.25 steps)</Badge>
          </div>
        </div>
      )}

      <div className="px-5">{msg && (msg.ok ? <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg.text}</div> : <div className="mb-3"><ErrorNote message={msg.text} /></div>)}<ErrorNote message={error} /></div>

      {loading ? <Spinner /> : rows.length === 0 ? <Empty title="No students enrolled in this section yet." /> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead><tr className="border-y border-slate-200 bg-slate-50/60 text-left text-xs font-medium text-slate-500">
              {["Student ID", "Full Name", "Program & Year", "Midterm Grade", "Final Grade", "Status", "Action"].map((h) => <th key={h} className="px-5 py-3">{h}</th>)}
            </tr></thead>
            <tbody>
              {shown.map((r) => {
                const c = cur(r); const locked = r.status === "submitted";
                const bM = !validGrade(c.midterm), bF = !validGrade(c.final);
                return (
                  <tr key={r.id} className={cx("border-b border-slate-100", !locked && "bg-amber-50/40")}>
                    <td className="px-5 py-3 text-slate-400">{r.student.student_no}</td>
                    <td className="px-5 py-3 font-medium text-ink">{r.student.full_name}</td>
                    <td className="px-5 py-3 text-slate-500">{r.student.program} – {yearLabel(r.student.year_level)} Yr</td>
                    <td className="px-5 py-3"><input className={inputCls(bM, false)} inputMode="decimal" disabled={locked} value={c.midterm} onChange={(e) => set(r, "midterm", e.target.value)} aria-label={`Midterm grade for ${r.student.full_name}`} /></td>
                    <td className="px-5 py-3"><input className={inputCls(bF, !locked && !c.final.trim())} inputMode="decimal" disabled={locked} placeholder={locked ? "" : "Required"} value={c.final} onChange={(e) => set(r, "final", e.target.value)} aria-label={`Final grade for ${r.student.full_name}`} /></td>
                    <td className="px-5 py-3">{locked ? <Badge tone="teal">● Submitted</Badge> : <Badge tone="amber">● {c.final.trim() ? "Draft" : "Draft · Final missing"}</Badge>}</td>
                    <td className="px-5 py-3">
                      {locked ? <span className="inline-flex items-center gap-1 text-xs text-slate-400"><Lock className="h-3 w-3" />Locked</span> : (
                        <div className="flex gap-2">
                          <Button size="sm" loading={busy === r.id} onClick={() => saveDraft(r)}>Save Draft</Button>
                          <Button size="sm" variant="primary" disabled={!c.midterm.trim() || !c.final.trim() || bM || bF} loading={busy === r.id} onClick={() => submit(r)}>Submit to Registrar</Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {shown.length === 0 && <tr><td colSpan={7}><Empty title="No matching records" /></td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs text-slate-500">
        <span>Showing {visible.length === 0 ? 0 : (Math.min(page, pages) - 1) * PAGE + 1}–{Math.min(Math.min(page, pages) * PAGE, visible.length)} of {visible.length} students · {assignment.section.name}</span>
        <div className="flex items-center gap-4">
          {full && drafts.length > 0 && <Button variant="primary" size="sm" loading={busy === "section"} onClick={submitSection} disabled={missing > 0 || invalid > 0}>Review &amp; Submit section</Button>}
          <Pagination page={Math.min(page, pages)} pages={pages} onPage={setPage} />
        </div>
      </div>
      {full && drafts.length === 0 && rows.length > 0 && <div className="px-5 pb-5"><Banner tone="green" title="All grades for this section are submitted and locked.">Contact the Registrar for any correction.</Banner></div>}
      {dialog}
    </Card>
  );
}
