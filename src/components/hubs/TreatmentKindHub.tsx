/**
 * One kind of treatment (/treatments/medications, /therapy, …), in the same
 * pattern as /treatments: title and one line beside the kind's picture,
 * search, then (for medicines and therapies) the usual first choices for a
 * condition with their guideline basis, the kind's groups (medicines by
 * family, the rest by approach) with their members, the way into comparing
 * two, the other kinds, and every one of them A–Z last.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { TopicTile } from "@/components/directory/TopicTile";
import { TREATMENT_KINDS, countOf, treatmentKindTone } from "@/components/directory/topics";
import { Illustration } from "@/components/illustrations/Illustration";
import { ILLUSTRATIONS, type IllustrationId } from "@/lib/illustrations/registry";
import { HubSearch } from "@/components/treatments/hub/HubSearch";
import { AllAZ, CompareBand, GroupsView } from "@/components/treatments/hub/HubParts";
import { hubItems, kindGroups } from "@/domains/visual/treatment-groups";
import { ConditionOptions } from "@/components/treatments/hub/ConditionOptions";
import { conditionOptions } from "@/domains/hubs/condition-options";

const ART: Record<string, IllustrationId | null> = {
  medication: "treatment-medication",
  therapy: "treatment-therapy",
  interventional: "treatment-procedures",
  supplement: "treatment-complementary",
  alternative: "treatment-complementary",
  investigational: null,
};

const GROUPS_TITLE: Record<string, string> = {
  medication: "By family",
  therapy: "By approach",
  interventional: "By kind",
  supplement: "By what they are",
  alternative: "By kind of practice",
  investigational: "By area of research",
};

const STARTS: Record<string, { href: string; label: string }[]> = {
  medication: [
    { href: "/treatments/compare/lexapro-vs-zoloft", label: "Lexapro vs Zoloft" },
    { href: "/treatments/compare?items=fluoxetine-prozac,sertraline-zoloft", label: "Fluoxetine and sertraline" },
    { href: "/treatments/compare?items=dextroamphetamine-amphetamine-adderall,lisdexamfetamine-vyvanse,atomoxetine-strattera", label: "Three ADHD medicines" },
  ],
  therapy: [{ href: "/treatments/compare?items=cognitive-behavioral-therapy,dialectical-behavior-therapy", label: "CBT and DBT" }, { href: "/treatments/compare?items=cognitive-behavioral-therapy,emdr", label: "CBT and EMDR" }],
};

/** "therapies" → "therapy", "approaches" → "approach". */
const singular = (noun: string) => noun.replace(/ies$/, "y").replace(/ches$/, "ch").replace(/s$/, "");

export async function TreatmentKindHub({
  modality,
  title,
  description,
  noun,
  searchPlaceholder,
  caution,
}: {
  modality: string;
  title: string;
  description: string;
  noun: string;
  searchPlaceholder: string;
  /** One quiet line under the intro, e.g. for investigational treatments. */
  caution?: string;
}) {
  const items = await hubItems(modality);
  const groups = await kindGroups(modality);
  const all = await hubItems();
  const others = TREATMENT_KINDS.filter((k) => k.id !== modality).map((k) => ({ ...k, count: all.filter((i) => i.groups.includes(k.id)).length }));
  const art = ART[modality];
  // Medicines and therapies are the kinds guidelines name as first choices; their hubs open on that question.
  const byCondition = modality === "medication" || modality === "therapy" ? await conditionOptions(modality) : [];

  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title={title}
        tone={treatmentKindTone(modality)}
        seed={modality}
        trail={[{ label: "Treatment", href: "/treatments" }]}
        description={description}
        footnote={caution ? `${countOf(items.length, noun)} documented. ${caution}` : undefined}
        aside={
          art ? (
            <div aria-hidden className="overflow-hidden rounded-[28px]" style={{ backgroundColor: ILLUSTRATIONS[art].ground, ["--focus" as string]: ILLUSTRATIONS[art].focus }}>
              <Illustration id={art} priority className="aspect-[4/3] h-full w-full object-cover [object-position:var(--focus)]" sizes="400px" />
            </div>
          ) : undefined
        }
        compact
      />
      <HubSearch items={items} label={`Search ${noun}`} placeholder={searchPlaceholder} noun={noun}>
        {byCondition.length > 0 && (
          <ConditionOptions
            options={byCondition}
            title={modality === "medication" ? "Medicines for a condition" : "Therapies for a condition"}
            lede={modality === "medication" ? "The medicines guidelines name as usual first choices, and why." : "The psychological treatments guidelines name as usual first choices, and why."}
          />
        )}
        <GroupsView title={GROUPS_TITLE[modality] ?? "By kind"} groups={groups.length > 1 ? groups : []} />
        <CompareBand starts={STARTS[modality] ?? []} />
        <section aria-labelledby="other-kinds" className="mx-auto max-w-[1320px] px-5 pt-14 sm:px-8 sm:pt-16">
          <h2 id="other-kinds" className="hp-heading">
            Other kinds of treatment
          </h2>
          <ul className="mt-6 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-5">
            {others.map((k) => (
              <li key={k.id}>
                <TopicTile title={k.label} href={k.href} tone={treatmentKindTone(k.id)} meta={k.count ? countOf(k.count, k.noun) : null} seed={k.id} size="compact" className="h-full" />
              </li>
            ))}
          </ul>
          <Link href="/treatments" className="mt-5 inline-flex min-h-10 items-center gap-1.5 text-[14.5px] font-medium text-evergreen-700 hover:text-evergreen-900">
            All treatments <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </section>
        <AllAZ title={`Every ${singular(noun)}, A–Z`} items={items.map((i) => ({ href: i.href, title: i.title }))} />
      </HubSearch>
    </div>
  );
}
