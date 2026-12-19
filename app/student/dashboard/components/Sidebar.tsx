'use client';

import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Trophy,
  BookOpen,
  FileText,
  Library,
  FileQuestion,
  Award,
  Users,
  Medal,
  Tent,
  MessagesSquare,
} from "lucide-react";
import { useSession } from "@/lib/auth/session";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { STUDENT_ASSIGNMENTS, STUDENT_CAMP_INVITATIONS, STUDENT_COMMUNICATION_GROUPS, STUDENT_COMPETITIONS, STUDENT_COURSES, STUDENT_DASHBOARD, STUDENT_FIND_STUDENTS, STUDENT_LEADERBOARD, STUDENT_RESOURCES, STUDENT_RESULTS, STUDENT_TESTS } from "@/lib/auth/navigation";
import { useHiddenMenus } from "@/lib/queries/sidebar-visibility";
import { withoutHidden } from "@/lib/navigation/sidebar-visibility";
import { resultsNavVisible } from "@/lib/test-management/results";
import { answerNavVisible } from "@/lib/test-management/submissions";
import { visibleCompetitionChildren } from "@/lib/competitions/rules";
import { hasFeature } from "@/lib/api/capabilities";
import { studentCampNavVisible } from "@/lib/camp-invitations/rules";
import { groupsNavVisible } from "@/lib/communication-groups/rules";
import { useMyCampInvitations } from "@/lib/queries/camp-invitations";
import SidebarNav from "@/app/components/shell/SidebarNav";

interface SidebarProps {
  isOpen: boolean;
}

export default function Sidebar({ isOpen }: SidebarProps) {
  const pathname = usePathname();
  // Shown while permissions load (menus follow /me/permissions once known); the API enforces access.
  const { knownPermissions } = useSession();
  const showResources = !knownPermissions || knownPermissions.has("resources.view");
  // My tests: a backend with `testSubmissions` AND the known tests.submit (lib/test-management/submissions.ts).
  const { detection } = useBackendCapabilities();
  const showTests = answerNavVisible(detection, knownPermissions, "tests.submit");
  // My results: a backend with `testResults` AND the known tests.viewOwnResults (lib/test-management/results.ts).
  const showResults = resultsNavVisible(detection, knownPermissions, "tests.viewOwnResults");
  // Sidebar Menu Management (owner 2026-12-06): menus an administrator hid for this role leave the sidebar only.
  const hidden = useHiddenMenus();
  // Competitions: Primary School, Juniors, Seniors (the feature AND competitions.resources.view).
  const competitions = visibleCompetitionChildren("/student", detection, knownPermissions);
  // Camp invitations (owner 2026-12-10): only for a student who has one (or while the page is open).
  const campInvitations = useMyCampInvitations(hasFeature(detection, "studentCampInvitations"));
  const showCamp = studentCampNavVisible(detection, campInvitations.data?.length ?? 0, pathname.startsWith(STUDENT_CAMP_INVITATIONS.href));

  // Function to check if link is active
  const isActive = (path: string) => {
    if (path === "/student/dashboard") {
      return pathname === "/student/dashboard";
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

        <SidebarNav
          isOpen={isOpen}
          label="Student portal"
          items={withoutHidden([
            { href: STUDENT_DASHBOARD.href, label: STUDENT_DASHBOARD.label, icon: LayoutGrid, active: isActive(STUDENT_DASHBOARD.href) },
            // Camp invitations (owner 2026-12-19): high in the menu, so a student sees them as soon as they sign in — never under "More".
            ...(showCamp ? [{ href: STUDENT_CAMP_INVITATIONS.href, label: STUDENT_CAMP_INVITATIONS.label, icon: Tent, active: isActive(STUDENT_CAMP_INVITATIONS.href) }] : []),
            { href: STUDENT_LEADERBOARD.href, label: STUDENT_LEADERBOARD.label, icon: Trophy, active: isActive(STUDENT_LEADERBOARD.href) },
            { href: STUDENT_COURSES.href, label: STUDENT_COURSES.label, icon: BookOpen, active: isActive(STUDENT_COURSES.href) },
            ...(showResources ? [{ href: STUDENT_RESOURCES.href, label: STUDENT_RESOURCES.label, icon: Library, active: isActive(STUDENT_RESOURCES.href) }] : []),
            {
              href: STUDENT_ASSIGNMENTS.href, label: STUDENT_ASSIGNMENTS.label, icon: FileText, active: isActive(STUDENT_ASSIGNMENTS.href),
              children: [
                { href: "/student/assignments", label: "All Assignments", active: pathname === "/student/assignments" },
                { href: "/student/assignments/results", label: "Results", active: pathname === "/student/assignments/results" },
              ],
            },
            ...(showTests ? [{ href: STUDENT_TESTS.href, label: STUDENT_TESTS.label, icon: FileQuestion, active: isActive(STUDENT_TESTS.href) }] : []),
            ...(showResults ? [{ href: STUDENT_RESULTS.href, label: STUDENT_RESULTS.label, icon: Award, active: isActive(STUDENT_RESULTS.href) }] : []),
            // Student public profiles (owner 2026-11-29): find other participants. "My public profile" is in the profile
            // menu (owner 2026-12-19), not in the sidebar.
            { href: STUDENT_FIND_STUDENTS.href, label: STUDENT_FIND_STUDENTS.label, icon: Users, active: isActive(STUDENT_FIND_STUDENTS.href) },
            // Communication Groups (owner 2026-12-13): the groups they belong to.
            ...(groupsNavVisible(detection) ? [{ href: STUDENT_COMMUNICATION_GROUPS.href, label: STUDENT_COMMUNICATION_GROUPS.label, icon: MessagesSquare, active: isActive(STUDENT_COMMUNICATION_GROUPS.href) }] : []),
            ...(competitions.length
              ? [{
                  href: STUDENT_COMPETITIONS.href, label: STUDENT_COMPETITIONS.label, icon: Medal, active: isActive(STUDENT_COMPETITIONS.href),
                  children: competitions.map((c) => ({ href: c.href, label: c.label, active: isActive(c.href) })),
                }]
              : []),
          ], hidden)}
        />
      </div>

    </aside>
  );
}