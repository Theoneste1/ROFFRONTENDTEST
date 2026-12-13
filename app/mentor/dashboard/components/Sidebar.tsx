'use client';

import React from "react";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
    LayoutGrid,
    BookOpen,
    FileText,
    ClipboardCheck,
    Network,
    FileQuestion,
    PenLine,
    Users,
    Award,
    Gauge,
    Send,
    Medal,
    Mails,
    Tent,
    MessagesSquare
} from "lucide-react";
import SidebarNav from "@/app/components/shell/SidebarNav";
import { useSession } from "@/lib/auth/session";
import { MENTOR_ARCHIVE_TESTS, MENTOR_ARCHIVED_MARKS, MENTOR_CAMP_INVITATIONS, MENTOR_COMMUNICATION_GROUPS, MENTOR_CAMP_SHARED, MENTOR_COMPETITIONS, MENTOR_MARKING, MENTOR_MARKING_OVERVIEW, MENTOR_MARKS_REPORTS, canSeeNavItem, MENTOR_NAV, MENTOR_PREDEFINED_EMAILS, MENTOR_RESULTS, MENTOR_SHARED_REPORTS, MENTOR_STUDENTS, MENTOR_TESTS, visibleNav } from "@/lib/auth/navigation";
import { coachNavVisible } from "@/lib/coaches/coach-access";
import { customReportsNavVisible } from "@/lib/reports/custom-reports";
import { testsNavVisible } from "@/lib/test-management/rules";
import { markingNavVisible } from "@/lib/test-management/marking";
import { markingOverviewNavVisible } from "@/lib/test-management/marking-overview";
import { useBackendCapabilities } from "@/lib/queries/capabilities";
import { useHiddenMenus } from "@/lib/queries/sidebar-visibility";
import { withoutHidden } from "@/lib/navigation/sidebar-visibility";
import { campInvitationsNavVisible, sharedCampNavVisible } from "@/lib/camp-invitations/rules";
import { useSharedCampInvitations } from "@/lib/queries/camp-invitations";
import { hasFeature } from "@/lib/api/capabilities";
import { predefinedEmailsNavVisible } from "@/lib/predefined-emails/rules";
import { groupsNavVisible } from "@/lib/communication-groups/rules";
import { visibleCompetitionChildren } from "@/lib/competitions/rules";

interface SidebarProps {
    isOpen: boolean;
}

const ICONS: Record<string, LucideIcon> = {
    "/mentor/dashboard": LayoutGrid,
    "/mentor/courses": BookOpen,
    "/mentor/assignments": FileText,
    "/mentor/reviews": ClipboardCheck,
    "/mentor/programme": Network,
    "/mentor/tests": FileQuestion,
    "/mentor/reports": FileQuestion,
    "/mentor/marking": PenLine,
    "/mentor/marking-overview": Gauge,
    "/mentor/students": Users,
    "/mentor/results": Award,
    "/mentor/camp-invitations": Send,
    "/mentor/camp-shared": Tent,
    "/mentor/predefined-emails": Mails,
    "/mentor/communication-groups": MessagesSquare,
    "/mentor/competitions": Medal,
};

/**
 * The coach portal menu. Items follow `GET /me/permissions`
 * (lib/auth/navigation.ts): e.g. a DENY override of reviews.grade hides
 * Reviews. Navigation only; the API enforces every permission.
 */
