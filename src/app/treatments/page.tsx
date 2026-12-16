import { Metadata } from "next";
import Link from "next/link";
import { loadTreatmentHub } from "@/domains/hubs/treatment-hub";
import { ArrowLeftRight } from "lucide-react";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { TREATMENT_KINDS, treatmentKindTone } from "@/components/directory/topics";
import { HubBrowser } from "@/components/hubs/HubBrowser";
import { buildGroups, topFacets } from "@/domains/hubs/model";
import { SITE_CONFIG } from "@/lib/seo/config";

/**
 * Server Component - Pre-fetches all treatments on the server for instant page load
 * Includes complete SEO metadata for treatments hub page
 */

// Generate SEO metadata for treatments hub page
export const metadata: Metadata = {
  title: "Mental Health Treatments | Medications, Therapy & Evidence-Based Options",
  description:
    "Explore evidence-based mental health treatments including medications, psychotherapy, interventional treatments, and alternative approaches. Find the right treatment option.",
  keywords:
    "mental health treatment, psychiatric medication, psychotherapy, therapy types, antidepressants, mood stabilizers, CBT, DBT, EMDR, TMS, ketamine therapy",
  alternates: {
    canonical: `${SITE_CONFIG.url}/treatments`,
  },
  openGraph: {
    images: ["/images/og/heypsych.png?v=20261216"],
    title: "Mental Health Treatments",
    description:
      "Evidence-based mental health treatments: medications, psychotherapy, interventional options, and alternative approaches.",
    url: `${SITE_CONFIG.url}/treatments`,
    type: "website",
    siteName: SITE_CONFIG.name,
  },
  twitter: {
    images: ["/images/og/heypsych.png?v=20261216"],
    card: "summary_large_image",
    title: "Mental Health Treatments",
    description:
      "Explore evidence-based mental health treatments: medications, therapy, and interventional options.",
  },
};

/**
 * Treatments hub. Built from the same local files as the treatment pages, so
 * every one of them is listed (the old database query stopped at 500).
 * Static: the files only change on deploy.
 */
export default async function TreatmentsPage() {
  const { items, conditionNames } = await loadTreatmentHub();
  const groups = buildGroups(items, TREATMENT_KINDS);
  const facets = topFacets(items, conditionNames, 14);

  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title="Treatments"
        tone="sage"
        seed="treatments"
        trail={[{ label: "Reference", href: "/browse" }]}
        description="Therapy, medication, and other approaches, with what the evidence says about each and how they compare."
        compact
      />
      <HubBrowser
        items={items}
        groups={groups}
        groupTones={Object.fromEntries(groups.map((g) => [g.id, treatmentKindTone(g.id)]))}
        groupMeta={Object.fromEntries(TREATMENT_KINDS.map((k) => [k.id, k.noun]))}
        featured={2}
        facets={facets}
        groupsTitle="Kinds of treatment"
        facetsTitle="Find treatments for a condition"
        listTitle="Every treatment, A–Z"
        searchLabel="Search treatments"
        searchPlaceholder="Search by name or brand, e.g. Zoloft, CBT, TMS"
        noun="treatments"
        searchExtras={
          <Link
            href="/treatments/compare"
            className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-evergreen-800 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            <ArrowLeftRight aria-hidden className="h-4 w-4" /> Compare two
          </Link>
        }
        footnote={`${items.length} treatments documented. Compare any two side by side, for example Lexapro and Zoloft, or CBT and DBT. Talk with a clinician before starting or changing any treatment.`}
      />
    </div>
  );
}
