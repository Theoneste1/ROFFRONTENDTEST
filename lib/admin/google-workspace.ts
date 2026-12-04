/**
 * Google Workspace integration (2027-01): who sees the pages, and the plain-language labels the pages show. Pure.
 */
import { hasFeature, type BackendDetection } from "../api/capabilities";
import type { ColumnGroup, PaperCopyStatus, SheetStatus, StudentChangeKind, SyncOutcome } from "../api/google-workspace";

/** The Google Workspace page: Super Administrators only, with a backend advertising googleWorkspace. */
export function googleWorkspaceNavVisible(detection: BackendDetection | null | undefined, role: string | null | undefined): boolean {
  return role === "SUPER_ADMIN" && hasFeature(detection, "googleWorkspace");
}

/** The student change requests queue: Administrators and Super Administrators, with the feature. */
export function studentRequestsNavVisible(detection: BackendDetection | null | undefined, role: string | null | undefined): boolean {
  return (role === "ADMIN" || role === "SUPER_ADMIN") && hasFeature(detection, "googleWorkspace");
}

export const SHEET_STATUS: Record<SheetStatus, { label: string; tone: "green" | "amber" | "red" | "gray" }> = {
  GENERATING: { label: "Generating", tone: "amber" },
  ACTIVE: { label: "Active", tone: "green" },
  FAILED: { label: "Failed", tone: "red" },
  PAUSED: { label: "Paused", tone: "gray" },
  DISCONNECTED: { label: "Disconnected", tone: "gray" },
};

export const GROUP_LABEL: Record<ColumnGroup, { label: string; effect: string }> = {
  IDENTITY: { label: "Student details", effect: "name, school, level, gender — proposals for an Administrator" },
  MARKS: { label: "Question marks", effect: "Q1 … Qn — change requests for a Head Coach or Administrator" },
  CAMP: { label: "Camp selection", effect: "camp status and selection remarks — saved in the LMS" },
  REMARKS: { label: "Remarks", effect: "administrative remarks — saved in the LMS" },
};
export const GROUPS: ColumnGroup[] = ["IDENTITY", "MARKS", "CAMP", "REMARKS"];

export const PAPER_STATUS: Record<PaperCopyStatus, string> = {
  PENDING: "Waiting", COPYING: "Copying", COPIED: "In Drive", FAILED: "Failed", SKIPPED: "Not copied", SUPERSEDED: "Older version",
};

export const OUTCOME_LABEL: Record<SyncOutcome, string> = {
  PENDING: "Being handled", APPLIED: "Saved", PROPOSED: "Awaiting approval", REJECTED: "Refused", REVERTED: "Undone",
  CONFLICT: "Conflict", FAILED: "Failed — will retry", RESOLVED: "Resolved",
};

export const KIND_LABEL: Record<StudentChangeKind, string> = {
  NAME: "Name", SCHOOL: "School", LEVEL: "Level", GENDER: "Gender", NEW_STUDENT: "New student",
};

/** "A → B" for a student change request, in words (values the request carries). */
export function describeStudentChange(kind: StudentChangeKind, current: Record<string, unknown>, proposed: Record<string, unknown>): string {
  const s = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v));
  switch (kind) {
    case "NAME": return `${s(current.firstName)} ${s(current.lastName)} → ${s(proposed.firstName)} ${s(proposed.lastName)}`;
    case "SCHOOL": return `${s(current.schoolName)}${current.schoolCode ? ` (${s(current.schoolCode)})` : ""} → ${s(proposed.schoolName)}${proposed.schoolCode ? ` (${s(proposed.schoolCode)})` : ""}`;
    case "LEVEL": return `${s(current.gradeLevel)} → ${s(proposed.gradeLevel)}`;
    case "GENDER": return `${s(current.gender)} → ${s(proposed.gender)}`;
    case "NEW_STUDENT": return `${s(proposed.firstName)} ${s(proposed.lastName)}, ${s(proposed.gradeLevel)}, ${s(proposed.schoolName)}${proposed.gender ? `, ${s(proposed.gender)}` : ""}`;
  }
}

/** Validation of the connect form (the backend checks again). */
export function connectProblems(v: { sharedDriveId: string; folderTemplate: string }): string | null {
  if (v.sharedDriveId.trim().length < 5) return "Paste the Shared Drive id (the last part of its Drive address).";
  if (v.folderTemplate.trim() && !v.folderTemplate.split("/").some((x) => x.trim())) return "The folder template needs at least one folder name.";
  return null;
}

/** Validation of a new spreadsheet. */
export function newSheetProblems(v: { testId: string; year: string; round: string }): string | null {
  if (!v.testId) return "Choose the examination.";
  const y = Number(v.year);
  if (!Number.isInteger(y) || y < 2020 || y > 2100) return "Enter the year (for example 2026).";
  if (!v.round.trim()) return "Enter the examination round (for example Round 3).";
  return null;
}

/** Validation of a collaborator. */
export function collaboratorProblems(v: { email: string; role: string; groups: ColumnGroup[] }): string | null {
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(v.email.trim())) return "Enter the person's Google account e-mail.";
  if (v.role === "EDITOR" && v.groups.length === 0) return "Choose at least one column group this editor may change (or make them a Viewer).";
  return null;
}

const COLUMN_NAMES: Record<string, string> = {
  rowId: "Row ID", studentId: "Student ID", studentName: "Student name", schoolCode: "School code", schoolName: "School name",
  level: "Level", gender: "Gender", olympiadLevel: "Olympiad level", programme: "Programme", examination: "Examination",
  round: "Examination round", total: "Total marks", maxTotal: "Maximum marks", markingStatus: "Marking status", paperLink: "Paper link",
  campStatus: "Camp status", selectionRemarks: "Selection remarks", selectionDate: "Selection date", remarks: "Remarks",
  lastUpdated: "Last updated", syncStatus: "Sync status", row: "New row",
};

/** The spreadsheet column a change was made in, as its header reads ("q2" → "Q2"). */
export function columnName(key: string): string {
  const q = /^q(\d+)$/.exec(key);
  return q ? `Q${q[1]}` : COLUMN_NAMES[key] ?? key;
}

/** Who a change is about: the student, "New row" for a row typed without an id, "—" otherwise. */
export function changeSubject(c: { student: string | null; group: string }): string {
  return c.student ?? (c.group === "NEW_ROW" ? "New row" : "—");
}

/** A server message followed by our own sentence, without a doubled full stop. */
export const sentence = (text: string | null | undefined) => (text ?? "").trim().replace(/[.\s]+$/, "");
