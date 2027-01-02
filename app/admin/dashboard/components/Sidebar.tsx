'use client';

import { hasFeature } from "@/lib/api/capabilities";
import React from "react";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  LayoutGrid,
  Users,
  GraduationCap,
  UserCircle,
  FolderTree,
  CalendarRange,
  BookOpen,
  FileText,
  Award,
  BarChart3,
  ScrollText,
  ShieldAlert,
  Inbox,
  School,
  UserPlus,
  MailCheck,
  ClipboardList,
  Globe,
  FileQuestion,
  Database,
  Gauge,
  Send,
  Settings,
  Medal,
  Mails,
  Newspaper,
  MessagesSquare
} from "lucide-react";
import SidebarNav from "@/app/components/shell/SidebarNav";
import { useSession } from "@/lib/auth/session";
import { ADMIN_ARCHIVE_TESTS, ADMIN_ARCHIVED_MARKS, ADMIN_BANKS, ADMIN_GALLERY, ADMIN_COMMUNICATION_GROUPS, ADMIN_NEWSLETTERS, ADMIN_CAMP_INVITATIONS, ADMIN_COMPETITIONS, ADMIN_GOOGLE_CONTACTS, ADMIN_GOOGLE_WORKSPACE, ADMIN_STUDENT_REQUESTS, ADMIN_COUNTRIES, ADMIN_MARKS_REPORTS, ADMIN_FORMS, ADMIN_MARKING_OVERVIEW, ADMIN_NAV, ADMIN_NOTIFICATION_DELIVERIES, ADMIN_PREDEFINED_EMAILS, ADMIN_REGISTRATION_DATA, ADMIN_SETTINGS, ADMIN_TEACHER_APPLICATIONS, ADMIN_TESTS, canSeeNavItem, visibleNav } from "@/lib/auth/navigation";
import { registrationDataNavVisible } from "@/lib/admin/registration-data";
import { groupsNavVisible } from "@/lib/communication-groups/rules";
import { banksNavVisible } from "@/lib/admin/banks";
import { newslettersNavVisible } from "@/lib/admin/newsletters";
import { googleWorkspaceNavVisible, studentRequestsNavVisible } from "@/lib/admin/google-workspace";
import { googleContactsNavVisible } from "@/lib/google-contacts/rules";
import { testsNavVisible } from "@/lib/test-management/rules";
import { markingOverviewNavVisible } from "@/lib/test-management/marking-overview";
import { countriesNavVisible } from "@/lib/countries/reference";
import { teacherApplicationsNavVisible } from "@/lib/admin/teacher-applications";
import { notificationDeliveriesNavVisible } from "@/lib/admin/notification-deliveries";
import { formsNavVisible } from "@/lib/admin/form-availability";
import { campInvitationsNavVisible } from "@/lib/camp-invitations/rules";
import { predefinedEmailsNavVisible } from "@/lib/predefined-emails/rules";
import { visibleCompetitionChildren } from "@/lib/competitions/rules";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useHiddenMenus } from "@/lib/queries/sidebar-visibility";
import { withoutHidden } from "@/lib/navigation/sidebar-visibility";

interface SidebarProps {
  isOpen: boolean;
}

const ICONS: Record<string, LucideIcon> = {
  "/admin/dashboard": LayoutGrid,
  "/admin/users": Users,
  "/admin/mentors": GraduationCap,
  "/admin/students": UserCircle,
  "/admin/schools": School,
  "/admin/divisions": FolderTree,
  "/admin/academic-years": CalendarRange,
  "/admin/courses": BookOpen,
  "/admin/assignments": FileText,
  "/admin/results": Award,
  "/admin/reports": BarChart3,
  "/admin/audit-log": ScrollText,
  "/admin/moderation": ShieldAlert,
  "/admin/messages": Inbox,
  "/admin/teacher-applications": UserPlus,
  "/admin/notification-deliveries": MailCheck,
  "/admin/forms": ClipboardList,
  "/admin/countries": Globe,
  "/admin/tests": FileQuestion,
  "/admin/marking-overview": Gauge,
  "/admin/registration-data": Database,
  "/admin/camp-invitations": Send,
  "/admin/predefined-emails": Mails,
  "/admin/communication-groups": MessagesSquare,
  "/admin/newsletters": Newspaper,
  "/admin/competitions": Medal,
  "/admin/settings": Settings,
};

/**
 * The administrator portal menu (Administrators and Super Administrators).
 * Items follow `GET /me/permissions` (lib/auth/navigation.ts): an item whose
 * permission the user does not hold — e.g. removed by a Super Admin's DENY
 * override — is hidden. Navigation only; the API enforces every permission.
 */
