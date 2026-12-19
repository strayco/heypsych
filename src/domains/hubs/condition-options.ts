/**
 * Treatment options by condition, for the treatment hubs: for each condition
 * whose guideline basis HeyPsych states (`first-choices.ts`), the usual first
 * choices (one example of each medicine group, and the psychological
 * treatments the guideline names), each with its one-line definition, the
 * basis and its sources, and where to go next (the condition's own
 * treatment options, a comparison of the first two).
 *
 * Order follows the guideline rule, never a ranking: medicines in a group are
 * similar options, and a guideline that puts a psychological treatment first
 * has it shown first. Server only (reads records, once per process).
 */

import { firstChoiceRule, type GuidelineSource } from "@/domains/treatments/first-choices";
import { getTreatmentsForCondition } from "@/domains/treatments/experience/treatments-for-condition";
import { comparisonCandidates } from "@/domains/visual/condition-visuals";
import { brandLine, classLine, definitionOf, displayTitle } from "@/domains/visual/treatment-visuals";
import { loadTreatment } from "@/lib/comparison/treatment-loader";

export interface ConditionChoice {
  slug: string;
  name: string;
  /** "medication", "therapy", "interventional"… */
  modality: string;
  summary: string | null;
}

export interface ConditionOption {
  slug: string;
  /** What people call it, for the selector: "Depression", "OCD". */
  label: string;
  /** The guideline basis of the choices shown, as first-choices.ts states it. */
  basis: string;
  sources: GuidelineSource[];
  therapyFirst: boolean;
  choices: ConditionChoice[];
  /** The first two choices side by side. */
  compareHref: string | null;
}

/** The conditions the hub offers, in the order people most often look for them. */
const CONDITIONS: { slug: string; label: string }[] = [
  { slug: "major-depressive-disorder", label: "Depression" },
  { slug: "generalized-anxiety-disorder", label: "Generalized anxiety" },
  { slug: "attention-deficit-hyperactivity-disorder", label: "ADHD" },
  { slug: "panic-disorder", label: "Panic disorder" },
  { slug: "social-anxiety-disorder", label: "Social anxiety" },
  { slug: "obsessive-compulsive-disorder", label: "OCD" },
  { slug: "posttraumatic-stress-disorder", label: "PTSD" },
  { slug: "bipolar-i-disorder", label: "Bipolar disorder" },
  { slug: "schizophrenia", label: "Schizophrenia" },
  { slug: "insomnia-disorder", label: "Insomnia" },
];

let cache: Promise<ConditionOption[]> | null = null;

async function build(): Promise<ConditionOption[]> {
  const out: ConditionOption[] = [];
  for (const c of CONDITIONS) {
    const rule = firstChoiceRule(c.slug);
    if (!rule) continue;
    const list = await getTreatmentsForCondition(c.slug);
    const picks = comparisonCandidates(list, rule.therapyFirst ?? false);
    const choices: ConditionChoice[] = [];
    for (const p of picks) {
      const record = await loadTreatment(p.slug);
      if (!record) continue;
      // A medicine's names and class say what it is; a therapy's own definition does (a medicine's often restates its name).
      const summary = p.modality === "medication" ? [brandLine(record), classLine(record)].filter(Boolean).join(" · ") || null : definitionOf(record);
      choices.push({ slug: record.identity.slug, name: displayTitle(record), modality: p.modality, summary });
    }
    if (choices.length < 2) continue;
    out.push({
      slug: c.slug,
      label: c.label,
      basis: rule.basis,
      sources: rule.sources,
      therapyFirst: rule.therapyFirst ?? false,
      choices,
      compareHref: `/treatments/compare?items=${choices[0].slug},${choices[1].slug}`,
    });
  }
  return out;
}

/** Every condition's options; a kind hub passes its modality to keep only its own kind of choice. */
export async function conditionOptions(modality?: string): Promise<ConditionOption[]> {
  cache ??= build();
  const all = await cache;
  if (!modality) return all;
  return all
    .map((o) => {
      const choices = o.choices.filter((ch) => ch.modality === modality);
      // The basis's "Shown: …" sentence describes the full set of choices; a kind hub shows only its own kind.
      const basis = o.basis.replace(/\s*Shown:[^.]*\.\s*/, " ").trim();
      return { ...o, basis, choices, compareHref: choices.length >= 2 ? `/treatments/compare?items=${choices[0].slug},${choices[1].slug}` : null };
    })
    .filter((o) => o.choices.length > 0);
}
