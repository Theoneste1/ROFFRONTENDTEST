"use client";

/**
 * On the marking screens (owner 2026-11-30, §13): a Coach or Head Coach who marks the subject records "Suspected to
 * Cheat" (with a short note when Yes) and "Coming to Camp" for the paper they are looking at. The marks never change.
 */
import { useState } from "react";
import { markingFlagsApi } from "@/lib/api/marks-reports";
import { btnSecondary } from "@/app/admin/components/adminUi";
import PaperFlagsDialog from "./PaperFlagsDialog";

export default function PaperFlagsButton({ code, className = "" }: { code: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`${btnSecondary} ${className}`} onClick={() => setOpen(true)} data-testid="paper-flags-open">
        Suspected to Cheat / Coming to Camp
      </button>
      {open && (
        <PaperFlagsDialog paperCode={code} queryKey={["marking", "paper-flags", code]}
          load={() => markingFlagsApi.flags(code)} save={(c) => markingFlagsApi.setFlags(code, c)} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
