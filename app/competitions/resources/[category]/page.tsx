import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PublicCompetitionResources from "@/app/components/competitions/PublicCompetitionResources";
import { CATEGORY_LABEL, categoryFromSlug } from "@/lib/competitions/rules";

export async function generateMetadata({ params }: PageProps<"/competitions/resources/[category]">): Promise<Metadata> {
  const category = categoryFromSlug((await params).category);
  return {
    title: category ? `${CATEGORY_LABEL[category]} · Competition resources` : "Competition resources",
    description: "Model questions, past papers and other resources for the Rwanda Olympiad Foundation Mathematics, Physics and Computing competitions.",
  };
}

/** Public (owner 2026-12-08): the published competition resources of one category (primary | juniors | seniors), no sign-in. */
export default async function PublicCompetitionCategoryPage({ params }: PageProps<"/competitions/resources/[category]">) {
  const category = categoryFromSlug((await params).category);
  if (!category) notFound();
  return <PublicCompetitionResources category={category} />;
}
