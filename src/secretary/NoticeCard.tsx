import { useState } from "react";
import { Check, Send } from "lucide-react";
import { useAuth } from "../auth/AuthProvider";
import { supabase } from "../shared/lib/supabase";
import { ago, employmentLabel, hhmm } from "../shared/lib/format";
import type { RequestRow } from "../shared/types";
import { Badge, Button, ErrorNote } from "../shared/components/ui";
import { TYPE_LABEL } from "../faculty/RequestCenter";

export default function NoticeCard({ r, onChanged }: { r: RequestRow; onChanged: () => void }) {
  const { profile } = useAuth();
  const [busy, setBusy] = useState(""); const [err, setErr] = useState("");

  async function acknowledge() {
    setBusy("ack"); setErr("");
    const { error } = await supabase.from("requests").update({ status: "acknowledged", acknowledged_by: profile!.id, acknowledged_at: new Date().toISOString() }).eq("id", r.id);
    if (error) setErr(error.message);
    else {
      await supabase.from("notifications").insert({ user_id: r.faculty_id, title: "Your request was acknowledged", body: `${r.subject} was acknowledged by the department secretary.` });
      onChanged();
    }
    setBusy("");
  }
  async function notifySection() {
    setBusy("notify"); setErr("");
    const { error } = await supabase.from("requests").update({ section_notified_at: new Date().toISOString() }).eq("id", r.id);
    if (error) setErr(error.message); else onChanged();
    setBusy("");
  }

  const pending = r.status === "pending";
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between"><Badge tone={pending ? "amber" : "green"}>{pending ? "Needs acknowledgment" : "Acknowledged"}</Badge><span className="text-[11px] text-slate-400">{ago(r.created_at)}</span></div>
      <p className="mt-3 font-semibold text-ink">{r.faculty?.full_name} [{employmentLabel(r.faculty?.employment ?? "full_time")}]</p>
      <p className="text-xs text-slate-500">{r.subject || TYPE_LABEL[r.type]}</p>
      <p className="mt-2 text-sm text-slate-600">{r.message}</p>
      {r.assignment && <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500"><b className="text-slate-700">{r.assignment.section.name} · {r.assignment.subject.code}</b><br />{hhmm(r.assignment.start_time)}–{hhmm(r.assignment.end_time)} · {r.assignment.room}</p>}
      <div className="mt-3 space-y-2">
        {pending
          ? <Button variant="primary" className="w-full" loading={busy === "ack"} onClick={acknowledge}>Acknowledge Notice</Button>
          : <p className="flex items-center gap-1 text-xs text-emerald-700"><Check className="h-3.5 w-3.5" />Acknowledged{r.acknowledged_at && ` · ${new Date(r.acknowledged_at).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })}`}</p>}
        <Button className="w-full" loading={busy === "notify"} disabled={!!r.section_notified_at} onClick={notifySection}><Send className="h-4 w-4" />{r.section_notified_at ? "Section notified" : "Notify Affected Section"}</Button>
        <ErrorNote message={err} />
      </div>
    </div>
  );
}
