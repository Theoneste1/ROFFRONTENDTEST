'use client';

import type { ReactNode } from "react";
import PortalShell from "@/app/components/shell/PortalShell";
import Sidebar from "../dashboard/components/Sidebar";
import CampAnswerPrompt from "@/app/components/camp-invitations/CampAnswerPrompt";

/** The student portal frame (shared PortalShell: rail on desktop, drawer on phones), with the camp prompt (owner 2026-12-22). */
export default function StudentShell({ children }: { children: ReactNode }) {
    return (
        <PortalShell renderSidebar={(isOpen) => <Sidebar isOpen={isOpen} />}>
            <CampAnswerPrompt />
            {children}
        </PortalShell>
    );
}
