import { Metadata } from "next";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { TREATMENT_KINDS } from "@/components/directory/topics";
import { SITE_CONFIG } from "@/lib/seo/config";
import { HubSearch } from "@/components/treatments/hub/HubSearch";
import { CompareBand, KindRows, type KindTile } from "@/components/treatments/hub/HubParts";
import { ConditionOptions } from "@/components/treatments/hub/ConditionOptions";
import { conditionOptions } from "@/domains/hubs/condition-options";
import { examples, hubItems, kindGroups } from "@/domains/visual/treatment-groups";
import { curatedComparisons } from "@/domains/visual/treatment-relations";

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
 * The Treatment destination, built around the question people bring to it:
 * what are the options for this condition? Search first; then a condition's
 * usual first choices with their guideline basis (the composed view of the
 * hub); then the kinds of treatment as a few rows; then the way into
 * comparing two. Complete browsing lives on the kind hubs, which list every
 * treatment. Built from the local records; static.
 */
export default async function TreatmentsPage() {
  const items = await hubItems();
  const options = await conditionOptions();
  const medication = await kindGroups("medication");
  const counts = Object.fromEntries(TREATMENT_KINDS.map((k) => [k.id, items.filter((i) => i.groups.includes(k.id)).length]));
  const kind = (id: string) => TREATMENT_KINDS.find((k) => k.id === id)!;
  const tiles: KindTile[] = [
    { id: "medication", title: "Medications", href: kind("medication").href, count: counts.medication, noun: "medications", description: "Prescription medicines for mental health: antidepressants, antipsychotics, mood stabilizers, ADHD medicines and more.", art: "treatment-medication", families: medication.filter((g) => g.id !== "other").map((g) => ({ id: g.id, label: g.label, count: g.members.length })) },
    { id: "therapy", title: "Psychotherapies", href: kind("therapy").href, count: counts.therapy, noun: "therapies", description: "Talking and skills-based treatments.", art: "treatment-therapy", examples: await examples(["cognitive-behavioral-therapy", "dialectical-behavior-therapy", "emdr", "interpersonal-therapy", "acceptance-commitment-therapy", "exposure-response-prevention"]) },
    { id: "interventional", title: "Procedures and devices", href: kind("interventional").href, count: counts.interventional, noun: "procedures", description: "Brain stimulation, ketamine treatment, neurofeedback and light therapy.", art: "treatment-procedures", examples: await examples(["transcranial-magnetic-stimulation", "electroconvulsive-therapy", "iv-ketamine-infusion", "bright-light-therapy", "vagus-nerve-stimulation"]) },
    { id: "complementary", title: "Complementary approaches", href: kind("supplement").href, count: counts.supplement + counts.alternative, noun: "approaches", description: "Supplements, and practices such as meditation, breathwork and yoga, with what the evidence says.", art: "treatment-complementary", links: [{ label: "Supplements", href: kind("supplement").href, count: counts.supplement }, { label: "Lifestyle and alternative", href: kind("alternative").href, count: counts.alternative }] },
    { id: "investigational", title: "In research", href: kind("investigational").href, count: counts.investigational, noun: "treatments", description: "Treatments still being studied in clinical trials; most are not approved.", art: null, examples: await examples(["psilocybin-therapy", "mdma-assisted-psychotherapy", "glp1", "focused-ultrasound"]) },
  ];
  const starts = curatedComparisons().map((c) => ({ href: `/treatments/compare/${c.slug}`, label: c.name }));
  starts.push({ href: "/treatments/compare?items=sertraline-zoloft,cognitive-behavioral-therapy", label: "Sertraline and CBT" }, { href: "/treatments/compare?items=cognitive-behavioral-therapy,dialectical-behavior-therapy", label: "CBT and DBT" });

  return (
    <div className="bg-canvas">
      <DirectoryIntro title="Treatments" tone="sky" seed="treatments" trail={[]} description="Medicines, therapies, procedures and complementary approaches: what each is for, what to expect, and how they compare." compact />
      <HubSearch items={items} label="Search treatments" placeholder="Search by name or brand, e.g. Zoloft, CBT, TMS" noun="treatments">
        <ConditionOptions options={options} title="Treatment options for a condition" lede="The usual first choices, as the guidelines name them, and why." />
        <KindRows tiles={tiles} />
        <CompareBand starts={starts} />
      </HubSearch>
    </div>
  );
}
