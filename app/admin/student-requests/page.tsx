import type { Metadata } from "next";
import StudentRequestsClient from "./StudentRequestsClient";

export const metadata: Metadata = { title: "Student Requests" };

export default function Page() {
  return <StudentRequestsClient />;
}
