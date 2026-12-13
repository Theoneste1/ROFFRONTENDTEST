'use client';

import { usePathname } from "next/navigation";
import { Award, FileQuestion, Mails, Medal, MessagesSquare, Table2, Tent, Users } from "lucide-react";
import SidebarNav from "@/app/components/shell/SidebarNav";
import { useSession } from "@/lib/auth/session";
import { TEACHER_CAMP_INVITATIONS, TEACHER_COMMUNICATION_GROUPS, TEACHER_COMPETITIONS, TEACHER_NAV, TEACHER_PREDEFINED_EMAILS, TEACHER_RESULTS, TEACHER_SHARED_REPORTS, TEACHER_TESTS, visibleNav } from "@/lib/auth/navigation";
import { customReportsNavVisible } from "@/lib/reports/custom-reports";
import { resultsNavVisible } from "@/lib/test-management/results";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { answerNavVisible } from "@/lib/test-management/submissions";
import { useHiddenMenus } from "@/lib/queries/sidebar-visibility";
import { withoutHidden } from "@/lib/navigation/sidebar-visibility";
import { visibleCompetitionChildren } from "@/lib/competitions/rules";
import { predefinedEmailsNavVisible } from "@/lib/predefined-emails/rules";
import { groupsNavVisible } from "@/lib/communication-groups/rules";
import { hasFeature } from "@/lib/api/capabilities";
import { schoolCampNavVisible } from "@/lib/camp-invitations/rules";
import { useSchoolCampInvitations, useSharedCampInvitations } from "@/lib/queries/camp-invitations";

/** The teacher portal menu (same look as the coach portal; items follow /me/permissions). */
export default function Sidebar({ isOpen }: { isOpen: boolean }) {
  const pathname = usePathname();
  const { knownPermissions } = useSession();
  const isActive = (href: string) => (href === "/teacher/dashboard" ? pathname === href || pathname.startsWith("/teacher/students") : pathname.startsWith(href));
  // Tests (G2): a backend with `testSubmissions` AND the known tests.submitForStudents.
  const { detection } = useBackendCapabilities();
  // Sidebar Menu Management (owner 2026-12-06): menus an administrator hid for this role leave the sidebar only.
  const hidden = useHiddenMenus();
  // Competitions (2026-12-08): the resources of each category (the feature AND competitions.resources.view).
  const competitions = visibleCompetitionChildren("/teacher", detection, knownPermissions);
  // Camp invitations (owner 2026-12-11): only for a teacher whose school has selected students (or while the page is open).
  const camp = useSchoolCampInvitations(hasFeature(detection, "campManagement"));
  // ... or students an administrator shared with them in a notice (owner 2026-12-11), shown on the same page.
  const shared = useSharedCampInvitations(hasFeature(detection, "campManagement"));
  const showCamp = schoolCampNavVisible(detection, (camp.data?.invitations.length ?? 0) + (shared.data?.invitations.length ?? 0), pathname.startsWith(TEACHER_CAMP_INVITATIONS.href));
  // Results (Phase 4): a backend with `testResults` AND the known tests.viewSchoolResults.
  const items = [
    ...visibleNav(TEACHER_NAV, knownPermissions),
    ...(answerNavVisible(detection, knownPermissions, "tests.submitForStudents") ? [TEACHER_TESTS] : []),
    ...(resultsNavVisible(detection, knownPermissions, "tests.viewSchoolResults") ? [TEACHER_RESULTS] : []),
    ...(customReportsNavVisible(detection, knownPermissions, false) ? [TEACHER_SHARED_REPORTS] : []),
    // Predefined e-mails (owner 2026-12-09): Teachers given sending access.
    ...(predefinedEmailsNavVisible(detection, knownPermissions, "teacher") ? [TEACHER_PREDEFINED_EMAILS] : []),
    ...(showCamp ? [TEACHER_CAMP_INVITATIONS] : []),
    // Communication Groups (owner 2026-12-13): the groups they belong to.
    ...(groupsNavVisible(detection) ? [TEACHER_COMMUNICATION_GROUPS] : []),
    ...(competitions.length ? [TEACHER_COMPETITIONS] : []),
  ];
  const iconOf = (href: string) => (href === TEACHER_TESTS.href ? FileQuestion : href === TEACHER_RESULTS.href ? Award : href === TEACHER_SHARED_REPORTS.href ? Table2 : href === TEACHER_COMPETITIONS.href ? Medal : href === TEACHER_PREDEFINED_EMAILS.href ? Mails : href === TEACHER_CAMP_INVITATIONS.href ? Tent : href === TEACHER_COMMUNICATION_GROUPS.href ? MessagesSquare : Users);

  return (
    <aside
      className={`${isOpen ? "w-64 px-4" : "w-20 px-3"} h-full bg-brand-950 text-slate-400 flex flex-col justify-between py-6 select-none transition-all duration-300 ease-in-out`}
    >
      <div className="flex-1 min-h-0 flex flex-col gap-3">
        <div className="text-white font-bold text-center text-lg tracking-wide pb-6 border-b border-blue-900/40 whitespace-nowrap">
          {isOpen ? "ROF LMS" : "ROF"}
        </div>
        <SidebarNav
          isOpen={isOpen}
          label="Teacher portal"
          items={withoutHidden(items, hidden).map((item) => ({
            href: item.href, label: item.label, icon: iconOf(item.href), active: isActive(item.href),
            ...(item.href === TEACHER_COMPETITIONS.href && { children: competitions.map((c) => ({ href: c.href, label: c.label, active: isActive(c.href) })) }),
          }))}
        />
      </div>
    </aside>
  );
}
