import { useState, type FormEvent } from "react";
import { Check, Copy, Eye, EyeOff, Wand2 } from "lucide-react";
import { supabase } from "../shared/lib/supabase";
import type { Employment } from "../shared/types";
import { Banner, Button, ErrorNote, Field, Modal } from "../shared/components/ui";

/** Secretary-only: creates the Supabase Auth user + profile through the `create_faculty_account` database function. */
export default function CreateFacultyModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [f, setF] = useState({ full_name: "", email: "", employee_id: "", employment: "full_time" as Employment, rank: "", password: "", require_change: true });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ email: string; temp_password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const set = (k: keyof typeof f, v: string | boolean) => setF((s) => ({ ...s, [k]: v }));

  function generate() {
    const c = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    const b = crypto.getRandomValues(new Uint8Array(10));
    set("password", Array.from(b, (x) => c[x % c.length]).join("") + "#7"); setShow(true);
  }

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr("");
    if (f.password.length < 8) return setErr("Password must be at least 8 characters.");
    setBusy(true);
    const { error } = await supabase.rpc("create_faculty_account", {
      p_email: f.email, p_password: f.password, p_full_name: f.full_name, p_employee_id: f.employee_id,
      p_employment: f.employment, p_rank: f.rank || null, p_require_change: f.require_change,
    });
    setBusy(false);
    if (error) return setErr(error.message);
    setDone({ email: f.email.trim().toLowerCase(), temp_password: f.password });
    onCreated();
  }

  async function copy() {
    await navigator.clipboard.writeText(`Email: ${done!.email}\nPassword: ${done!.temp_password}`);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  if (done) return (
    <Modal title="Faculty account created" onClose={onClose}>
      <div className="space-y-4">
        <Banner tone="green" title={`${f.full_name} can now sign in.`}>Share these credentials privately.{f.require_change ? " The faculty member will be asked to set a new password on first sign-in." : ""}</Banner>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
          <p><span className="text-slate-500">Email:</span> <b className="text-ink">{done.email}</b></p>
          <p className="mt-1"><span className="text-slate-500">Password:</span> <code className="rounded bg-white px-1.5 py-0.5 font-mono text-ink">{done.temp_password}</code></p>
        </div>
        <div className="flex justify-end gap-2"><Button onClick={copy}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copied ? "Copied" : "Copy credentials"}</Button><Button variant="primary" onClick={onClose}>Done</Button></div>
      </div>
    </Modal>
  );

  return (
    <Modal title="Add faculty account" onClose={onClose} wide>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Full name"><input className="input" value={f.full_name} onChange={(e) => set("full_name", e.target.value)} placeholder="e.g. Prof. Juan A. Dela Cruz" required /></Field></div>
        <Field label="Institutional email"><input className="input" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="name@nwssu.edu.ph" required /></Field>
        <Field label="Employee ID"><input className="input" value={f.employee_id} onChange={(e) => set("employee_id", e.target.value)} placeholder="e.g. FAC-2026-014" required /></Field>
        <Field label="Employment type"><select className="input" value={f.employment} onChange={(e) => set("employment", e.target.value)}><option value="full_time">Full-Time</option><option value="part_time">Part-Time</option></select></Field>
        <Field label="Rank / position (optional)"><input className="input" value={f.rank} onChange={(e) => set("rank", e.target.value)} placeholder="e.g. Instructor I" /></Field>
        <div className="sm:col-span-2">
          <Field label="Create password" hint="At least 8 characters. Give it to the faculty member privately.">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input className="input pr-10" type={show ? "text" : "password"} autoComplete="new-password" value={f.password} onChange={(e) => set("password", e.target.value)} placeholder="Create a password" required minLength={8} />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
              </div>
              <Button type="button" onClick={generate}><Wand2 className="h-4 w-4" />Generate</Button>
            </div>
          </Field>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-600 sm:col-span-2"><input type="checkbox" checked={f.require_change} onChange={(e) => set("require_change", e.target.checked)} />Ask the faculty member to change this password on first sign-in</label>
        <div className="sm:col-span-2"><ErrorNote message={err} /></div>
        <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary" loading={busy}>Create account</Button></div>
      </form>
    </Modal>
  );
}
