/**
 * Custom reports (capability customReports, owner 2026-11-22). An Administrator (reports.build) builds a report — a
 * name, a source (students, coaches, teachers, every user), the columns in order, filters and a sort — previews it on
 * live data, saves it, runs it again later and exports it to CSV or Excel. A report is shared with chosen users or
 * roles at independent levels: View, Download, Edit ("All" = the three). The backend enforces every level and keeps
 * each viewer to the rows they may see (a coach: their students; a teacher: their school's); sensitive fields (phones,
 * family contacts, date of birth) are never offered. Pure helpers tested in tests/custom-reports.test.mjs.
 */
import { LIST_PAGE_SIZE } from "@/lib/list-page-size";
import { api, apiBlob, type DownloadedFile } from "../api/client";
import type { Page, Permission, Role } from "../api/types";
import { hasFeature, type BackendDetection } from "../api/capabilities";

export type FieldType = "text" | "enum" | "date" | "boolean" | "list" | "number";
export type FilterOp = "eq" | "neq" | "in" | "contains" | "gte" | "lte" | "isEmpty" | "isNotEmpty";

export interface ReportField {
  key: string;
  label: string;
  type: FieldType;
  values: string[] | null;
  filterable: boolean;
  sortable: boolean;
  /** Personal data (newer backends): only Administrators are offered it (bank details: the Super Admin only). */
  protected?: boolean;
}
/** The data groups of the builder's "Data" picker (newer backends send `group`). */
export const SOURCE_GROUPS = ["People", "Schools", "Learning", "Applications", "Camps", "Administration"] as const;

/** Plain words for coded filter choices (owner 2026-12-25, December Camp: the table shows the same words). */
export const VALUE_LABEL: Record<string, string> = {
  PENDING: "No answer yet", ATTENDING: "Coming", DECLINED: "Not coming",
  ASSIGNED: "Selected, not sent", QUEUED: "Being sent", PUBLISHED: "Sent",
};
export interface ReportSource {
  key: string;
  label: string;
  fields: ReportField[];
  group?: (typeof SOURCE_GROUPS)[number];
  /** Only the Super Admin may use it (e.g. banking information). */
  superAdminOnly?: boolean;
}
export interface ReportCatalogue {
  sources: ReportSource[];
  operators: FilterOp[];
}

export interface ReportFilter {
  field: string;
  op: FilterOp;
  value?: unknown;
}
export interface ReportSort {
  field: string;
  dir: "asc" | "desc";
}
export interface ReportDefinition {
  source: string;
  columns: string[];
  filters: ReportFilter[];
  sort: ReportSort[];
}
export interface ReportLevels {
  view: boolean;
  download: boolean;
  edit: boolean;
  /** The creator or a builder: share, delete. */
  manage: boolean;
}
export interface CustomReport extends ReportDefinition {
  id: string;
  name: string;
  description: string | null;
  createdBy: { id: string; firstName: string; lastName: string; username: string } | null;
  createdAt: string;
  updatedAt: string;
  myAccess: ReportLevels;
  /** A template every Administrator may start from (newer backends); only the Super Admin changes it. */
  isTemplate?: boolean;
}
export interface ReportPage {
  report?: { id: string; name: string };
  /** `type`: newer backends say each column's type (codes then show as words, dates in Kigali time). */
  columns: Array<{ key: string; label: string; type?: FieldType }>;
  rows: Array<Array<string | number | boolean | null>>;
  meta: Page<unknown>["meta"];
}
/** ACTIVE: gives access; EXPIRED: its end date passed; REVOKED: taken away (both kept as history). */
export type GrantState = "ACTIVE" | "EXPIRED" | "REVOKED";
export interface ReportGrant {
  id?: string;
  role: Role | null;
  user: { id: string; firstName: string; lastName: string; username: string; role: Role } | null;
  /** A school: its teachers with an active assignment (newer backends). */
  school?: { id: string; name: string; code: string | null } | null;
  canView: boolean;
  canDownload: boolean;
  canEdit: boolean;
  /** After this moment the grant gives nothing (ISO); null: no end. */
  expiresAt?: string | null;
  revokedAt?: string | null;
  /** Newer backends; absent: ACTIVE. */
  state?: GrantState;
}
export interface GrantInput {
  userId?: string;
  role?: Role;
  schoolId?: string;
  expiresAt?: string | null;
  canView: boolean;
  canDownload: boolean;
  canEdit: boolean;
}
export interface ReportGrantsView {
  report: { id: string; name: string; source?: string };
  grants: ReportGrant[];
}

