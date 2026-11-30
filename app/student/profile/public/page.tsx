import type { Metadata } from "next";
import MyPublicProfile from "@/app/components/students/MyPublicProfile";

export const metadata: Metadata = { title: "My public profile" };

/** Students: what other students see of my profile, my biography, the search, corrections (owner 2026-11-29). */
export default function Page() {
  return <MyPublicProfile />;
}
