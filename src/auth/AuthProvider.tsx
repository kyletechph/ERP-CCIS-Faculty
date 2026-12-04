import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../shared/lib/supabase";
import type { Profile } from "../shared/types";

interface AuthCtx {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}
const Ctx = createContext<AuthCtx | null>(null);
export const useAuth = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); return; }
    const { data, error } = await supabase.from("profiles").select("*").eq("id", s.user.id).maybeSingle();
    if (error) return;
    const p = (data as Profile | null) ?? null;
    if (p && !p.is_active) {
      await supabase.auth.signOut();
      setSession(null);
      setProfile(null);
      return;
    }
    setProfile(p);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => {
      setSession(s);
      // defer to avoid deadlocking the auth callback
      setTimeout(() => loadProfile(s), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    let email = identifier.trim();
    if (!email.includes("@")) {
      const { data } = await supabase.rpc("resolve_login_email", { identifier: email });
      if (!data) throw new Error("Invalid credentials. Please check your Employee ID / email and password.");
      email = data as string;
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error("Invalid credentials. Please check your Employee ID / email and password.");

    const { data: p } = await supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
    if (!p || !(p as Profile).is_active) {
      await supabase.auth.signOut();
      throw new Error("This account is not active. Please contact the CCIS department secretary.");
    }
    setProfile(p as Profile);
  }, []);

  const signOut = useCallback(async () => { await supabase.auth.signOut(); setProfile(null); }, []);
  const refreshProfile = useCallback(async () => loadProfile(session), [loadProfile, session]);

  const value = useMemo(() => ({ session, profile, loading, signIn, signOut, refreshProfile }),
    [session, profile, loading, signIn, signOut, refreshProfile]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
