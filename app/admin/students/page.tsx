import { Suspense } from "react";
import { LoadingBlock } from "@/app/components/ui/feedback";
import StudentsClient from "./StudentsClient";

export default function StudentsPage() {
  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 md:p-10 text-gray-800 font-sans">
      <Suspense fallback={<LoadingBlock />}>
        <StudentsClient />
      </Suspense>
    </div>
  );
}
