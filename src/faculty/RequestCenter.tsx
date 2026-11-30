import { useState, type FormEvent } from "react";
import { CheckCircle2, Clock, Plus, XCircle } from "lucide-react";
import { useAuth } from "../auth/AuthProvider";
import { must, supabase } from "../shared/lib/supabase";
import { useAsync } from "../shared/lib/hooks";
import { ago, employmentLabel, fmtDate } from "../shared/lib/format";
import type { RequestRow, RequestStatus, RequestType } from "../shared/types";
import { Badge, Button, Card, Empty, ErrorNote, Field, Modal, PageHeader, Spinner } from "../shared/components/ui";
import { useMyLoad } from "./useFacultyData";

export const TYPE_LABEL: Record<RequestType, string> = { absence: "Class Absence Notice", schedule_change: "Schedule Change", room_change: "Room Change", other: "Other Request" };
export const STATUS_TONE: Record<RequestStatus, "amber" | "green" | "blue" | "red"> = { pending: "amber", acknowledged: "green", resolved: "blue", rejected: "red" };
const STATUS_LABEL: Record<RequestStatus, string> = { pending: "Needs acknowledgment", acknowledged: "Acknowledged", resolved: "Resolved", rejected: "Declined" };

export default function RequestCenter() {
  const { profile } = useAuth();
  const { assignments } = useMyLoad();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"" | RequestStatus>("");
  const { data, loading, error, reload } = useAsync<RequestRow[]>(async () =>
    must(await supabase.from("requests").select("*, assignment:class_assignments(start_time,end_time,room, subject:subjects(*), section:sections(*))").order("created_at", { ascending: false })) as unknown as RequestRow[], []);
  if (!profile) return null;
  const list = (data ?? []).filter((r) => !filter || r.status === filter);

  return (
    <>
      <PageHeader crumbs={["Faculty Portal", "Request-status Center"]} title="Request-status Center" subtitle={`Track absence notices and schedule requests · ${employmentLabel(profile.employment)} Faculty`}
        actions={<Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />New request</Button>} />
      <ErrorNote message={error} />
      <div className="mb-4 flex gap-2">
        {([["", "All"], ["pending", "Pending"], ["acknowledged", "Acknowledged"], ["resolved", "Resolved"], ["rejected", "Declined"]] as const).map(([v, l]) => (
          <button key={v} onClick={() => setFilter(v)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${filter === v ? "bg-brand-600 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>{l}</button>))}
      </div>
      {loading ? <Spinner /> : list.length === 0 ? <Card><Empty title="No requests yet" hint="File an absence notice or schedule change and track its status here." /></Card> : (
        <div className="space-y-3">
          {list.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge><h3 className="mt-2 font-semibold text-ink">{r.subject}</h3><p className="text-xs text-slate-500">{TYPE_LABEL[r.type]} · filed {ago(r.created_at)}</p></div>
                {r.status === "acknowledged" ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : r.status === "rejected" ? <XCircle className="h-5 w-5 text-red-500" /> : <Clock className="h-5 w-5 text-amber-500" />}
              </div>
              <p className="mt-3 text-sm text-slate-600">{r.message}</p>
              {r.assignment && <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">{r.assignment.section.name} · {r.assignment.subject.code} · {r.assignment.room}</p>}
              <p className="mt-3 text-xs text-slate-400">
                {r.acknowledged_at ? `Acknowledged by the department secretary · ${fmtDate(r.acknowledged_at)}` : "Waiting for the department secretary"}
                {r.section_notified_at && " · Affected section notified"}
              </p>
            </Card>))}
        </div>
      )}
      {open && <NewRequest facultyId={profile.id} assignments={assignments} onClose={() => setOpen(false)} onDone={() => { setOpen(false); reload(); }} />}
    </>
  );
}

function NewRequest({ facultyId, assignments, onClose, onDone }: { facultyId: string; assignments: ReturnType<typeof useMyLoad>["assignments"]; onClose: () => void; onDone: () => void }) {
  const [type, setType] = useState<RequestType>("absence");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [aid, setAid] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const { error } = await supabase.from("requests").insert({ faculty_id: facultyId, type, subject: subject.trim() || TYPE_LABEL[type], message: message.trim(), assignment_id: aid || null });
    setBusy(false);
    if (error) setErr(error.message); else onDone();
  }

  return (
    <Modal title="New request" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Request type"><select className="input" value={type} onChange={(e) => setType(e.target.value as RequestType)}>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <Field label="Affected class (optional)"><select className="input" value={aid} onChange={(e) => setAid(e.target.value)}><option value="">— None —</option>{assignments.map((a) => <option key={a.id} value={a.id}>{a.section.name} · {a.subject.code}</option>)}</select></Field>
        <Field label="Subject"><input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Class Absence Notice" /></Field>
        <Field label="Details"><textarea className="input min-h-28" value={message} onChange={(e) => setMessage(e.target.value)} required placeholder="Briefly explain what you need." /></Field>
        <ErrorNote message={err} />
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" loading={busy}>Send request</Button></div>
      </form>
    </Modal>
  );
}
