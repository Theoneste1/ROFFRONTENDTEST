/**
 * Teacher endpoints (`/teacher/students`, backend src/teachers/*). Every route
 * is limited by the backend to STUDENT accounts of the schools an
 * Administrator assigned to the teacher (any other student → 404).
 *
 * - list       students.viewScoped (Teacher default): name, username, grade, division, school
 * - profile    students.viewProfile (Administrator-granted): + account and enrolment status
 * (Teacher course homework — progress and submitting for a student — was removed, owner 2026-12-02.)
 *
 * Never returned: e-mail, phone, home location, grades, marks, feedback.
 */
import { api, type QueryValue } from "./client";
import type { DivisionRef, GradeLevel, Page } from "./types";

export interface TeacherStudent {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  /** The profile picture (newer backends; GET /users/:id/avatar decides who sees it). */
  avatarUrl?: string | null;
  gradeLevel: GradeLevel | null;
  division: DivisionRef | null;
  school: { id: string; name: string; location: string } | null;
  /** Backends with teacherStudentAccess: how you see the student, and what your permissions let you do for them. */
  access?: { school: boolean; assigned: boolean };
  can?: { viewProfile: boolean };
}

/** GET /teacher/students/summary (teacherStudentAccess). Pending students are a number only. */
export interface TeacherStudentsSummary { schools: number; students: number; viaSchool: number; viaAssignment: number; pendingVerification: number }

export interface TeacherStudentProfile extends TeacherStudent {
  account: { isActive: boolean; isApproved: boolean; activated: boolean; registeredAt: string; lastLoginAt: string | null };
  currentEnrolment: { status: string; gradeLevel: GradeLevel | null; academicYear: { id: string; name: string } } | null;
}

export interface TeacherStudentFilters {
  q?: string;
  gradeLevel?: GradeLevel;
  schoolId?: string;
  /** teacherStudentAccess: SCHOOL (verified students of your schools) or ASSIGNED (assigned to you). */
  access?: "SCHOOL" | "ASSIGNED";
  page?: number;
  limit?: number;
  [key: string]: QueryValue;
}

/** GET /teacher/schools (primaryTeacher): your schools and whether you are the primary teacher (main contact). */
export interface TeacherOwnSchool {
  assignmentId: string;
  role: "PRIMARY" | "SECONDARY";
  since: string;
  school: { id: string; code: string | null; name: string; location: string; district: string | null; sector: string | null };
}

export const teacherApi = {
  schools: () => api<TeacherOwnSchool[]>("/teacher/schools"),
  students: (filters: TeacherStudentFilters = {}) => api<Page<TeacherStudent>>("/teacher/students", { query: filters }),
  summary: () => api<TeacherStudentsSummary>("/teacher/students/summary"),
  profile: (studentId: string) => api<TeacherStudentProfile>(`/teacher/students/${studentId}`),
};
