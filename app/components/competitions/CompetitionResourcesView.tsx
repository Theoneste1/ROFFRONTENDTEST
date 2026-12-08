"use client";

/** Students' and teachers' competition resources of one category (the feature AND competitions.resources.view). */
import type { CompetitionCategory } from "@/lib/api/competitions";
import { RESOURCES_VIEW, slugOf } from "@/lib/competitions/rules";
import CompetitionsGate from "./CompetitionsGate";
import CompetitionResourceLibrary from "./CompetitionResourceLibrary";

export default function CompetitionResourcesView({ portal, category }: { portal: "/student" | "/teacher"; category: CompetitionCategory }) {
  return (
    <CompetitionsGate anyOf={[RESOURCES_VIEW]} title="Competition resources">
      <CompetitionResourceLibrary category={category} hrefFor={(c) => `${portal}/competitions/resources/${slugOf(c)}`} />
    </CompetitionsGate>
  );
}