/** `GET /reports/:id/summary`: the row count and the counts by the source's summary fields (none for most sources). */
export interface ReportSummaryGroup {
  key: string;
  label: string;
  counts: Array<{ value: string; count: number }>;
}
export interface ReportSummary {
  report: { id: string; name: string };
  total: number;
  groups: ReportSummaryGroup[];
}

export type AccessAction = "REPORT_VIEWED" | "REPORT_EXPORTED" | "REPORT_GRANTS_SET" | "REPORT_GRANT_REVOKED";
export interface AccessLogEntry {
  id: string;
  at: string;
  action: AccessAction | string;
  actor: { id: string; firstName: string; lastName: string; username: string } | null;
  actorRole: string | null;
  format: string | null;
  rows: number | null;
}
export type ExportFormat = "csv" | "xlsx" | "pdf";

export type SaveReportInput = ReportDefinition & { name: string; description?: string; /** The Super Admin only. */ isTemplate?: boolean };

const enc = encodeURIComponent;
export const customReportsApi = {
  catalogue: () => api<ReportCatalogue>("/reports/sources"),
  list: () => api<CustomReport[]>("/reports"),
  get: (id: string) => api<CustomReport>(`/reports/${enc(id)}`),
  create: (input: SaveReportInput) => api<CustomReport>("/reports", { method: "POST", body: input }),
  update: (id: string, input: SaveReportInput) => api<CustomReport>(`/reports/${enc(id)}`, { method: "PUT", body: input }),
  remove: (id: string) => api<{ id: string; deleted: true }>(`/reports/${enc(id)}`, { method: "DELETE" }),
  preview: (d: ReportDefinition, page = 1) => api<ReportPage>("/reports/preview", { method: "POST", body: d, query: { page, limit: LIST_PAGE_SIZE } }),
  previewFor: (id: string, d: ReportDefinition, page = 1) => api<ReportPage>(`/reports/${enc(id)}/preview`, { method: "POST", body: d, query: { page, limit: LIST_PAGE_SIZE } }),
  /** A page of a saved report's rows; `search` (owner 2026-12-26): every word in one of its text fields. */
  run: (id: string, page = 1, search = "") => api<ReportPage>(`/reports/${enc(id)}/run`, { query: { page, limit: LIST_PAGE_SIZE, ...(search.trim() && { search: search.trim().slice(0, 100) }) } }),
  export: (id: string, format: ExportFormat): Promise<DownloadedFile> => apiBlob(`/reports/${enc(id)}/export`, { query: { format } }, `report.${format}`),
  summary: (id: string) => api<ReportSummary>(`/reports/${enc(id)}/summary`),
  accessLog: (id: string) => api<{ report: { id: string; name: string }; entries: AccessLogEntry[] }>(`/reports/${enc(id)}/access-log`),
  grants: (id: string) => api<ReportGrantsView>(`/reports/${enc(id)}/grants`),
  /** How many students a saved report lists today (owner 2027-01-01: inviting them to a camp). */
  students: (id: string) => api<{ report: { id: string; name: string }; students: number }>(`/reports/${enc(id)}/students`),
  /** Invite a saved report's students to a camp: draft invitations (published later in Camp invitations). */
  assignToCamp: (id: string, campId: string, disciplineId?: string) =>
    api<{ report: { id: string; name: string }; listed: number; assigned: number; alreadyInCamp: number; notStudents: number }>(`/reports/${enc(id)}/camp-assignments`, { method: "POST", body: { campId, ...(disciplineId && { disciplineId }) } }),
  setGrants: (id: string, grants: GrantInput[]) => api<ReportGrantsView>(`/reports/${enc(id)}/grants`, { method: "PUT", body: { grants } }),
  revokeGrant: (id: string, grantId: string) => api<ReportGrantsView>(`/reports/${enc(id)}/grants/${enc(grantId)}/revoke`, { method: "POST" }),
};

