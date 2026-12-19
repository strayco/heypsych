/**
 * Treatment Comparison Hub
 *
 * Unified comparison experience:
 * - No items: Shows selector/explorer with curated comparisons
 * - With items: Shows dynamic universal comparison
 *
 * URL format: /treatments/compare?items=slug1,slug2&condition=condition-slug
 */

import { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SITE_CONFIG } from "@/lib/seo/config";
import { loadTreatment, loadTreatments, parseComparisonUrl } from "@/lib/comparison/treatment-loader";
import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import { TrackComparisonView } from "@/components/analytics/TrackComparisonView";
import { Breadcrumbs, DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { ComparePicker } from "@/components/comparison/ComparePicker";
import { CompareActions } from "@/components/comparison/CompareActions";
import { TreatmentComparisonView } from "@/components/comparison/TreatmentComparisonView";
import { NextSteps, type NextStep } from "@/components/reference/treatment/NextSteps";
import { compareTreatments } from "@/domains/visual/treatment-comparison";
import { classLine, displayTitle } from "@/domains/visual/treatment-visuals";
import { curatedComparisons } from "@/domains/visual/treatment-relations";

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

/**
 * Generate metadata based on query params
 */
export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const items = (typeof params.items === "string" ? params.items : "").split(",").filter(Boolean);

  // Base metadata for empty state (selector/explorer)
  if (items.length < 2) {
    return {
      title: "Compare Treatments | Side-by-Side Analysis",
      description:
        "Compare mental health medications and therapies side by side. See differences in effectiveness, side effects, and find which treatment might be right for you.",
      alternates: {
        canonical: `${SITE_CONFIG.url}/treatments/compare`,
      },
      openGraph: {
        images: ["/images/og/heypsych.png?v=20261216"],
        title: "Treatment Comparisons",
        description: "Compare mental health medications and therapies side by side.",
      },
      // Prevent indexing of arbitrary query combinations
      robots: items.length === 1 ? { index: false, follow: true } : undefined,
    };
  }

  // Dynamic metadata for comparisons
  const treatments = await loadTreatments(items);
  const names = Array.from(treatments.values()).map((t) => t.identity.name);

  const title = `Compare ${names.join(" vs ")}`;
  const description = `Side-by-side comparison of ${names.join(", ")}. Compare effectiveness, side effects, dosing, and more.`;

  return {
    title,
    description,
    openGraph: {
      images: ["/images/og/heypsych.png?v=20261216"],
      title,
      description,
      type: "website",
    },
    // Dynamic comparisons are noindex to prevent duplicate content
    // Curated comparisons at /compare/[slug] are the canonical indexed versions
    robots: {
      index: false,
      follow: true,
    },
  };
}

/** Pairs people often weigh up; each link is a comparison of records, never a recommendation. */
const STARTING_POINTS: string[][] = [
  ["fluoxetine-prozac", "sertraline-zoloft"],
  ["bupropion-wellbutrin", "sertraline-zoloft"],
  ["dextroamphetamine-amphetamine-adderall", "lisdexamfetamine-vyvanse", "atomoxetine-strattera"],
  ["sertraline-zoloft", "cognitive-behavioral-therapy"],
  ["cognitive-behavioral-therapy", "dialectical-behavior-therapy"],
  ["sertraline-zoloft", "cognitive-behavioral-therapy", "transcranial-magnetic-stimulation"],
];

const KIND_WORD: Record<string, string> = { medication: "medication", therapy: "therapy", interventional: "procedure", supplement: "supplement", alternative: "complementary approach", investigational: "treatment in research" };

/** A name inside a list: "cognitive behavioral therapy", but "TMS" and "SSRI" stay. */
const inList = (name: string) => (/^[A-Z][a-z]/.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name);
const plural = (cls: string) => inList(cls).replace(/y$/, "ie").replace(/([^s])$/, "$1s");

function describe(records: TreatmentV3[]): string {
  const classes = records.map(classLine);
  if (classes[0] && !classes[0].includes("·") && classes.every((c) => c === classes[0])) return `${records.length === 2 ? "Two" : "Three"} ${plural(classes[0])}`;
  const kinds = [...new Set(records.map((r) => KIND_WORD[r.taxonomy?.modality ?? "medication"] ?? "treatment"))];
  return kinds.length === 1 ? `${records.length === 2 ? "Two" : "Three"} ${kinds[0]}s` : kinds.map((k, i) => `${i === 0 ? (/^[aeiou]/.test(k) ? "An" : "A") : /^[aeiou]/.test(k) ? "an" : "a"} ${k}`).join(", ").replace(/, ([^,]+)$/, " and $1");
}

