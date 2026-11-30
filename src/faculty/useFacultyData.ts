import { useAuth } from "../auth/AuthProvider";
import { useAsync, useCurrentTerm } from "../shared/lib/hooks";
import { fetchAssignments, studentCount } from "../shared/lib/queries";
import type { Assignment } from "../shared/types";

/** Current term + the signed-in faculty member's teaching load. */
export function useMyLoad() {
  const { profile } = useAuth();
  const term = useCurrentTerm();
  const load = useAsync<Assignment[]>(async () => {
    if (!term.data || !profile) return [];
    return fetchAssignments(term.data.id, profile.id);
  }, [term.data?.id, profile?.id]);

  const assignments = load.data ?? [];
  const subjects = [...new Set(assignments.map((a) => a.subject.code))];
  const pending = assignments.filter((a) => a.final_status === "draft");
  return {
    term: term.data ?? null,
    assignments,
    subjects,
    pending,
    totalStudents: assignments.reduce((n, a) => n + studentCount(a), 0),
    loading: term.loading || load.loading,
    error: term.error || load.error,
    reload: load.reload,
  };
}
