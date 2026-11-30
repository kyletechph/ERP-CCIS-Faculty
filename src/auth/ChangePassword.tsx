import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { KeyRound } from "lucide-react";
import { supabase } from "../shared/lib/supabase";
import { useAuth } from "./AuthProvider";
import { homeFor } from "./ProtectedRoute";
import { Button, ErrorNote, Field } from "../shared/components/ui";

/** Shown on first login (temporary password from the secretary) and after a password-reset email. */
export default function ChangePassword() {
  const { session, profile, refreshProfile, signOut } = useAuth();
  const nav = useNavigate();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (!session) return <Navigate to="/login" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    if (pw.length < 8) return setErr("Use at least 8 characters.");
    if (pw !== pw2) return setErr("Passwords do not match.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) { setErr(error.message); setBusy(false); return; }
    if (profile?.must_change_password) await supabase.from("profiles").update({ must_change_password: false }).eq("id", profile.id);
    await refreshProfile();
    nav(profile ? homeFor(profile.role) : "/", { replace: true });
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-canvas p-4">
      <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><KeyRound className="h-6 w-6" /></div>
        <h1 className="text-center text-xl font-semibold text-ink">Set your new password</h1>
        <p className="text-center text-sm text-slate-500">
          {profile?.must_change_password ? "Your account was created by the department secretary. Choose a personal password to continue." : "Choose a new password for your account."}
        </p>
        <Field label="New password" hint="At least 8 characters."><input className="input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></Field>
        <Field label="Confirm new password"><input className="input" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required /></Field>
        <ErrorNote message={err} />
        <Button type="submit" variant="primary" loading={busy} className="w-full py-2.5">Save password</Button>
        <button type="button" onClick={signOut} className="w-full text-center text-xs text-slate-400 hover:text-slate-600">Sign out</button>
      </form>
    </div>
  );
}