export default function Sidebar({ isOpen }: SidebarProps) {
  const pathname = usePathname();
  const { knownPermissions, role } = useSession();
  const { detection } = useBackendCapabilities();
  // Sidebar Menu Management (owner 2026-12-06): menus an administrator hid for this role leave the sidebar only.
  const hidden = useHiddenMenus();
  // Competitions: the backend feature AND a known permission of a sub-link (lib/competitions/rules.ts).
  const competitions = visibleCompetitionChildren("/admin", detection, knownPermissions);
  // Teacher applications: only with the backend feature AND the (known) users.manageTeachers.
  const items = [
    ...visibleNav(ADMIN_NAV, knownPermissions),
    ...(teacherApplicationsNavVisible(detection, knownPermissions) ? [ADMIN_TEACHER_APPLICATIONS] : []),
    // Notification deliveries: the backend feature AND the known email.bulkSend (lib/admin/notification-deliveries.ts).
    ...(notificationDeliveriesNavVisible(detection, knownPermissions) ? [ADMIN_NOTIFICATION_DELIVERIES] : []),
    // Forms: the backend feature AND the known forms.view (lib/admin/form-availability.ts).
    ...(formsNavVisible(detection, knownPermissions) ? [ADMIN_FORMS] : []),
    // Countries: the backend feature AND the known reference.manage (lib/countries/reference.ts).
    ...(countriesNavVisible(detection, knownPermissions) ? [ADMIN_COUNTRIES] : []),
    // Tests: the backend feature AND the known tests.view (lib/test-management/rules.ts).
    ...(testsNavVisible(detection, knownPermissions) ? [ADMIN_TESTS] : []),
    // Archive tests (owner 2026-11-29): with Tests, for those who manage tests.
    ...(testsNavVisible(detection, knownPermissions) && canSeeNavItem(ADMIN_ARCHIVE_TESTS, knownPermissions) ? [ADMIN_ARCHIVE_TESTS] : []),
    // Archived marks (owner 2026-11-29): with Tests.
    ...(testsNavVisible(detection, knownPermissions) ? [ADMIN_ARCHIVED_MARKS] : []),
    // Marking overview: the backend feature `testResults` (the dashboard API) AND the known tests.view.
    ...(markingOverviewNavVisible(detection, knownPermissions, "admin") ? [ADMIN_MARKING_OVERVIEW] : []),
    // Marks reports (owner 2026-11-29): with the tests, for those who see results (tests.viewResults).
    ...(testsNavVisible(detection, knownPermissions) && canSeeNavItem(ADMIN_MARKS_REPORTS, knownPermissions) ? [ADMIN_MARKS_REPORTS] : []),
    // Registration data: the backend feature AND the known registrationData.manage (Super Administrators).
    ...(registrationDataNavVisible(detection, knownPermissions) ? [ADMIN_REGISTRATION_DATA] : []),
    // Banks: Super Administrators only, with a backend advertising managedBanks (lib/admin/banks.ts).
    ...(banksNavVisible(detection, role) ? [ADMIN_BANKS] : []),
    ...(googleWorkspaceNavVisible(detection, role) ? [ADMIN_GOOGLE_WORKSPACE] : []),
    ...(googleContactsNavVisible(detection, role) ? [ADMIN_GOOGLE_CONTACTS] : []),
    ...(studentRequestsNavVisible(detection, role) ? [ADMIN_STUDENT_REQUESTS] : []),
    // Olympiad Camp Invitations (owner 2026-12-06): those who manage the template or send invitations.
    ...(campInvitationsNavVisible(detection, knownPermissions) ? [ADMIN_CAMP_INVITATIONS] : []),
    // Predefined e-mails (owner 2026-12-09): the backend feature AND email.bulkSend (manage) or emails.sendPredefined (send).
    ...(predefinedEmailsNavVisible(detection, knownPermissions, "admin") ? [ADMIN_PREDEFINED_EMAILS] : []),
    // Communication Groups (owner 2026-12-13): every administrator (all groups with communicationGroups.manage).
    ...(groupsNavVisible(detection) ? [ADMIN_COMMUNICATION_GROUPS] : []),
    // Newsletters (owner 2026-12-10): Super Administrators only, with a backend advertising newsletters.
    ...(newslettersNavVisible(detection, role) ? [ADMIN_NEWSLETTERS] : []),
    // The Gallery (owner 2027-01-02): Administrators (settings.manage), with a backend advertising it.
    ...(hasFeature(detection, "gallery") && canSeeNavItem(ADMIN_GALLERY, knownPermissions) ? [ADMIN_GALLERY] : []),
    // Competitions (2026-12-08): Registrations and Resources, as a group.
    ...(competitions.length ? [ADMIN_COMPETITIONS] : []),
    // Platform settings (settings.manage). Help, the user's own settings and Sign Out are in the profile menu (top right).
    ...(canSeeNavItem(ADMIN_SETTINGS, knownPermissions) ? [{ ...ADMIN_SETTINGS, label: "Platform settings" }] : []),
  ];

  // Function to check if link is active
  const isActive = (path: string) => {
    if (path === "/admin/dashboard") {
      return pathname === "/admin/dashboard";
    }
    return pathname.startsWith(path);
  };

  return (
    <aside
      className={`${isOpen ? 'w-64 px-4' : 'w-20 px-3'
        } h-full bg-brand-950 text-slate-400 flex flex-col justify-between py-6 select-none transition-all duration-300 ease-in-out`}
    >
      {/* TOP NAVIGATION LINKS */}
      <div className="flex-1 min-h-0 flex flex-col gap-3">
        {/* Title Header */}
        <div className="text-white font-bold text-center text-lg tracking-wide pb-6 border-b border-blue-900/40 whitespace-nowrap">
          {isOpen ? "ROF LMS" : "ROF"}
        </div>

        {/* What fits is shown; the rest is under "More" (all portals: app/components/shell/SidebarNav.tsx). */}
        <SidebarNav
          isOpen={isOpen}
          label="Administration"
          items={withoutHidden(items, hidden).map((item) => ({
            href: item.href, label: item.label, icon: ICONS[item.href] ?? LayoutGrid, active: isActive(item.href),
            ...(item.href === ADMIN_COMPETITIONS.href && { children: competitions.map((c) => ({ href: c.href, label: c.label, active: isActive(c.href) })) }),
          }))}
        />
      </div>

    </aside>
  );
}