/** The menu entry: the backend feature, and for builders the known reports.build. */
export function customReportsNavVisible(detection: BackendDetection | null | undefined, known: ReadonlySet<Permission> | readonly Permission[] | null | undefined, needsBuild: boolean): boolean {
  if (!hasFeature(detection, "customReports")) return false;
  if (!needsBuild) return true;
  const list = known ? (Array.isArray(known) ? known : [...(known as ReadonlySet<Permission>)]) : [];
  return list.includes("reports.build");
}

export const OP_LABEL: Record<FilterOp, string> = {
  eq: "is",
  neq: "is not",
  in: "is one of",
  contains: "contains",
  gte: "on or after",
  lte: "on or before",
  isEmpty: "is empty",
  isNotEmpty: "is not empty",
};

/** The conditions offered for a field (the backend accepts these for its type). */
export function opsFor(field: Pick<ReportField, "type" | "key">): FilterOp[] {
  if (field.key === "fullName") return ["contains"];
  if (field.key === "olympiadLevel") return ["eq", "in"];
  if (field.key === "school") return ["contains", "eq", "isEmpty", "isNotEmpty"];
  if (field.key === "province" || field.key === "district") return ["eq", "contains"];
  switch (field.type) {
    case "text":
      return ["contains", "eq", "neq", "isEmpty", "isNotEmpty"];
    case "enum":
      return ["eq", "neq", "in", "isEmpty", "isNotEmpty"];
    case "date":
      return ["gte", "lte", "isEmpty", "isNotEmpty"];
    case "boolean":
      return ["eq"];
    case "list":
      return ["in", "eq", "isEmpty"];
    case "number":
      return ["eq", "gte", "lte", "isEmpty", "isNotEmpty"];
  }
}

/** The value a new filter row starts with: a Yes/No field starts at Yes, so what the dropdown shows is what is saved. */
export function initialValue(field: Pick<ReportField, "type">): unknown {
  return field.type === "boolean" ? true : undefined;
}

export function needsValue(op: FilterOp): boolean {
  return op !== "isEmpty" && op !== "isNotEmpty";
}

/** Problems of a definition before it is sent (empty: fine). The backend checks again. */
export function definitionProblems(d: ReportDefinition, source: ReportSource | undefined): string[] {
  if (!source) return ["Choose what the report lists."];
  const out: string[] = [];
  if (!d.columns.length) out.push("Choose at least one column.");
  if (d.columns.length > 100) out.push("Choose at most 100 columns.");
  for (const f of d.filters) {
    const def = source.fields.find((x) => x.key === f.field);
    if (!def?.filterable) out.push(`${def?.label ?? f.field} cannot be filtered.`);
    else if (needsValue(f.op) && (f.value === undefined || f.value === "" || (Array.isArray(f.value) && f.value.length === 0))) out.push(`Give a value for “${def.label} ${OP_LABEL[f.op]}”.`);
  }
  for (const s of d.sort) if (!source.fields.find((x) => x.key === s.field)?.sortable) out.push(`${s.field} cannot be sorted.`);
  return out;
}

export function saveProblems(name: string): string | undefined {
  const n = name.trim();
  return n.length < 2 || n.length > 120 ? "Give the report a name of 2–120 characters." : undefined;
}

/** "All" = View + Download + Edit; Download or Edit include View. */
export function normaliseLevels(l: { canView: boolean; canDownload: boolean; canEdit: boolean }): { canView: boolean; canDownload: boolean; canEdit: boolean } {
  return { canView: l.canView || l.canDownload || l.canEdit, canDownload: l.canDownload, canEdit: l.canEdit };
}
export function levelsText(l: { canView: boolean; canDownload: boolean; canEdit: boolean }): string {
  const n = normaliseLevels(l);
  if (n.canView && n.canDownload && n.canEdit) return "All";
  return [n.canView && "View", n.canDownload && "Download", n.canEdit && "Edit"].filter(Boolean).join(", ") || "No access";
}

