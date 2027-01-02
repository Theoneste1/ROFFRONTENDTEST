/**
 * Portal menus and the permission each item needs (unit-tested in tests/roles.test.mjs and
 * tests/notifications.test.mjs).
 *
 * Every permission named here is in the list `GET /me/permissions` returns
 * for that portal's roles today — including the frozen ADMIN / MENTOR lists
 * of the backend (the newer administrative names such as `schools.manage` are
 * NOT in the ADMIN list, so they are not used here). A Super Administrator's
 * list contains every administrative permission; a DENY override removes the
 * permission from the list, which hides its menu item.
 *
 * Hiding is navigation only: the API refuses everything not permitted.
 */
import type { Permission } from "../api/types";
import { NOTIFICATION_DELIVERIES_PERMISSION } from "../admin/notification-deliveries";
import { FORMS_VIEW_PERMISSION } from "../admin/form-availability";

export interface NavItem {
  href: string;
  label: string;
  /** The permission the area's main API calls need; undefined = everyone in the portal. */
  permission?: string;
}

export const ADMIN_NAV: readonly NavItem[] = [
  { href: "/admin/dashboard", label: "Menu" },
  { href: "/admin/users", label: "Users", permission: "users.manage" },
  { href: "/admin/mentors", label: "Coaches", permission: "mentorAssignments.manage" },
  { href: "/admin/students", label: "Students", permission: "users.manage" },
  // Student public profiles (owner 2026-11-29): students' requests to correct official profile information.
  { href: "/admin/profile-corrections", label: "Profile corrections", permission: "users.manage" },
  // The school list is served to ADMIN and SUPER_ADMIN by role (GET /schools, no permission);
  // the page itself chooses the managed directory (schools.manage) or the read-only list.
  { href: "/admin/schools", label: "Schools" },
  { href: "/admin/divisions", label: "Divisions", permission: "divisions.manage" },
  { href: "/admin/academic-years", label: "Academic Years", permission: "academicYears.manage" },
  { href: "/admin/courses", label: "Courses", permission: "courses.manage" },
  { href: "/admin/assignments", label: "Assignments", permission: "assignments.publish" },
  { href: "/admin/results", label: "Results", permission: "results.publish" },
  { href: "/admin/reports", label: "Reports", permission: "reports.export" },
  { href: "/admin/audit-log", label: "Audit Log", permission: "audit.view" },
  { href: "/admin/activity", label: "Activity", permission: "activity.view" },
  { href: "/admin/email", label: "E-mail", permission: "email.bulkSend" },
  { href: "/admin/moderation", label: "Moderation", permission: "discussions.moderate" },
  // Contact messages are served to ADMIN and SUPER_ADMIN by role, not by a permission.
  { href: "/admin/messages", label: "Messages" },
];

/**
 * Teacher applications (teacher self-registration review). Not part of ADMIN_NAV: its permission
 * (users.manageTeachers) is not in the frozen ADMIN list, and the page exists only on a backend
 * advertising `teacherSelfRegistration`. The Sidebar shows it only when both are definitely known
 * (lib/admin/teacher-applications.ts → teacherApplicationsNavVisible).
 */
export const ADMIN_TEACHER_APPLICATIONS: NavItem = { href: "/admin/teacher-applications", label: "Teacher Applications", permission: "users.manageTeachers" };

/**
 * Notification delivery log. Kept out of the frozen ADMIN_NAV and shown after it, like the other
 * separately gated items; its permission is the single constant NOTIFICATION_DELIVERIES_PERMISSION
 * (email.bulkSend, held by ADMIN and SUPER_ADMIN).
 */
export const ADMIN_NOTIFICATION_DELIVERIES: NavItem = { href: "/admin/notification-deliveries", label: "Notification Deliveries", permission: NOTIFICATION_DELIVERIES_PERMISSION };

/**
 * Forms (open, close, schedule and the closed messages of the registration and website forms). Separately
 * gated like the items above: a backend advertising `formAvailability` and the known forms.view
 * (lib/admin/form-availability.ts → formsNavVisible).
 */
