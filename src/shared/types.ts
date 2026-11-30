export type Role = "faculty" | "secretary";
export type Employment = "full_time" | "part_time";
export type GradeStatus = "draft" | "submitted";
export type RequestStatus = "pending" | "acknowledged" | "resolved" | "rejected";
export type RequestType = "absence" | "schedule_change" | "room_change" | "other";
export type EventType = "grade_deadline" | "holiday" | "exam" | "administrative";

export interface Profile {
  id: string;
  employee_id: string | null;
  full_name: string;
  email: string;
  role: Role;
  employment: Employment;
  rank: string | null;
  department: string;
  phone: string | null;
  avatar_url: string | null;
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
}
export interface Term { id: string; academic_year: string; semester: string; is_current: boolean; grade_deadline: string | null }
export interface Subject { id: string; code: string; title: string }
export interface Section { id: string; name: string; program: string; year_level: number }
export interface Assignment {
  id: string; term_id: string; faculty_id: string; days: number[];
  start_time: string; end_time: string; room: string; final_status: GradeStatus;
  subject: Subject; section: Section & { enrollments?: { count: number }[] };
}
export interface Student { id: string; student_no: string; full_name: string; program: string; year_level: number }
export interface GradeRow {
  id: string; assignment_id: string; student_id: string;
  midterm: number | null; final: number | null; status: GradeStatus; updated_at: string; student: Student;
}
export interface CalendarEvent {
  id: string; title: string; description: string | null; event_date: string;
  due_time: string | null; type: EventType; faculty_id: string | null;
}
export interface RequestRow {
  id: string; faculty_id: string; assignment_id: string | null; type: RequestType; subject: string;
  message: string; status: RequestStatus; acknowledged_by: string | null; acknowledged_at: string | null;
  section_notified_at: string | null; created_at: string;
  faculty?: Pick<Profile, "full_name" | "employment">;
  assignment?: { subject: Subject; section: Section; start_time: string; end_time: string; room: string } | null;
}
export interface NotificationRow { id: string; title: string; body: string | null; is_read: boolean; created_at: string }
