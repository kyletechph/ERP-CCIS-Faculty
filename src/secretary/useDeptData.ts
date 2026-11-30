import { useAsync, useCurrentTerm } from "../shared/lib/hooks";
import { must, supabase } from "../shared/lib/supabase";
import { fetchAssignments, studentCount } from "../shared/lib/queries";
import { iso } from "../shared/lib/format";
import type { Assignment, Profile, RequestRow } from "../shared/types";

export type GradeState = "none" | "verified" | "pending" | "overdue";

export function useDeptData() {
  const term = useCurrentTerm();
  const faculty = useAsync<Profile[]>(async () =>
    must(await supabase.from("profiles").select("*").eq("role", "faculty").order("full_name")) as Profile[], []);
  const assignments = useAsync<Assignment[]>(async () => (term.data ? fetchAssignments(term.data.id) : []), [term.data?.id]);
  const notices = useAsync<RequestRow[]>(async () =>
    must(await supabase.from("requests").select("*, faculty:profiles!requests_faculty_id_fkey(full_name, employment), assignment:class_assignments(start_time,end_time,room, subject:subjects(*), section:sections(*))").in("status", ["pending", "acknowledged"]).order("created_at", { ascending: false }).limit(20)) as unknown as RequestRow[], []);

  const byFaculty = (id: string) => (assignments.data ?? []).filter((a) => a.faculty_id === id);
  const gradeState = (id: string): GradeState => {
    const list = byFaculty(id);
    if (!list.length) return "none";
    if (list.every((a) => a.final_status === "submitted")) return "verified";
    const dl = term.data?.grade_deadline;
    return dl && dl < iso(new Date()) ? "overdue" : "pending";
  };
  const studentsOf = (id: string) => byFaculty(id).reduce((n, a) => n + studentCount(a), 0);

  return {
    term: term.data ?? null, faculty: faculty.data ?? [], assignments: assignments.data ?? [], notices: notices.data ?? [],
    loading: term.loading || faculty.loading || assignments.loading, error: term.error || faculty.error || assignments.error,
    reload: () => { term.reload(); faculty.reload(); assignments.reload(); notices.reload(); },
    reloadNotices: notices.reload, byFaculty, gradeState, studentsOf,
  };
}

export const GRADE_BADGE: Record<GradeState, { tone: "green" | "amber" | "red" | "slate"; label: string }> = {
  verified: { tone: "green", label: "Submitted & Verified" }, pending: { tone: "amber", label: "Pending Draft" },
  overdue: { tone: "red", label: "Overdue" }, none: { tone: "slate", label: "No teaching load" },
};
