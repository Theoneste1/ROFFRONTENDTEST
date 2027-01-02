import type { Metadata } from "next";
import GalleryAdmin from "./GalleryAdmin";

export const metadata: Metadata = { title: "Gallery" };

/** Admin → Gallery (owner 2027-01-02): the photos of the public Gallery page. */
export default function Page() {
  return <GalleryAdmin />;
}
