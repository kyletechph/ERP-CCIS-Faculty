import { useCallback, useEffect, useState } from "react";
import { must, supabase } from "./supabase";
import type { Term } from "../types";

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    fn()
      .then((data) => live && setState({ data, loading: false }))
      .catch((e) => live && setState({ error: e?.message ?? String(e), loading: false }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

export function useCurrentTerm() {
  return useAsync<Term | null>(async () =>
    must(await supabase.from("terms").select("*").eq("is_current", true).maybeSingle()), []);
}
