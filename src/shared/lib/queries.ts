import { must, supabase } from "./supabase";
import type { Assignment } from "../types";

const ASSIGNMENT_SELECT = "*, subject:subjects(*), section:sections(*, enrollments(count))";

export async function fetchAssignments(termId: string, facultyId?: string) {
  let q = supabase.from("class_assignments").select(ASSIGNMENT_SELECT).eq("term_id", termId).order("start_time");
  if (facultyId) q = q.eq("faculty_id", facultyId);
  return must(await q) as unknown as Assignment[];
}

export const studentCount = (a: Assignment) => a.section.enrollments?.[0]?.count ?? 0;
