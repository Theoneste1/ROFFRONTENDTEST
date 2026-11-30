import type { Metadata } from "next";
import FindStudents from "@/app/components/students/FindStudents";

export const metadata: Metadata = { title: "Find students" };

/** Students: find other Olympiad participants who chose to be found (owner 2026-11-29). */
export default function Page() {
  return <FindStudents />;
}
