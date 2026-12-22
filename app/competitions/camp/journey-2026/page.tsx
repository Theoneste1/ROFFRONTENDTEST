import type { Metadata } from "next";
import CampJourneyBook from "@/app/components/camp/CampJourneyBook";

export const metadata: Metadata = {
  title: "The Journey to the ROF December Camp 2026 · Rwanda Olympiad Foundation",
  description: "From 56,000+ students to Rwanda's next generation of international Olympiad representatives: the ROF selection journey, read page by page.",
};

/** Public (owner 2026-12-22): the December Camp 2026 journey as a book; linked from the homepage footer. */
export default function CampJourneyPage() {
  return <CampJourneyBook />;
}