function joinNames(list: string[]): string {
  return list.length <= 1 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

/** After a comparison: the condition they share and its other options, finding the person who provides them, another comparison. */
function comparisonSteps(conditions: { slug: string; name: string }[], records: TreatmentV3[]): NextStep[] {
  const steps: NextStep[] = [];
  const shared = conditions[0];
  if (shared) steps.push({ id: "condition", kicker: "The condition they share", title: shared.name, text: "How it is treated, the usual first choices with their guideline basis, and how it is assessed.", href: `/conditions/${shared.slug}#treatment` });
  const medicines = records.every((r) => (r.taxonomy?.modality ?? "medication") === "medication");
  steps.push(medicines ? { id: "care", kicker: "Find care", title: "Find a prescriber", text: "Psychiatrists and other clinicians who prescribe, and what to ask at a first appointment.", href: "/psychiatrists" } : { id: "care", kicker: "Find care", title: "Find care", text: "Kinds of help, who provides what, and how to reach them.", href: "/find-support" });
  steps.push({ id: "again", kicker: "Compare", title: "Compare other treatments", text: "Choose two to four medicines, therapies or procedures.", href: "/treatments/compare" });
  return steps;
}

function month(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

/**
 * Compare treatments. Without a selection: choose two to four, or start from
 * a common comparison. With one: what differs first (uses, timing, side
 * effects, risks, how each is taken), then what they share, the evidence and
 * the method, all from the records, with no score and no winner.
 */
export default async function ComparePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const { items } = parseComparisonUrl(
    new URLSearchParams(
      Object.entries(params)
        .filter(([, v]) => typeof v === "string")
        .map(([k, v]) => [k, v as string])
    )
  );

  let error: string | null = null;
  if (items.length === 1) error = "Choose at least two treatments to compare.";
  else if (items.length > 4) error = "Up to four treatments can be compared at once.";

  if (items.length >= 2 && items.length <= 4) {
    const records = await Promise.all(items.map((slug) => loadTreatment(slug)));
    const found = records.filter((r): r is TreatmentV3 => r !== null);
    if (found.length === items.length) {
      const model = compareTreatments(found);
      const names = model.treatments.map((t) => t.name);
      return (
        <div className="bg-canvas">
          <TrackComparisonView kind="treatment" count={found.length} />
          <header className="mx-auto max-w-[1320px] px-5 pb-8 pt-6 sm:px-8 sm:pt-8">
            <Breadcrumbs trail={[{ label: "Treatment", href: "/treatments" }, { label: "Compare", href: "/treatments/compare" }]} current={names.join(" vs ")} />
            <h1 className="hp-title mt-6 max-w-[26ch]">{joinNames(names.map((nm, i) => (i === 0 ? nm : inList(nm))))}</h1>
            <p className="mt-3 text-[18px] text-label-secondary">{describe(found)}, side by side. No scores and no winner.</p>
            <div className="mt-6">
              <CompareActions current={found.map((r) => ({ slug: r.identity.slug, name: r.identity.name, modality: r.taxonomy?.modality ?? "medication" }))} />
            </div>
          </header>
          <div className="mx-auto max-w-[1320px] px-5 pb-4 sm:px-8">
            <TreatmentComparisonView model={model} classSaid={describe(found).includes(" ") && Boolean(model.sharedClass)} />
            <p className="mt-10 text-[14px] text-label-tertiary">Educational information, not a diagnosis or medical advice.</p>
          </div>
          <NextSteps heading="Where to go next" steps={comparisonSteps(model.conditions, found)} />
        </div>
      );
    }
    const missing = items.filter((_, i) => !records[i]);
    error = `HeyPsych has no treatment at ${missing.map((m) => `“${m}”`).join(", ")}. Choose again below.`;
  }

  // Starting points that exist, named from their records.
  const curated = curatedComparisons();
  const starts: { href: string; names: string; what: string }[] = [];
  for (const slugs of STARTING_POINTS) {
    const loaded = await loadTreatments(slugs);
    if (loaded.size !== slugs.length) continue;
    const records = slugs.map((s) => loaded.get(s)!).filter(Boolean);
    if (records.length !== slugs.length) continue;
    const named = records.map(displayTitle).map((n, i) => (i === 0 ? n : inList(n)));
    starts.push({ href: `/treatments/compare?items=${slugs.join(",")}`, names: named.length === 2 ? `${named[0]} and ${named[1]}` : `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`, what: describe(records) });
  }

  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title="Compare treatments"
        tone="sky"
        seed="compare"
        trail={[{ label: "Treatment", href: "/treatments" }]}
        current="Compare"
        description="Two to four treatments side by side, on what each record holds: what each is used for, how soon it tends to help, common side effects, notable risks and how it is taken. No scores, no winner."
      >
        {error && (
          <p role="alert" className="mb-5 rounded-[18px] bg-caution-50 px-4 py-3 text-[15px] text-label-primary ring-1 ring-caution-200">
            {error}
          </p>
        )}
        <ComparePicker />
      </DirectoryIntro>

      <div className="mx-auto grid max-w-[1320px] gap-x-16 gap-y-14 px-5 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {starts.length > 0 && (
          <section aria-labelledby="starts">
            <h2 id="starts" className="hp-heading">
              Common comparisons
            </h2>
            <ul className="mt-4 border-t border-separator">
              {starts.map((s) => (
                <li key={s.href} className="border-b border-separator">
                  <Link href={s.href} className="group flex min-h-16 items-center justify-between gap-4 py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    <span>
                      <span className="block text-[17px] font-semibold text-label-primary group-hover:text-evergreen-800">{s.names}</span>
                      <span className="mt-0.5 block text-[14.5px] text-label-secondary">{s.what}</span>
                    </span>
                    <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        {curated.length > 0 && (
          <section aria-labelledby="curated">
            <h2 id="curated" className="hp-heading">
              Written comparisons
            </h2>
            <ul className="mt-4 border-t border-separator">
              {curated.map((c) => (
                <li key={c.slug} className="border-b border-separator">
                  <Link href={`/treatments/compare/${c.slug}`} className="group block py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    <span className="block text-[17px] font-semibold text-label-primary group-hover:text-evergreen-800">{c.name}</span>
                    {c.description && <span className="mt-1 block text-[15px] leading-relaxed text-label-secondary">{c.description.split(/(?<=\.)\s/)[0]}</span>}
                    {month(c.updated) && <span className="mt-1.5 block text-[13.5px] text-label-tertiary">Updated {month(c.updated)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

// Revalidate every 24 hours
export const revalidate = 86400;
