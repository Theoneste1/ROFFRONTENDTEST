import type { Metadata } from "next";
import GalleryPage from "@/app/components/gallery/GalleryPage";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Photos of Rwanda Olympiad Foundation camps, national Olympiad rounds and problem-solving workshops, by year.",
};

/** The public Gallery (owner 2027-01-02): no sign-in. */
export default function Page() {
  return <GalleryPage />;
}