export const ADMIN_FORMS: NavItem = { href: "/admin/forms", label: "Forms", permission: FORMS_VIEW_PERMISSION };

/**
 * Countries (correct a country's name or calling code; owner decision 2026-11-19). Separately gated like the items above:
 * a backend advertising `countries` and the known reference.manage (lib/countries/reference.ts → countriesNavVisible).
 */
export const ADMIN_COUNTRIES: NavItem = { href: "/admin/countries", label: "Countries", permission: "reference.manage" };

/**
 * Tests (Test Management, owner-approved plan 2026-11-19): every subject for Administrators. Separately gated like the
 * items above: a backend advertising `testManagement` and the known tests.view (lib/test-management/rules.ts →
 * testsNavVisible). Never part of the frozen ADMIN_NAV.
 */
/**
 * Registration data (owner 2026-11-23): every eligible registration field — list, filter, export, edit. Super Administrators
 * only; separately gated like the items above: a backend advertising `registrationData` and the known
 * registrationData.manage (lib/admin/registration-data.ts → registrationDataNavVisible).
 */
export const ADMIN_REGISTRATION_DATA: NavItem = { href: "/admin/registration-data", label: "Registration Data", permission: "registrationData.manage" };

/** The bank list (owner 2026-11-27): Super Administrators only, with a backend advertising managedBanks (lib/admin/banks.ts). */
export const ADMIN_BANKS: NavItem = { href: "/admin/banks", label: "Banks" };

/** Newsletters (owner 2026-12-10): Super Administrators only, with a backend advertising newsletters (lib/admin/newsletters.ts). */
export const ADMIN_NEWSLETTERS: NavItem = { href: "/admin/newsletters", label: "Newsletters" };
/** The Gallery (owner 2027-01-02): Administrators (settings.manage), with a backend advertising the gallery. */
export const ADMIN_GALLERY: NavItem = { href: "/admin/gallery", label: "Gallery", permission: "settings.manage" };

/** Google Workspace (2027-01): Super Administrators only, with a backend advertising googleWorkspace (lib/admin/google-workspace.ts). */
export const ADMIN_GOOGLE_WORKSPACE: NavItem = { href: "/admin/google-workspace", label: "Google Workspace" };
/** Google Contacts sync (owner 2026-12-14): Super Administrators, with the feature (lib/google-contacts/rules.ts). */
export const ADMIN_GOOGLE_CONTACTS: NavItem = { href: "/admin/google-contacts", label: "Google Contacts" };

/** Student change requests from spreadsheets (2027-01): Administrators (users.manage), with a backend advertising googleWorkspace. */
export const ADMIN_STUDENT_REQUESTS: NavItem = { href: "/admin/student-requests", label: "Student Requests", permission: "users.manage" };

export const ADMIN_TESTS: NavItem = { href: "/admin/tests", label: "Tests", permission: "tests.view" };

/**
 * Shared custom reports (capability customReports, owner 2026-11-22): coaches, Head Coaches and teachers see the
 * reports shared with them (no permission: the grants decide, and an empty list says so). Administrators open Custom
 * reports from Reports (no extra menu item). Gated by lib/reports/custom-reports.ts customReportsNavVisible.
 */
export const MENTOR_SHARED_REPORTS: NavItem = { href: "/mentor/reports", label: "Shared reports" };
export const TEACHER_SHARED_REPORTS: NavItem = { href: "/teacher/reports", label: "Shared reports" };

/**
 * Tests in the coach portal: a Head Coach manages the tests of the subjects they head (tests.view, programme scope).
 * Coaches hold no test permission (authorised markers arrive in a later phase). Same gate as ADMIN_TESTS; not part of
 * MENTOR_NAV.
 */
export const MENTOR_TESTS: NavItem = { href: "/mentor/tests", label: "Tests", permission: "tests.view" };

/**
 * My tests in the student portal (Test Management Phase 2): the student's tests, deadlines and answers. Separately gated:
 * a backend advertising `testSubmissions` and the known tests.submit (lib/test-management/submissions.ts →
 * answerNavVisible). The student menu is written in its sidebar; this item is added after it.
 */