/** The state of a grant (older backends send none: active). */
export function grantState(g: Pick<ReportGrant, "state" | "revokedAt" | "expiresAt">, now: number = Date.now()): GrantState {
  if (g.state) return g.state;
  if (g.revokedAt) return "REVOKED";
  if (g.expiresAt && new Date(g.expiresAt).getTime() <= now) return "EXPIRED";
  return "ACTIVE";
}
export const GRANT_STATE_LABEL: Record<GrantState, string> = { ACTIVE: "Active", EXPIRED: "Expired", REVOKED: "Revoked" };

/** Grants as the PUT body: active grants only (one user, role or school each), levels normalised, no-level entries dropped. */
export function grantInputs(grants: readonly ReportGrant[]): GrantInput[] {
  return grants
    .filter((g) => grantState(g) === "ACTIVE")
    .map((g) => ({
      ...(g.user ? { userId: g.user.id } : g.school ? { schoolId: g.school.id } : { role: g.role as Role }),
      ...(g.expiresAt ? { expiresAt: g.expiresAt } : {}),
      ...normaliseLevels(g),
    }))
    .filter((g) => g.canView || g.canDownload || g.canEdit);
}

/** The access choices of the share dialog. */
export type AccessChoice = "view" | "download" | "edit";
export const ACCESS_CHOICES: Array<{ value: AccessChoice; label: string }> = [
  { value: "view", label: "View only" },
  { value: "download", label: "View and download" },
  { value: "edit", label: "View, download and edit" },
];
export function levelsOf(choice: AccessChoice): { canView: boolean; canDownload: boolean; canEdit: boolean } {
  return { canView: true, canDownload: choice !== "view", canEdit: choice === "edit" };
}
export function choiceOf(l: { canView: boolean; canDownload: boolean; canEdit: boolean }): AccessChoice {
  return l.canEdit ? "edit" : l.canDownload ? "download" : "view";
}

