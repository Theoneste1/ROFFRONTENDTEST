/**
 * Sidebar Menu Management (owner 2026-12-06): administrators hide sidebar menus per role. The same rules as the backend
 * (src/sidebar-visibility/sidebar-visibility.rules.ts); pure, tested in tests/sidebar-visibility.test.mjs.
 *
 *  - Navigation only: a hidden menu leaves the LEFT SIDEBAR of that role. Its page, its permission, dashboard widgets and
 *    links inside pages are unchanged (owner: sidebar only); every page stays protected by the existing authorization.
 *  - A portal's home and Platform settings can never be hidden.
 *  - The catalogue lists each portal's sidebar menus in sidebar order, reusing the menu definitions of
 *    lib/auth/navigation.ts (no copies). Every menu a sidebar can show must be in it (the test checks every NavItem).
 */
import {
  ADMIN_COMMUNICATION_GROUPS, MENTOR_COMMUNICATION_GROUPS, TEACHER_COMMUNICATION_GROUPS, STUDENT_COMMUNICATION_GROUPS,
  ADMIN_ARCHIVE_TESTS, ADMIN_ARCHIVED_MARKS, ADMIN_BANKS, ADMIN_NEWSLETTERS, ADMIN_CAMP_INVITATIONS, ADMIN_COMPETITIONS, ADMIN_COUNTRIES, ADMIN_FORMS, ADMIN_GOOGLE_CONTACTS, ADMIN_GOOGLE_WORKSPACE, ADMIN_MARKING_OVERVIEW,
  ADMIN_MARKS_REPORTS, ADMIN_NAV, ADMIN_NOTIFICATION_DELIVERIES, ADMIN_REGISTRATION_DATA, ADMIN_SETTINGS, ADMIN_STUDENT_REQUESTS,
  ADMIN_PREDEFINED_EMAILS, ADMIN_TEACHER_APPLICATIONS, ADMIN_TESTS,
  MENTOR_ARCHIVE_TESTS, MENTOR_ARCHIVED_MARKS, MENTOR_CAMP_INVITATIONS, MENTOR_CAMP_SHARED, MENTOR_COMPETITIONS, MENTOR_MARKING, MENTOR_MARKING_OVERVIEW, MENTOR_MARKS_REPORTS, MENTOR_NAV, MENTOR_RESULTS,
  MENTOR_PREDEFINED_EMAILS, MENTOR_SHARED_REPORTS, MENTOR_STUDENTS, MENTOR_TESTS,
  STUDENT_ASSIGNMENTS, STUDENT_COMPETITIONS, STUDENT_COURSES, STUDENT_DASHBOARD, STUDENT_FIND_STUDENTS, STUDENT_LEADERBOARD, STUDENT_PUBLIC_PROFILE,
  STUDENT_CAMP_INVITATIONS, STUDENT_RESOURCES, STUDENT_RESULTS, STUDENT_TESTS,
  TEACHER_CAMP_INVITATIONS, TEACHER_COMPETITIONS, TEACHER_NAV, TEACHER_PREDEFINED_EMAILS, TEACHER_RESULTS, TEACHER_SHARED_REPORTS, TEACHER_TESTS,
  type NavItem,
} from "../auth/navigation";

export type Portal = "/admin" | "/mentor" | "/teacher" | "/student";

/** Each role's portal: Coaches, Head Coaches and ROF Staff share the coach portal; both administrator roles /admin. */
export const PORTAL_OF: Readonly<Record<string, Portal>> = {
  STUDENT: "/student",
  TEACHER: "/teacher",
  MENTOR: "/mentor",
  HEAD_COACH: "/mentor",
  ROF_STAFF: "/mentor",
  ADMIN: "/admin",
  SUPER_ADMIN: "/admin",
};

/** The menus that can never be hidden: the portal's home, and Platform settings in the administrators' portal. */
export function protectedMenus(portal: Portal): string[] {
  return portal === "/admin" ? ["/admin/dashboard", ADMIN_SETTINGS.href] : [`${portal}/dashboard`];
}

export interface CatalogueItem {
  href: string;
  label: string;
}

const item = (n: NavItem, label = n.label): CatalogueItem => ({ href: n.href, label });