export default function Sidebar({ isOpen }: SidebarProps) {
    const pathname = usePathname();
    const { knownPermissions } = useSession();
    const { detection } = useBackendCapabilities();
    // Sidebar Menu Management (owner 2026-12-06): menus an administrator hid for this role leave the sidebar only.
    const hidden = useHiddenMenus();
    // Competitions: the backend feature AND a known permission of a sub-link (Head Coaches and ROF Staff; coaches may browse resources).
    const competitions = visibleCompetitionChildren("/mentor", detection, knownPermissions);
    // Shared camp invitations (owner 2026-12-11): only when an administrator shared students with this person (or on the page).
    const shared = useSharedCampInvitations(hasFeature(detection, "campManagement"));
    const showShared = sharedCampNavVisible(detection, shared.data?.invitations.length ?? 0, pathname.startsWith(MENTOR_CAMP_SHARED.href));
    // Tests: Head Coaches (tests.view) on a backend with `testManagement` (lib/test-management/rules.ts). Marking: coaches
    // (tests.mark) on a backend with `testMarking` (lib/test-management/marking.ts).
    const items = [
        ...visibleNav(MENTOR_NAV, knownPermissions),
        ...(testsNavVisible(detection, knownPermissions) ? [MENTOR_TESTS] : []),
        // Archived marks (owner 2026-11-29): Head Coaches (tests.view), with Tests.
        ...(testsNavVisible(detection, knownPermissions) ? [MENTOR_ARCHIVED_MARKS] : []),
        // Marking overview: Head Coaches (tests.view + tests.review) on a backend with `testResults` (the dashboard API).
        ...(markingOverviewNavVisible(detection, knownPermissions, "mentor") ? [MENTOR_MARKING_OVERVIEW] : []),
        // Marks reports (owner 2026-11-29): Head Coaches (tests.viewResults), for the programmes they head.
        // ... and (owner 2026-11-30) Coaches who mark: the page lists the subjects their Head Coach gave them.
        ...((testsNavVisible(detection, knownPermissions) && canSeeNavItem(MENTOR_MARKS_REPORTS, knownPermissions)) || markingNavVisible(detection, knownPermissions) ? [MENTOR_MARKS_REPORTS] : []),
        ...(markingNavVisible(detection, knownPermissions) ? [MENTOR_MARKING] : []),
        // Archive tests (owner 2026-11-29): coaches and Head Coaches who mark, for the tests of their subjects.
        ...(markingNavVisible(detection, knownPermissions) ? [MENTOR_ARCHIVE_TESTS] : []),
        // Coaches across their programmes (owner 2026-11-23): Students and Results.
        ...(coachNavVisible(detection, knownPermissions, MENTOR_STUDENTS.permission!) ? [MENTOR_STUDENTS] : []),
        ...(coachNavVisible(detection, knownPermissions, MENTOR_RESULTS.permission!) ? [MENTOR_RESULTS] : []),
        ...(customReportsNavVisible(detection, knownPermissions, false) ? [MENTOR_SHARED_REPORTS] : []),
        // Olympiad Camp Invitations (owner 2026-12-06): ROF Staff and Head Coaches given sending access.
        ...(campInvitationsNavVisible(detection, knownPermissions) ? [MENTOR_CAMP_INVITATIONS] : []),
        ...(showShared ? [MENTOR_CAMP_SHARED] : []),
        // Predefined e-mails (owner 2026-12-09): Coaches, Head Coaches and ROF Staff given sending access.
        ...(predefinedEmailsNavVisible(detection, knownPermissions, "mentor") ? [MENTOR_PREDEFINED_EMAILS] : []),
        // Communication Groups (owner 2026-12-13): the groups they belong to.
        ...(groupsNavVisible(detection) ? [MENTOR_COMMUNICATION_GROUPS] : []),
        // Competitions (2026-12-08): Registrations and Resources, as a group.
        ...(competitions.length ? [MENTOR_COMPETITIONS] : []),
    ];

    // Function to check if link is active
    const isActive = (path: string) => {
        if (path === "/mentor/dashboard") {
            return pathname === "/mentor/dashboard";
        }
        // A whole path segment: /mentor/marking must not light up on /mentor/marking-overview.
        return pathname === path || pathname.startsWith(`${path}/`);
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
                    label="Coach portal"
                    items={withoutHidden(items, hidden).map((item) => ({
                        href: item.href, label: item.label, icon: ICONS[item.href] ?? LayoutGrid, active: isActive(item.href),
                        ...(item.href === MENTOR_COMPETITIONS.href && { children: competitions.map((c) => ({ href: c.href, label: c.label, active: isActive(c.href) })) }),
                    }))}
                />
            </div>

        </aside>
    );
}
