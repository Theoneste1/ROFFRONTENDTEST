import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CompetitionResourcesView from "@/app/components/competitions/CompetitionResourcesView";
import { CATEGORY_LABEL, categoryFromSlug } from "@/lib/competitions/rules";

export async function generateMetadata({ params }: PageProps<"/teacher/competitions/resources/[category]">): Promise<Metadata> {
  const category = categoryFromSlug((await params).category);
  return { title: category ? `${CATEGORY_LABEL[category]} · Competition resources` : "Competition resources" };
}

/** Competition resources of one category (primary | juniors | seniors), published only. */
export default async function TeacherCompetitionCategoryPage({ params }: PageProps<"/teacher/competitions/resources/[category]">) {
  const category = categoryFromSlug((await params).category);
  if (!category) notFound();
  return <CompetitionResourcesView portal="/teacher" category={category} />;
}
