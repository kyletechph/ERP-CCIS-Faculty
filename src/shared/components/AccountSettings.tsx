import { useRef, useState, type FormEvent } from "react";
import { Camera } from "lucide-react";
import { useAuth } from "../../auth/AuthProvider";
import { supabase } from "../lib/supabase";
import { employmentLabel } from "../lib/format";
import { Avatar, Button, Card, ErrorNote, Field, PageHeader } from "./ui";

export default function AccountSettings({ crumb }: { crumb: string }) {
  const { profile, refreshProfile } = useAuth();
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState("");
  const file = useRef<HTMLInputElement>(null);
  if (!profile) return null;

  async function saveProfile(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const { error } = await supabase.from("profiles").update({ phone: phone.trim() || null }).eq("id", profile!.id);
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    await refreshProfile(); setMsg({ ok: true, text: "Profile saved." });
  }

  async function uploadAvatar(f: File) {
    if (!f.type.startsWith("image/") || f.size > 2 * 1024 * 1024) return setMsg({ ok: false, text: "Choose an image under 2 MB." });
    setBusy(true); setMsg(null);
    const prevUrl = profile!.avatar_url;
    const path = `${profile!.id}/avatar-${Date.now()}.${f.name.split(".").pop()}`;
    const up = await supabase.storage.from("avatars").upload(path, f, { upsert: true });
    if (up.error) { setBusy(false); return setMsg({ ok: false, text: up.error.message }); }
    const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
    const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", profile!.id);
    if (!error && prevUrl) {
      const marker = "/storage/v1/object/public/avatars/";
      const idx = prevUrl.indexOf(marker);
      if (idx >= 0) await supabase.storage.from("avatars").remove([decodeURIComponent(prevUrl.slice(idx + marker.length))]);
    }
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    await refreshProfile(); setMsg({ ok: true, text: "Photo updated." });
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault(); setMsg(null);
    if (pw.length < 8) return setMsg({ ok: false, text: "Password must be at least 8 characters." });
    if (pw !== pw2) return setMsg({ ok: false, text: "Passwords do not match." });
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    setPw(""); setPw2(""); setMsg({ ok: true, text: "Password updated." });
  }

  return (
    <div className="max-w-3xl">
      <PageHeader crumbs={[crumb, "Account Settings"]} title="Account Settings" subtitle="Manage your profile and sign-in details." />
      {msg && <div className="mb-4">{msg.ok ? <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg.text}</div> : <ErrorNote message={msg.text} />}</div>}

      <Card className="mb-5 p-6">
        <div className="mb-5 flex items-center gap-4">
          <div className="relative">
            <Avatar name={profile.full_name} url={profile.avatar_url} size={64} />
            <button onClick={() => file.current?.click()} aria-label="Change photo" className="absolute -bottom-1 -right-1 rounded-full border border-slate-200 bg-white p-1.5 text-slate-600 shadow-sm hover:bg-slate-50"><Camera className="h-3.5 w-3.5" /></button>
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && uploadAvatar(e.target.files[0])} />
          </div>
          <div><p className="font-semibold text-ink">{profile.full_name}</p><p className="text-sm text-slate-500">{profile.rank ?? (profile.role === "secretary" ? "Department Secretary" : "Faculty")} · {employmentLabel(profile.employment)}</p></div>
        </div>
        <form onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name"><input className="input" value={profile.full_name} disabled /></Field>
          <Field label="Employee ID"><input className="input" value={profile.employee_id ?? ""} disabled /></Field>
          <Field label="Institutional email"><input className="input" value={profile.email} disabled /></Field>
          <Field label="Contact number"><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+63 9xx xxx xxxx" /></Field>
          <p className="text-xs text-slate-400 sm:col-span-2">Name, ID, email and employment type are managed by the CCIS department office.</p>
          <div className="sm:col-span-2"><Button type="submit" variant="primary" loading={busy}>Save changes</Button></div>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="mb-4 font-semibold text-ink">Change password</h2>
        <form onSubmit={changePassword} className="grid gap-4 sm:grid-cols-2">
          <Field label="New password"><input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Field label="Confirm new password"><input className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></Field>
          <div className="sm:col-span-2"><Button type="submit" loading={busy}>Update password</Button></div>
        </form>
      </Card>
    </div>
  );
}