/** "Expires on" a date (YYYY-MM-DD): access ends at the end of that day, Kigali time (UTC+2, no daylight saving). */
export function expiryFromDate(date: string): string | null {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T23:59:59.000+02:00` : null;
}
/** The Kigali date (YYYY-MM-DD) of an expiry, for the date input. */
export function dateOfExpiry(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : new Date(d.getTime() + 2 * 3_600_000).toISOString().slice(0, 10);
}
/** Today in Kigali (YYYY-MM-DD): the earliest "Expires on". */
export function kigaliToday(now: number = Date.now()): string {
  return new Date(now + 2 * 3_600_000).toISOString().slice(0, 10);
}
/** A moment in Kigali time ("28 Nov 2026, 14:05"). */
export function kigaliDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString("en-GB", { timeZone: "Africa/Kigali", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const FORMAT_LABEL: Record<string, string> = { csv: "CSV", xlsx: "Excel", pdf: "PDF" };
/** What an access-log entry says happened. */
export function accessActionLabel(e: Pick<AccessLogEntry, "action" | "format">): string {
  switch (e.action) {
    case "REPORT_VIEWED":
      return "Viewed";
    case "REPORT_EXPORTED": {
      const f = String(e.format ?? "").toLowerCase();
      return `Downloaded ${FORMAT_LABEL[f] ?? (f ? f.toUpperCase() : "a file")}`;
    }
    case "REPORT_GRANTS_SET":
      return "Changed access";
    case "REPORT_GRANT_REVOKED":
      return "Revoked access";
    default:
      return String(e.action);
  }
}

/** The first `n` counts of a summary group and how many values are left out. */
export function topCounts(counts: ReportSummaryGroup["counts"], n = 6): { shown: ReportSummaryGroup["counts"]; more: number } {
  return { shown: counts.slice(0, n), more: Math.max(0, counts.length - n) };
}

/** Sources about test submissions: blind marking — never shared with Coaches (or students). */
export const BLIND_SOURCES: readonly string[] = ["SUBMISSIONS"];
export const isBlindSource = (source: string | null | undefined) => !!source && BLIND_SOURCES.includes(source);

/** Ready-made submission reports (the "Submission report" button of Find a submission). */
export const SUBMISSION_COLUMNS: readonly string[] = [
  "studentName", "school", "subject", "level", "test", "submittedAt", "status", "corrected",
  "originalTest", "originalSubject", "originalLevel", "correctionReason", "correctedBy", "correctedAt",
];
export const REPORT_PRESETS: Record<string, { name: string; description: string; definition: ReportDefinition }> = {
  submissions: {
    name: "Test submissions",
    description: "Every submitted answer with its current test and level, and the original details when it was corrected.",
    definition: { source: "SUBMISSIONS", columns: [...SUBMISSION_COLUMNS], filters: [], sort: [{ field: "submittedAt", dir: "desc" }] },
  },
  corrections: {
    name: "Corrected submissions",
    description: "Answers moved to another test or level, with the original test, subject and level, the reason, who and when.",
    definition: { source: "SUBMISSIONS", columns: [...SUBMISSION_COLUMNS], filters: [{ field: "corrected", op: "eq", value: true }], sort: [{ field: "submittedAt", dir: "desc" }] },
  },
};
/** The preset a builder link asks for (`?source=SUBMISSIONS&preset=corrections`); unknown or mismatched: none. */
export function presetFor(source: string | null | undefined, preset: string | null | undefined): (typeof REPORT_PRESETS)[string] | null {
  const p = preset && Object.hasOwn(REPORT_PRESETS, preset) ? REPORT_PRESETS[preset] : undefined;
  if (!p || (source && source !== p.definition.source)) return null;
  return structuredClone(p);
}
/** The "Corrected only" quick filter: on or off in a definition. */
export function hasCorrectedOnly(d: ReportDefinition): boolean {
  return d.filters.some((f) => f.field === "corrected" && f.op === "eq" && (f.value === true || f.value === "true"));
}
export function withCorrectedOnly(d: ReportDefinition, on: boolean): ReportDefinition {
  const rest = d.filters.filter((f) => f.field !== "corrected");
  return { ...d, filters: on ? [...rest, { field: "corrected", op: "eq", value: true }] : rest };
}

/** Roles a report may be shared with (never students); the labels of existing role grants. */
export const SHAREABLE_ROLES: Array<{ value: Role; label: string }> = [
  { value: "ADMIN", label: "Administrators" },
  { value: "SUPER_ADMIN", label: "Super Administrators" },
  { value: "HEAD_COACH", label: "Head Coaches" },
  { value: "ROF_STAFF", label: "ROF Staff" },
  { value: "MENTOR", label: "Coaches" },
  { value: "TEACHER", label: "Teachers" },
];

/**
 * The roles this person may choose to share with: Super Administrators only for a Super Administrator (owner
 * 2026-11-28); since 2026-11-29 Coaches too (blind marking off).
 */
export function shareableRolesFor(viewerRole: string | null | undefined, _source?: string | null): Array<{ value: Role; label: string }> {
  return SHAREABLE_ROLES.filter((r) => r.value !== "SUPER_ADMIN" || viewerRole === "SUPER_ADMIN");   // Coaches too since 2026-11-29 (blind marking off)
}
/** Whether an account may be offered as a grantee: never a student (Coaches too since 2026-11-29). */
export function shareableUserRole(role: string, _source?: string | null): boolean {
  return role !== "STUDENT";   // Coaches too since 2026-11-29 (blind marking off)
}

const ISO_MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
/** A cell for display: dates as dates, booleans as Yes / No, empty as —. */
export function cellText(v: string | number | boolean | null, type?: FieldType): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (type === "date" && typeof v === "string") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? v : d.toISOString().slice(0, 10);
  }
  // A saved report's viewer has no field types: a timestamp is shown as a Kigali date and time, not raw ISO text.
  if (!type && typeof v === "string" && ISO_MOMENT.test(v)) return kigaliDateTime(v);
  // A fixed value (a code such as MARKING_IN_PROGRESS): as words, the way the PDF and Excel files show it.
  if (type === "enum" && typeof v === "string" && /^[A-Z][A-Z0-9_]*$/.test(v)) return v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, " ");
  return String(v);
}

/** Ready-made starting points (the owner's examples). */
export const REPORT_TEMPLATES: Array<{ name: string; description: string; definition: ReportDefinition }> = [
  { name: "Students by school", description: "Every student with their school, grade and level.", definition: { source: "STUDENTS", columns: ["fullName", "school", "district", "province", "grade", "olympiadLevel"], filters: [], sort: [{ field: "school", dir: "asc" }] } },
  { name: "Students by Olympiad level and subject", description: "Level and subjects of every student.", definition: { source: "STUDENTS", columns: ["fullName", "olympiadLevel", "subjects", "grade", "school"], filters: [], sort: [{ field: "olympiadLevel", dir: "asc" }] } },
  { name: "Recently registered", description: "Accounts created in the last 30 days.", definition: { source: "USERS", columns: ["fullName", "email", "role", "registeredAt"], filters: [{ field: "registeredAt", op: "gte", value: "" }], sort: [{ field: "registeredAt", dir: "desc" }] } },
  { name: "Never logged in", description: "Accounts that have never signed in.", definition: { source: "USERS", columns: ["fullName", "email", "role", "registeredAt"], filters: [{ field: "neverLoggedIn", op: "eq", value: true }], sort: [{ field: "registeredAt", dir: "desc" }] } },
  { name: "Last login", description: "Every account with its last sign-in, most recent first.", definition: { source: "USERS", columns: ["fullName", "role", "lastLoginAt"], filters: [], sort: [{ field: "lastLoginAt", dir: "desc" }] } },
  // Owner 2026-12-09: the registered schools, to share with coaches (Administrators add or remove any field).
  { name: "Registered schools", description: "Competition registrations: school, location, coordinating teacher and estimated students.", definition: { source: "COMPETITION_REGISTRATIONS", columns: ["reference", "edition", "status", "schoolName", "schoolDistrict", "schoolSector", "coordinatorName", "coordinatorEmail", "studentsP4P6", "studentsS1S3", "studentsS4S5", "studentsTotal"], filters: [], sort: [{ field: "schoolDistrict", dir: "asc" }] } },
  // Owner 2026-12-25: the December Camp students (every field can be added; filter by answer, camp, school…).
  { name: "December Camp: students coming", description: "Every student who said they are coming, with camp, school, arrival, parent or guardian and the parental form.", definition: { source: "CAMP_INVITATIONS", columns: ["studentName", "studentGender", "subject", "school", "schoolDistrict", "response", "arrivalDate", "arrivalTime", "arrivalPeriod", "guardianName", "consentUploaded"], filters: [{ field: "response", op: "eq", value: ["ATTENDING"] }], sort: [{ field: "subject", dir: "asc" }] } },
  { name: "December Camp: every invited student", description: "Every invited student with their answer (coming, not coming, no answer yet) and the reason when not coming.", definition: { source: "CAMP_INVITATIONS", columns: ["studentName", "subject", "school", "status", "sentAt", "response", "respondedAt", "declineReason"], filters: [], sort: [{ field: "subject", dir: "asc" }] } },
  { name: "Coaches and their courses", description: "Each coach with the courses and divisions they teach.", definition: { source: "COACHES", columns: ["fullName", "role", "subjects", "coachCourses", "coachAssignments"], filters: [], sort: [{ field: "lastName", dir: "asc" }] } },
];

/** A template ready to preview: "Recently registered" gets today's date minus 30 days. */
export function templateDefinition(t: (typeof REPORT_TEMPLATES)[number], now: Date): ReportDefinition {
  const d = structuredClone(t.definition);
  for (const f of d.filters) if (f.field === "registeredAt" && f.op === "gte" && f.value === "") f.value = new Date(now.getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
  return d;
}