export const STUDENT_TESTS: NavItem = { href: "/student/tests", label: "My tests", permission: "tests.submit" };

/**
 * Tests in the teacher portal (G2: every teacher of the school submits for its verified students). Same gate with
 * tests.submitForStudents; not part of TEACHER_NAV.
 */
export const TEACHER_TESTS: NavItem = { href: "/teacher/tests", label: "Tests", permission: "tests.submitForStudents" };

/**
 * Marking in the coach portal (Test Management Phase 3): the coach's blind marking queue. Separately gated: a backend
 * advertising `testMarking` and the known tests.mark (lib/test-management/marking.ts → markingNavVisible); not part of
 * MENTOR_NAV.
 */
export const MENTOR_MARKING: NavItem = { href: "/mentor/marking", label: "Marking", permission: "tests.mark" };

/** Archive tests (owner 2026-11-29): Administrators any test (tests.manage); Coaches and Head Coaches their subjects (tests.mark). */
export const ADMIN_ARCHIVE_TESTS: NavItem = { href: "/admin/archive-tests", label: "Archive tests", permission: "tests.manage" };
export const MENTOR_ARCHIVE_TESTS: NavItem = { href: "/mentor/archive-tests", label: "Archive tests", permission: "tests.mark" };

/** Archived marks (owner 2026-11-29): marks removed when a paper moved to its right test; Administrators and Head Coaches. */
export const ADMIN_ARCHIVED_MARKS: NavItem = { href: "/admin/archived-marks", label: "Archived marks", permission: "tests.view" };
export const MENTOR_ARCHIVED_MARKS: NavItem = { href: "/mentor/archived-marks", label: "Archived marks", permission: "tests.view" };

/**
 * The marking overviews (owner-approved designs, 2026-11-26): every paper's status, the tests' marking progress and the
 * coaches' workload from GET /admin/test-dashboard. Separately gated (lib/test-management/marking-overview.ts →
 * markingOverviewNavVisible): a backend advertising `testResults` and the known tests.view; in the coach portal also
 * tests.review (Head Coaches). Not part of ADMIN_NAV / MENTOR_NAV.
 */
export const ADMIN_MARKING_OVERVIEW: NavItem = { href: "/admin/marking-overview", label: "Marking overview", permission: "tests.view" };
export const MENTOR_MARKING_OVERVIEW: NavItem = { href: "/mentor/marking-overview", label: "Marking overview", permission: "tests.view" };

/**
 * Coaches across their programmes (owner 2026-11-23): the programme's students and its published test results. Separately
 * gated: a backend advertising `coachProgrammeAccess` and the known permission (lib/coaches/coach-access.ts coachNavVisible).
 */
export const MENTOR_STUDENTS: NavItem = { href: "/mentor/students", label: "Students", permission: "students.viewProgramme" };
export const MENTOR_RESULTS: NavItem = { href: "/mentor/results", label: "Results", permission: "tests.viewProgrammeResults" };

/**
 * Test Management Phase 4 (capability `testResults`): students' own published results and teachers' school results
 * (menu items, gated by lib/test-management/results.ts → resultsNavVisible; never part of the frozen menus). The
 * reporting overview for Administrators and Head Coaches is not a menu item (the Administrators' menu is full): it is
 * linked from the Tests page and the dashboard's Tests widget, with the same gate.
 */
export const STUDENT_RESULTS: NavItem = { href: "/student/results", label: "My results", permission: "tests.viewOwnResults" };
export const TEACHER_RESULTS: NavItem = { href: "/teacher/results", label: "Results", permission: "tests.viewSchoolResults" };
export const ADMIN_TEST_REPORTS: NavItem = { href: "/admin/test-reports", label: "Test reports", permission: "tests.viewResults" };
export const MENTOR_TEST_REPORTS: NavItem = { href: "/mentor/test-reports", label: "Test reports", permission: "tests.viewResults" };

