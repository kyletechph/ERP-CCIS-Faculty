import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { must, supabase } from "../shared/lib/supabase";
import { useAsync, useCurrentTerm } from "../shared/lib/hooks";
import { fmtDate, hhmm } from "../shared/lib/format";
import type { CalendarEvent, EventType } from "../shared/types";
import { Badge, Button, Card, Empty, ErrorNote, Field, Modal, PageHeader, Spinner, useConfirm } from "../shared/components/ui";

const TYPE_META: Record<EventType, { label: string; tone: "amber" | "green" | "purple" | "blue" }> = {
  grade_deadline: { label: "Grade deadline", tone: "amber" },
  holiday: { label: "Holiday", tone: "green" },
  exam: { label: "Exam", tone: "purple" },
  administrative: { label: "Administrative", tone: "blue" },
};

export default function CalendarManager() {
  const { data: term } = useCurrentTerm();
  const { data: events, loading, error, reload } = useAsync<CalendarEvent[]>(async () =>
    must(await supabase.from("calendar_events").select("*").order("event_date", { ascending: true })) as CalendarEvent[], []);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"" | EventType>("");
  const [err, setErr] = useState("");
  const { confirm, dialog } = useConfirm();

  const list = (events ?? []).filter((e) => !filter || e.type === filter);

  async function remove(ev: CalendarEvent) {
    if (!(await confirm({ title: "Delete event", message: `Remove "${ev.title}" (${fmtDate(ev.event_date)})?`, confirmLabel: "Delete", danger: true }))) return;
    setErr("");
    const { error } = await supabase.from("calendar_events").delete().eq("id", ev.id);
    if (error) setErr(error.message); else reload();
  }

  return (
    <>
      <PageHeader crumbs={["Administration", "Academic calendar"]} title="Academic calendar" subtitle="Manage deadlines, exams, holidays, and department events visible to all faculty."
        actions={<Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add event</Button>} />
      <div className="mb-3 space-y-2"><ErrorNote message={error} /><ErrorNote message={err} /></div>
      <div className="mb-4 flex flex-wrap gap-2">
        <select className="input w-auto" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Filter event type">
          <option value="">All event types</option>
          {Object.entries(TYPE_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>
      <Card>
        {loading ? <Spinner /> : list.length === 0 ? <Empty title="No calendar events yet" hint="Click “Add event” to publish deadlines or holidays." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">{["Date", "Event", "Type", "Description", ""].map((h) => <th key={h} className="px-5 py-3">{h}</th>)}</tr></thead>
            <tbody>{list.map((ev) => (
              <tr key={ev.id} className="border-b border-slate-100">
                <td className="px-5 py-3 whitespace-nowrap text-slate-600">{fmtDate(ev.event_date)}{ev.due_time && <span className="ml-1 text-xs text-slate-400">· {hhmm(ev.due_time)}</span>}</td>
                <td className="px-5 py-3 font-medium text-ink">{ev.title}</td>
                <td className="px-5 py-3"><Badge tone={TYPE_META[ev.type].tone}>{TYPE_META[ev.type].label}</Badge></td>
                <td className="px-5 py-3 text-slate-500">{ev.description ?? "—"}</td>
                <td className="px-5 py-3 text-right"><Button size="sm" onClick={() => remove(ev)} aria-label={`Delete ${ev.title}`}><Trash2 className="h-3.5 w-3.5" /></Button></td>
              </tr>))}</tbody></table></div>
        )}
      </Card>
      {open && <AddEventModal termId={term?.id ?? null} onClose={() => setOpen(false)} onCreated={() => { setOpen(false); reload(); }} />}
      {dialog}
    </>
  );
}

function AddEventModal({ termId, onClose, onCreated }: { termId: string | null; onClose: () => void; onCreated: () => void }) {
  const [title, setTitle] = useState("");
  const [type, setType] = useState<EventType>("grade_deadline");
  const [date, setDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const { error } = await supabase.from("calendar_events").insert({
      term_id: termId,
      title: title.trim(),
      type,
      event_date: date,
      due_time: dueTime || null,
      description: desc.trim() || null,
    });
    setBusy(false);
    if (error) setErr(error.message); else onCreated();
  }

  return (
    <Modal title="Add calendar event" onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Title"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Final Grade Submission Deadline" required /></Field></div>
        <Field label="Event type"><select className="input" value={type} onChange={(e) => setType(e.target.value as EventType)}>{Object.entries(TYPE_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
        <Field label="Date"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></Field>
        <Field label="Due time (optional)"><input className="input" type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} /></Field>
        <div className="sm:col-span-2"><Field label="Description (optional)"><textarea className="input min-h-20" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Additional instructions or details." /></Field></div>
        <div className="sm:col-span-2"><ErrorNote message={err} /></div>
        <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" loading={busy}>Add event</Button></div>
      </form>
    </Modal>
  );
}