/** Every sidebar menu of each portal, in sidebar order (the sidebars still decide, per user, which of them apply). */
export const SIDEBAR_CATALOGUE: Readonly<Record<Portal, readonly CatalogueItem[]>> = {
  "/admin": [
    ...ADMIN_NAV.map((n) => item(n)),
    item(ADMIN_TEACHER_APPLICATIONS), item(ADMIN_NOTIFICATION_DELIVERIES), item(ADMIN_FORMS), item(ADMIN_COUNTRIES), item(ADMIN_TESTS),
    item(ADMIN_ARCHIVE_TESTS), item(ADMIN_ARCHIVED_MARKS), item(ADMIN_MARKING_OVERVIEW), item(ADMIN_MARKS_REPORTS),
    item(ADMIN_REGISTRATION_DATA), item(ADMIN_BANKS), item(ADMIN_GOOGLE_WORKSPACE), item(ADMIN_GOOGLE_CONTACTS), item(ADMIN_STUDENT_REQUESTS), item(ADMIN_CAMP_INVITATIONS), item(ADMIN_PREDEFINED_EMAILS), item(ADMIN_COMMUNICATION_GROUPS), item(ADMIN_NEWSLETTERS), item(ADMIN_COMPETITIONS),
    item(ADMIN_SETTINGS, "Platform settings"),
  ],
  "/mentor": [
    ...MENTOR_NAV.map((n) => item(n)),
    item(MENTOR_TESTS), item(MENTOR_ARCHIVED_MARKS), item(MENTOR_MARKING_OVERVIEW), item(MENTOR_MARKS_REPORTS), item(MENTOR_MARKING),
    item(MENTOR_ARCHIVE_TESTS), item(MENTOR_STUDENTS), item(MENTOR_RESULTS), item(MENTOR_SHARED_REPORTS), item(MENTOR_CAMP_INVITATIONS), item(MENTOR_CAMP_SHARED), item(MENTOR_PREDEFINED_EMAILS), item(MENTOR_COMMUNICATION_GROUPS), item(MENTOR_COMPETITIONS),
  ],
  "/teacher": [...TEACHER_NAV.map((n) => item(n)), item(TEACHER_TESTS), item(TEACHER_RESULTS), item(TEACHER_SHARED_REPORTS), item(TEACHER_PREDEFINED_EMAILS), item(TEACHER_CAMP_INVITATIONS), item(TEACHER_COMMUNICATION_GROUPS), item(TEACHER_COMPETITIONS)],
  "/student": [
    item(STUDENT_DASHBOARD), item(STUDENT_LEADERBOARD), item(STUDENT_COURSES), item(STUDENT_RESOURCES), item(STUDENT_ASSIGNMENTS),
    item(STUDENT_TESTS), item(STUDENT_RESULTS), item(STUDENT_FIND_STUDENTS), item(STUDENT_PUBLIC_PROFILE), item(STUDENT_CAMP_INVITATIONS), item(STUDENT_COMMUNICATION_GROUPS), item(STUDENT_COMPETITIONS),
  ],
};

/** The roles shown on the management page, in this order (the backend leaves out the Super Administrator for others). */
export const MANAGED_ROLE_ORDER = ["SUPER_ADMIN", "ADMIN", "ROF_STAFF", "HEAD_COACH", "MENTOR", "TEACHER", "STUDENT"] as const;

/**
 * The hidden links to apply in a sidebar: never a protected menu, whatever the list says. `hidden` null (not loaded,
 * failed, or an older backend) hides nothing — the sidebar stays as it was.
 */
export function effectiveHidden(hidden: readonly string[] | null | undefined, portal: Portal | undefined): ReadonlySet<string> {
  if (!hidden?.length || !portal) return new Set();
  const locked = new Set(protectedMenus(portal));
  return new Set(hidden.filter((h) => !locked.has(h)));
}

/** The sidebar items without the hidden ones, in their order (applied before the sidebar decides what goes under "More"). */
export function withoutHidden<T extends { href: string }>(items: readonly T[], hidden: ReadonlySet<string>): T[] {
  return hidden.size ? items.filter((i) => !hidden.has(i.href)) : [...items];
}

/** The list to save from the switches: the hidden menus of this portal's catalogue, never a protected one. */
export function hiddenToSave(portal: Portal, hidden: ReadonlySet<string>): string[] {
  const locked = new Set(protectedMenus(portal));
  return SIDEBAR_CATALOGUE[portal].map((i) => i.href).filter((h) => hidden.has(h) && !locked.has(h)).sort();
}

/** Saved links that are no longer menus of the portal (a menu removed since): shown so they can be cleared. */
export function unknownHidden(portal: Portal, hidden: readonly string[]): string[] {
  const known = new Set(SIDEBAR_CATALOGUE[portal].map((i) => i.href));
  return hidden.filter((h) => !known.has(h));
}
