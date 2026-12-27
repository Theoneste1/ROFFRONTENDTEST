/**
 * Presentation helpers shared by the student pages. Colours and shapes come
 * from the original static pages (status badges, course accents).
 */
import type { CourseCode, StudentDisplayStatus } from "@/lib/api/types";

/** Badge colours per backend `displayStatus` (same palette as the original badges). */
const STATUS_BADGE: Record<StudentDisplayStatus, string> = {
  "Not Started": "bg-gray-100 text-gray-600",
  Submitted: "bg-green-100 text-green-600",
  "Pending Review": "bg-orange-100 text-orange-500",
  "Resubmission Requested": "bg-red-100 text-red-500",
  Reviewed: "bg-blue-100 text-blue-600",
};

export const STUDENT_STATUSES = Object.keys(STATUS_BADGE) as StudentDisplayStatus[];

export function StatusBadge({ status, className = "" }: { status: StudentDisplayStatus; className?: string }) {
  return (
    <span className={`inline-block px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${STATUS_BADGE[status] ?? "bg-gray-100 text-gray-600"} ${className}`}>
      {status}
    </span>
  );
}

/**
 * Per-course accent (symbol + colours). Every course uses the ROF blues (owner 2026-12-27: "use ROF colors"), each its
 * own mix of the brand shades so the topics stay easy to tell apart; white text stays readable on every shade.
 */
export const COURSE_STYLE: Record<CourseCode, { symbol: string; chip: string; button: string; banner: string }> = {
  ALGEBRA: { symbol: "∑", chip: "bg-brand-50 text-brand-700", button: "bg-brand-900 hover:bg-brand-800", banner: "from-brand-700 via-brand-600 to-brand-500" },
  GEOMETRY: { symbol: "△", chip: "bg-brand-50 text-brand-700", button: "bg-brand-900 hover:bg-brand-800", banner: "from-brand-900 via-brand-700 to-brand-600" },
  NUMBER_THEORY: { symbol: "#", chip: "bg-brand-50 text-brand-700", button: "bg-brand-900 hover:bg-brand-800", banner: "from-brand-600 via-brand-500 to-brand-700" },
  COMBINATORICS: { symbol: "☍", chip: "bg-brand-50 text-brand-700", button: "bg-brand-900 hover:bg-brand-800", banner: "from-brand-500 via-brand-600 to-brand-800" },
};

export function courseStyle(code: string) {
  return COURSE_STYLE[code as CourseCode] ?? COURSE_STYLE.ALGEBRA;
}

/** The student's Olympiad level ("Middle level"): divisions are managed by administrators, so no grade range is assumed. */
export function divisionLabel(division: { code: string; name: string } | null | undefined): string {
  if (!division) return "";
  return `${division.name} level`;
}
