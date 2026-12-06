import { Suspense } from "react";
import { LoadingBlock } from "@/app/components/ui/feedback";
import AssignmentsClient from "./AssignmentsClient";

export default function AssignmentsPage() {
  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 md:p-10 text-gray-800 font-sans">
      <Suspense fallback={<LoadingBlock />}>
        <AssignmentsClient />
      </Suspense>
    </div>
  );
}
