import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, MailCheck } from "lucide-react";
import { supabase } from "../shared/lib/supabase";
import { Button, ErrorNote, Field } from "../shared/components/ui";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/change-password` });
    setBusy(false);
    if (error) setErr(error.message); else setSent(true);
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-canvas p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        {sent ? (
          <div className="text-center">
            <MailCheck className="mx-auto h-10 w-10 text-emerald-600" />
            <h1 className="mt-3 text-xl font-semibold text-ink">Check your email</h1>
            <p className="mt-2 text-sm text-slate-500">If an account exists for {email}, a reset link is on its way.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <h1 className="text-xl font-semibold text-ink">Reset your password</h1>
            <p className="text-sm text-slate-500">Enter your institutional email and we’ll send you a reset link.</p>
            <Field label="Email"><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
            <ErrorNote message={err} />
            <Button type="submit" variant="primary" loading={busy} className="w-full py-2.5">Send reset link</Button>
          </form>
        )}
        <Link to="/login" className="mt-6 flex items-center justify-center gap-1 text-xs font-medium text-brand-600 hover:underline"><ArrowLeft className="h-3.5 w-3.5" />Back to sign in</Link>
      </div>
    </div>
  );
}
