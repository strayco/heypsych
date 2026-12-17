/**
 * One kind of treatment (/treatments/medications, /therapy, …), in the same
 * pattern as /treatments: the kind in its own tone, search, "what it's for"
 * chips, then every one of them (medications shelved by family, the rest
 * A–Z), and the other kinds to move sideways.
 */

import Link from "next/link";
import { ArrowLeftRight, ArrowRight } from "lucide-react";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { TopicTile } from "@/components/directory/TopicTile";
import { TREATMENT_KINDS, countOf, treatmentKindTone } from "@/components/directory/topics";
import { HubBrowser } from "@/components/hubs/HubBrowser";
import { buildGroups, topFacets } from "@/domains/hubs/model";
import { loadTreatmentHub, MEDICATION_FAMILIES } from "@/domains/hubs/treatment-hub";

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
  const { items, conditionNames } = await loadTreatmentHub(modality);
  const groups =
    modality === "medication"
      ? buildGroups(items, [
          ...MEDICATION_FAMILIES.map(({ id, label, description }) => ({ id, label, description })),
          { id: "other", label: "Other medicines", description: "Medicines that don't fit the families above." },
        ])
      : undefined;
  const facets = topFacets(items, conditionNames, 14);
  const sectioned = modality === "medication" && Boolean(groups && groups.length > 1);

  // Counts for the other kinds come from the same records as the rest of the hub.
  const all = await loadTreatmentHub();
  const others = TREATMENT_KINDS.filter((k) => k.id !== modality).map((k) => ({ ...k, count: all.items.filter((i) => i.groups.includes(k.id)).length }));

  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title={title}
        tone={treatmentKindTone(modality)}
        seed={modality}
        trail={[
          { label: "Treatment", href: "/treatments" },
          { label: "Treatments", href: "/treatments" },
        ]}
        description={description}
        compact
      />
      <HubBrowser
        items={items}
        groups={sectioned ? groups : undefined}
        facets={facets}
        groupsTitle="Families"
        sectioned={sectioned}
        facetsTitle="What it's for"
        listTitle={sectioned ? "By family" : `All ${noun}, A–Z`}
        searchLabel={`Search ${noun}`}
        searchPlaceholder={searchPlaceholder}
        noun={noun}
        footnote={`${countOf(items.length, noun)} documented. ${caution ?? "Talk with a clinician before starting or changing any treatment."}`}
      />

      <section aria-labelledby="other-kinds" className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        <div className="flex flex-col gap-4 border-t border-separator pt-10 sm:flex-row sm:items-end sm:justify-between">
          <h2 id="other-kinds" className="hp-heading text-[26px] sm:text-[30px]">
            Other kinds of treatment
          </h2>
          <Link
            href="/treatments/compare"
            className="inline-flex min-h-10 items-center gap-2 self-start text-[15px] font-semibold text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 sm:self-auto"
          >
            <ArrowLeftRight aria-hidden className="h-4 w-4" /> Compare two treatments side by side
          </Link>
        </div>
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
    </div>
  );
}
