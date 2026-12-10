import type { Metadata } from "next";
import NewsletterEditor from "./NewsletterEditor";

export const metadata: Metadata = { title: "Newsletter" };

/** Newsletters (owner 2026-12-10): one draft, edited section by section with a live preview. */
export default async function NewsletterPage({ params }: PageProps<"/admin/newsletters/[id]">) {
  const { id } = await params;
  return <NewsletterEditor id={id} />;
}
