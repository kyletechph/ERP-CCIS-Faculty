import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { CircleHelp, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { homeFor } from "./ProtectedRoute";
import { Button, ErrorNote, Field } from "../shared/components/ui";
import { isConfigured } from "../shared/lib/supabase";

export default function LoginPage() {
  const { signIn, profile, session } = useAuth();
  const nav = useNavigate();
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (session && profile) return <Navigate to={profile.must_change_password ? "/change-password" : homeFor(profile.role)} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try { await signIn(id, pw); nav("/", { replace: true }); }
    catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <div className="flex min-h-full flex-col bg-canvas">
      <header className="flex items-center justify-between px-8 py-5">
        <div className="flex items-center gap-3">
          <img src="/ccis-logo.png" alt="NWSSU CCIS" className="h-10 w-10 rounded-md" />
          <div className="leading-tight"><p className="text-sm font-semibold text-ink">NWSSU CCIS</p><p className="text-[11px] text-slate-500">EduFlow Academic System</p></div>
        </div>
        <a href="mailto:ccis@nwssu.edu.ph" className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-brand-600"><CircleHelp className="h-4 w-4" />Need help? Contact CCIS support</a>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md">
          <form onSubmit={submit} className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
            <img src="/ccis-logo.png" alt="" className="mx-auto h-14 w-14 rounded-xl" />
            <h1 className="mt-4 text-center text-2xl font-semibold text-ink">Welcome to EduFlow</h1>
            <p className="mt-1 text-center text-sm text-slate-500">One secure workspace for your academic day.</p>

            <div className="mt-6 space-y-4">
              {!isConfigured && <ErrorNote message="Supabase is not configured. Copy .env.example to .env and add your project URL and anon key." />}
              <Field label="Email / Employee ID">
                <input className="input" autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} placeholder="name@nwssu.edu.ph" required />
              </Field>
              <Field label="Password">
                <div className="relative">
                  <input className="input pr-10" type={show ? "text" : "password"} autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required />
                  <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600">
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>
              <div className="text-right"><Link to="/forgot-password" className="text-xs font-medium text-brand-600 hover:underline">Forgot password?</Link></div>
              <ErrorNote message={err} />
              <Button type="submit" variant="primary" loading={busy} className="w-full py-2.5">Sign In</Button>
            </div>

            {/* No "Create an account" link: faculty accounts are issued by the department secretary. */}
            <p className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
              Faculty accounts are created by the CCIS department secretary.
            </p>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500"><ShieldCheck className="h-4 w-4" />Institutional access. Protected by design.</p>
          </form>
          <p className="mt-5 text-center text-xs text-slate-400">College of Computing and Information Sciences</p>
        </div>
      </main>

      <footer className="flex justify-between px-8 py-4 text-[11px] text-slate-400">
        <span>NWSSU – College of Computing and Information Sciences</span>
        <span>Privacy policy · Terms of use · © {new Date().getFullYear()} EduFlow</span>
      </footer>
    </div>
  );
}
