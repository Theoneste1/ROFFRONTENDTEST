import type { Metadata } from "next";
import NewslettersClient from "./NewslettersClient";

export const metadata: Metadata = { title: "Newsletters" };

/** Newsletters (owner 2026-12-10): the Super Administrator's drafts. */
export default function Page() {
  return <NewslettersClient />;
}
