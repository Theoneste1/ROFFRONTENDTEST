import type { Metadata } from "next";
import PublicCampListPage from "@/app/components/camp-invitations/PublicCampListPage";

export const metadata: Metadata = {
  title: "December Camp 2026 List",
  description: "The Rwanda Olympiad Foundation December Camp 2026 list: Mathematics, Physics and Computing.",
  // Children's names and pictures: not shown in search engines (the page stays open to anyone with the link or the menu).
  robots: { index: false, follow: false },
};

/** Public (owner 2026-12-22): Competitions → Camp → December 2026 List, no sign-in. */
export default function December2026CampListPage() {
  return <PublicCampListPage />;
}