/** Programme marks reports (owner 2026-11-29): question-by-question marks for Mathematics, Physics or Computing (tests.viewResults). */
export const ADMIN_MARKS_REPORTS: NavItem = { href: "/admin/marks-reports", label: "Marks reports", permission: "tests.viewResults" };
export const MENTOR_MARKS_REPORTS: NavItem = { href: "/mentor/marks-reports", label: "Marks reports", permission: "tests.viewResults" };

/**
 * Subscribers (news mailing list and mailings; capability `subscribers`, owner 2026-11-23). Separately gated like the items
 * above: the backend feature AND the known subscribers.manage (lib/subscribers/rules.ts → subscribersNavVisible).
 */
export const ADMIN_SUBSCRIBERS: NavItem = { href: "/admin/subscribers", label: "Subscribers", permission: "subscribers.manage" };

/**
 * Olympiad Camp Invitations (owner 2026-12-06): for those who manage the template (campInvitations.manage) or send
 * (campInvitations.send) — Administrators in their portal; ROF Staff and Head Coaches given sending access in theirs.
 * Separately gated (lib/camp-invitations/rules.ts → campInvitationsNavVisible): the backend feature AND either permission.
 */
export const ADMIN_CAMP_INVITATIONS: NavItem = { href: "/admin/camp-invitations", label: "Camps" };
export const MENTOR_CAMP_INVITATIONS: NavItem = { href: "/mentor/camp-invitations", label: "Camps" };
/** The camp students an administrator shared with a coach, Head Coach or ROF Staff in a notice (owner 2026-12-11). */
export const MENTOR_CAMP_SHARED: NavItem = { href: "/mentor/camp-shared", label: "Shared camp invitations" };

/**
 * Predefined e-mails (owner 2026-12-09): Administrators write them (email.bulkSend) and send them; people an Administrator
 * chooses send them (emails.sendPredefined) from their own portal. Separately gated (lib/predefined-emails/rules.ts →
 * predefinedEmailsNavVisible): the backend feature `predefinedEmails` AND a known permission.
 */
export const ADMIN_PREDEFINED_EMAILS: NavItem = { href: "/admin/predefined-emails", label: "Predefined e-mails" };
export const MENTOR_PREDEFINED_EMAILS: NavItem = { href: "/mentor/predefined-emails", label: "Send e-mails", permission: "emails.sendPredefined" };
export const TEACHER_PREDEFINED_EMAILS: NavItem = { href: "/teacher/predefined-emails", label: "Send e-mails", permission: "emails.sendPredefined" };

/**
 * Competitions (2026-12-08): a group in every portal — Registrations and Resources for staff (administrators; Head Coaches
 * and ROF Staff with the permission), Primary School / Juniors / Seniors for students and teachers. Separately gated
 * (lib/competitions/rules.ts → visibleCompetitionChildren): the backend feature `competitions` AND a known permission of
 * a sub-link; the group is hidden when none is left. The group's own page opens its first sub-link.
 */
export const ADMIN_COMPETITIONS: NavItem = { href: "/admin/competitions", label: "Competitions" };
export const MENTOR_COMPETITIONS: NavItem = { href: "/mentor/competitions", label: "Competitions" };
export const STUDENT_COMPETITIONS: NavItem = { href: "/student/competitions", label: "Competitions" };
/** The student's Olympiad camp invitations (owner 2026-12-10): the letter and the attendance confirmation. */
export const STUDENT_CAMP_INVITATIONS: NavItem = { href: "/student/camp-invitations", label: "Camp invitations" };
export const TEACHER_COMPETITIONS: NavItem = { href: "/teacher/competitions", label: "Competitions" };
/**
 * Communication Groups (owner 2026-12-13): every portal, on a backend advertising `communicationGroups`
 * (lib/communication-groups/rules.ts → groupsNavVisible). Membership decides what each person sees on the page.
 */
