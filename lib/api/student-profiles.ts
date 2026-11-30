/**
 * Student public profiles (owner 2026-11-29). The backend builds the profile for the viewer and leaves out — as null —
 * every part the student has not shown to them; `hidden` says which parts are hidden, never their content.
 */
import { api } from "@/lib/api/client";

export type Visibility = "STUDENTS" | "STAFF" | "HIDDEN";
export type ProfilePart = "name" | "picture" | "school" | "bio" | "achievements" | "history";
export const PROFILE_PARTS: readonly ProfilePart[] = ["name", "picture", "school", "bio", "achievements", "history"];

export interface ProfileItem {
  id: string;
  kind: "AWARD" | "QUALIFICATION" | "TEAM_SELECTION" | "PARTICIPATION" | "OTHER";
  title: string;
  description: string | null;
  year: number;
  programme: string | null;
  round?: string | null;
  source?: "OFFICIAL" | "RESULT";
}

export interface PublicProfile {
  id: string;
  viewer: "self" | "admin" | "staff" | "student";
  profile: { username: string; displayName: string; nameHidden: boolean; avatarUrl: string | null; bio: string | null; status: string };
  academic: { school: { name: string; district: string | null } | null; programmes: Array<{ code: string; name: string }>; level: { code: string; name: string } | null };
  achievements: ProfileItem[] | null;
  history: ProfileItem[] | null;
  hidden: Record<ProfilePart, boolean>;
}

export interface MyProfile extends PublicProfile {
  settings: { visibility: Record<ProfilePart, Visibility>; discoverable: boolean; locked: boolean; lockReason: string | null; bio: string | null };
}

export interface SearchResult {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  school: { name: string } | null;
  programmes: string[];
  level: { code: string; name: string } | null;
}

export interface CorrectionRequest {
  id: string;
  field: string;
  message: string;
  status: "OPEN" | "RESOLVED" | "REJECTED";
  response: string | null;
  createdAt: string;
  reviewedAt: string | null;
  student?: { id: string; username: string; firstName: string; lastName: string; school: { name: string } | null };
}

export interface StaffAchievement extends ProfileItem {
  status: "DRAFT" | "PUBLISHED" | "WITHDRAWN";
  publishedAt: string | null;
  withdrawnAt: string | null;
  withdrawReason: string | null;
  disciplineId: string | null;
  discipline: { name: string } | null;
}

export interface StaffProfileView {
  settings: MyProfile["settings"];
  achievements: StaffAchievement[];
}

export const studentProfilesApi = {
  get: (id: string) => api<PublicProfile>(`/students/${encodeURIComponent(id)}/profile`),
  mine: () => api<MyProfile>("/me/profile"),
  preview: () => api<PublicProfile>("/me/profile/preview"),
  update: (body: Partial<Record<`show${Capitalize<ProfilePart>}`, Visibility>> & { bio?: string; discoverable?: boolean }) =>
    api<MyProfile>("/me/profile", { method: "PUT", body }),
  search: (q: string, programme?: string) => api<SearchResult[]>("/students/search", { query: { q: q.trim(), programme: programme || undefined } }),
  requestCorrection: (field: string, message: string) => api<CorrectionRequest>("/me/profile/corrections", { method: "POST", body: { field, message } }),
  myCorrections: () => api<CorrectionRequest[]>("/me/profile/corrections"),
  // Staff (users.manage)
  staffView: (id: string) => api<StaffProfileView>(`/admin/students/${encodeURIComponent(id)}/profile`),
  createAchievement: (id: string, body: { kind: string; title: string; description?: string; disciplineId?: string; year: number; publish?: boolean }) =>
    api<StaffAchievement>(`/admin/students/${encodeURIComponent(id)}/achievements`, { method: "POST", body }),
  publishAchievement: (id: string) => api<StaffAchievement>(`/admin/achievements/${encodeURIComponent(id)}/publish`, { method: "POST" }),
  withdrawAchievement: (id: string, reason: string) => api<StaffAchievement>(`/admin/achievements/${encodeURIComponent(id)}/withdraw`, { method: "POST", body: { reason } }),
  corrections: (status?: string) => api<CorrectionRequest[]>("/admin/profile-corrections", { query: { status: status || undefined } }),
  reviewCorrection: (id: string, status: "RESOLVED" | "REJECTED", response: string) =>
    api<CorrectionRequest>(`/admin/profile-corrections/${encodeURIComponent(id)}/review`, { method: "POST", body: { status, response } }),
  moderate: (id: string, body: { clearBio?: boolean; lock?: boolean; reason: string }) =>
    api<StaffProfileView>(`/admin/students/${encodeURIComponent(id)}/profile/moderate`, { method: "POST", body }),
};

export const VISIBILITY_LABEL: Record<Visibility, string> = {
  STUDENTS: "Other students",
  STAFF: "ROF staff only",
  HIDDEN: "Only me",
};

export const PART_LABEL: Record<ProfilePart, string> = {
  name: "My full name",
  picture: "My profile picture",
  school: "My school and district",
  bio: "My biography",
  achievements: "My achievements",
  history: "My Olympiad history",
};

export const KIND_LABEL: Record<ProfileItem["kind"], string> = {
  AWARD: "Award",
  QUALIFICATION: "Qualification",
  TEAM_SELECTION: "Team selection",
  PARTICIPATION: "Participation",
  OTHER: "Recognition",
};

export const CORRECTION_FIELDS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "SCHOOL", label: "My school" },
  { value: "PROGRAMME", label: "My Olympiad programme" },
  { value: "LEVEL", label: "My Olympiad level" },
  { value: "ACHIEVEMENT", label: "An achievement" },
  { value: "HISTORY", label: "My Olympiad history" },
  { value: "NAME", label: "My name" },
  { value: "OTHER", label: "Something else" },
];

/** The settings field name of a part ("picture" → "showPicture"). */
export const settingKey = (p: ProfilePart) => `show${p.charAt(0).toUpperCase()}${p.slice(1)}` as `show${Capitalize<ProfilePart>}`;

/** Initials for the avatar placeholder (from the shown name, else the username). */
export function initials(displayName: string): string {
  const parts = displayName.replace(/[._-]+/g, " ").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** The sections a viewer gets, in order; a section is left out when it would be empty AND is not hidden. */
export function visibleSections(p: Pick<PublicProfile, "achievements" | "history" | "hidden">): Array<"profile" | "academic" | "achievements" | "history"> {
  const out: Array<"profile" | "academic" | "achievements" | "history"> = ["profile", "academic"];
  if (p.hidden.achievements || (p.achievements && p.achievements.length) || p.achievements) out.push("achievements");
  if (p.hidden.history || (p.history && p.history.length) || p.history) out.push("history");
  return out;
}
