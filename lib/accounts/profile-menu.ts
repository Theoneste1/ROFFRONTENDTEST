/**
 * The profile menu of every portal (pure; unit-tested in tests/profile-menu.test.mjs): exactly
 * My Profile, (students: My public profile,) Settings, User guide, Marking guide, Help and Support and Logout, in that order (Marking guide: owner
 * 2026-11-28, "everyone can access it after login"). Profile, Settings and the user guide
 * (read inside the system, owner 2026-11-28) open pages in the signed-in user's portal; Help and Support is the shared
 * /support page.
 */
import { portalPath, roleLabel } from "../auth/role-rules";

export type ProfileMenuKey = "profile" | "publicProfile" | "settings" | "guide" | "markingGuide" | "help" | "logout";

export interface ProfileMenuItem {
  key: ProfileMenuKey;
  label: string;
  /** Absent for Logout (an action, not a page). */
  href?: string;
}

export function profileMenuItems(role: string | null | undefined): ProfileMenuItem[] {
  return [
    { key: "profile", label: "My Profile", href: portalPath(role, "profile") },
    // Students (owner 2026-12-19): what other participants see of them — here, under the profile, not in the sidebar.
    ...(role === "STUDENT" ? [{ key: "publicProfile" as const, label: "My public profile", href: "/student/profile/public" }] : []),
    { key: "settings", label: "Settings", href: portalPath(role, "account") },
    { key: "guide", label: "User guide", href: portalPath(role, "guide") },
    { key: "markingGuide", label: "Marking guide", href: portalPath(role, "marking-guide") },
    { key: "help", label: "Help and Support", href: "/support" },
    { key: "logout", label: "Logout" },
  ];
}

/** The account title shown instead of the e-mail: "Student", "Coach", "Super Administrator", … */
export function accountTitle(role: string | null | undefined): string {
  return roleLabel(role);
}