export const ADMIN_COMMUNICATION_GROUPS: NavItem = { href: "/admin/communication-groups", label: "Communication Groups" };
export const MENTOR_COMMUNICATION_GROUPS: NavItem = { href: "/mentor/communication-groups", label: "Communication Groups" };
export const TEACHER_COMMUNICATION_GROUPS: NavItem = { href: "/teacher/communication-groups", label: "Communication Groups" };
export const STUDENT_COMMUNICATION_GROUPS: NavItem = { href: "/student/communication-groups", label: "Communication Groups" };
/** The school's selected students for the Olympiad camps (owner 2026-12-11): letters and attendance confirmations. */
export const TEACHER_CAMP_INVITATIONS: NavItem = { href: "/teacher/camp-invitations", label: "Camp invitations" };

/** The administrators' "Settings" link (platform settings). */
export const ADMIN_SETTINGS: NavItem = { href: "/admin/settings", label: "Settings", permission: "settings.manage" };

/**
 * The coach portal (coaches and Head Coaches). Courses need only courses.view:
 * a Head Coach reads resources (resource management stays behind
 * resources.manage inside the page). Programme is the Head Coach's monitoring
 * of the programmes they head (coaches.monitor: Head Coaches, not coaches).
 */
export const MENTOR_NAV: readonly NavItem[] = [
  { href: "/mentor/dashboard", label: "Dashboard" },
  { href: "/mentor/courses", label: "Courses", permission: "courses.view" },
  { href: "/mentor/assignments", label: "Assignments", permission: "assignments.prepare" },
  { href: "/mentor/reviews", label: "Reviews", permission: "reviews.grade" },
  { href: "/mentor/programme", label: "Programme", permission: "coaches.monitor" },
];

/**
 * The student portal (its sidebar adds My tests and My results after Assignments, and Resources only with
 * resources.view). Written here, not in the sidebar, so Sidebar Menu Management can list them (owner 2026-12-06).
 */
export const STUDENT_DASHBOARD: NavItem = { href: "/student/dashboard", label: "Dashboard" };
export const STUDENT_LEADERBOARD: NavItem = { href: "/student/leaderboard", label: "Leaderboard" };
export const STUDENT_COURSES: NavItem = { href: "/student/courses", label: "Courses" };
export const STUDENT_RESOURCES: NavItem = { href: "/student/resources", label: "Resources", permission: "resources.view" };
export const STUDENT_ASSIGNMENTS: NavItem = { href: "/student/assignments", label: "Assignments" };
/** Student public profiles (owner 2026-11-29): find other participants; manage what they see of me. */
export const STUDENT_FIND_STUDENTS: NavItem = { href: "/student/students", label: "Find students" };
export const STUDENT_PUBLIC_PROFILE: NavItem = { href: "/student/profile/public", label: "My public profile" };

/** The teacher portal: the students of the teacher's assigned schools (students.viewScoped, a Teacher default). */
export const TEACHER_NAV: readonly NavItem[] = [
  { href: "/teacher/dashboard", label: "My students", permission: "students.viewScoped" },
];

/**
 * Whether an item is shown. `permissions` null means "not known yet" (still
 * loading, or the request failed): the item is shown rather than hiding the
 * whole menu — the API still refuses anything not permitted.
 */
export function canSeeNavItem(item: Pick<NavItem, "permission">, permissions: ReadonlySet<string> | null): boolean {
  if (!item.permission || permissions === null) return true;
  return permissions.has(item.permission);
}

export function visibleNav(items: readonly NavItem[], permissions: ReadonlySet<string> | null): NavItem[] {
  return items.filter((item) => canSeeNavItem(item, permissions));
}

/**
 * For an action button: may it be offered? Known permissions decide. When `/me/permissions`
 * FAILED to load, the action is offered and the backend decides (it refuses anything not
 * permitted) — as on the original frontend, which never consulted the list. While the list is
 * still loading, the action waits (no button flashing in and out).
 */
export function actionAllowed(permission: Permission, status: "loading" | "ready" | "error", can: (p: Permission) => boolean): boolean {
  if (status === "error") return true;
  return status === "ready" && can(permission);
}
