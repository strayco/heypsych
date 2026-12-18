/**
 * The kinds of treatment and the groups inside each kind, for the treatment
 * hubs: medications by family (the medications hub's own families), the other
 * kinds by the category their record gives. Server only (reads records,
 * once per process).
 */

import { getAllTreatmentSlugs, loadTreatment } from "@/lib/comparison/treatment-loader";
import { loadTreatmentHub, MEDICATION_FAMILIES } from "@/domains/hubs/treatment-hub";
import type { HubItem } from "@/domains/hubs/model";
import { displayTitle } from "./treatment-visuals";

export interface GroupMember {
  slug: string;
  name: string;
}

export interface KindGroup {
  id: string;
  label: string;
  description: string | null;
  members: GroupMember[];
}

/** Record category (the part after "therapy/", "alternative/"…) → group. Unlisted categories join "Other". */
const CATEGORY_GROUPS: Record<string, { id: string; label: string; categories: string[] }[]> = {
  therapy: [
    { id: "individual", label: "Individual talking therapies", categories: ["individual", "cognitive-behavioral", "cbt", "behavioral-therapy", "psychotherapy", "mindfulness", "psychodynamic", "humanistic", "existential", "narrative", "eating-disorders", "personality-disorders"] },
    { id: "trauma", label: "Trauma-focused therapies", categories: ["trauma", "trauma-focused"] },
    { id: "family", label: "Family and couples therapies", categories: ["family", "family-systems", "couples-family", "couples-therapy", "relationship", "child-family"] },
    { id: "parenting", label: "Parenting and early childhood", categories: ["parenting", "parent-training", "parent-child", "parent-infant", "infant-family", "developmental"] },
    { id: "group", label: "Group therapies", categories: ["group", "group-therapy"] },
  ],
  interventional: [
    { id: "stimulation", label: "Brain stimulation", categories: ["neuromodulation", "neurostimulation", "neurosurgical"] },
    { id: "feedback", label: "Neurofeedback and biofeedback", categories: ["neurofeedback", "biofeedback"] },
    { id: "light", label: "Light therapy", categories: ["light-therapy"] },
    { id: "ketamine", label: "Ketamine and psychedelic-assisted treatment", categories: ["psychedelic-assisted-therapy", "ketamine"] },
  ],
  alternative: [
    { id: "mind-body", label: "Mind–body and breathing practices", categories: ["mind-body", "mind-body-practice", "breathwork", "breathing-exercises", "somatic-education"] },
    { id: "creative", label: "Creative and experiential approaches", categories: ["creative-arts-therapy", "creative-arts", "expressive-arts", "sound-therapy", "experiential-therapy", "animal-assisted-therapy"] },
    { id: "traditional", label: "Traditional, manual and energy practices", categories: ["traditional-medicine", "herbal-medicine", "acupuncture", "energy-healing", "energy-therapy", "integrative-medicine", "manual-therapy"] },
    { id: "rehabilitation", label: "Rehabilitation", categories: ["occupational-therapy", "rehabilitation", "developmental-therapy"] },
  ],
  investigational: [
    { id: "psychedelic", label: "Psychedelics", categories: ["psychedelic"] },
    { id: "devices", label: "Devices and neurotechnology", categories: ["neurotechnology", "device", "neuromodulation"] },
    { id: "medicines", label: "New medicines", categories: ["pharmacological", "pharmacotherapy", "pharmacology", "novel-antidepressants"] },
    { id: "gene", label: "Gene therapy", categories: ["gene-therapy", "experimental-gene-therapy"] },
    { id: "body", label: "Gut and metabolism", categories: ["microbiome", "metabolic-psychiatry"] },
  ],
};

/** Supplements share one category, so they group by what their record says they are. */
const SUPPLEMENT_GROUPS: { id: string; label: string; match: RegExp }[] = [
  { id: "vitamins", label: "Vitamins", match: /vitamin/i },
  { id: "fatty-acids", label: "Fatty acids", match: /fatty acid|omega/i },
  { id: "minerals", label: "Minerals", match: /mineral|magnesium|zinc|iron|calcium|lithium|selenium/i },
  { id: "amino-acids", label: "Amino acids and related compounds", match: /amino acid|neurotransmitter|precursor|nucleotide/i },
  { id: "probiotics", label: "Probiotics", match: /probiotic|bacteri/i },
  { id: "botanicals", label: "Herbs, plants and fungi", match: /herb|plant|botanical|root|extract|mushroom|fung|adaptogen|flavon|polyphenol|alkaloid/i },
];

let byModality: Promise<Map<string, { slug: string; name: string; category: string; compound: string }[]>> | null = null;

function records() {
  byModality ??= (async () => {
    const map = new Map<string, { slug: string; name: string; category: string; compound: string }[]>();
    for (const slug of getAllTreatmentSlugs()) {
      const t = await loadTreatment(slug);
      if (!t?.identity?.name) continue;
      const modality = t.taxonomy?.modality ?? "treatment";
      const details = (t.clinical_profile?.modality_details as { details?: { compound_type?: unknown } } | undefined)?.details;
      const list = map.get(modality) ?? [];
      if (!list.some((r) => r.slug === t.identity.slug)) {
        list.push({ slug: t.identity.slug, name: t.identity.name, category: (t.taxonomy?.category ?? "").split("/")[1] ?? "", compound: typeof details?.compound_type === "string" ? details.compound_type : "" });
      }
      map.set(modality, list);
    }
    return map;
  })();
  return byModality;
}

const byName = (a: GroupMember, b: GroupMember) => a.name.localeCompare(b.name);

/** The groups of one kind of treatment, each with all its members, in a fixed order; "Other" last. */
export async function kindGroups(modality: string): Promise<KindGroup[]> {
  if (modality === "medication") {
    const { items } = await loadTreatmentHub("medication");
    const groups: KindGroup[] = [...MEDICATION_FAMILIES.map((f) => ({ id: f.id, label: f.label, description: f.description })), { id: "other", label: "Other medicines", description: "Medicines that don't fit the families above." }].map((f) => ({
      ...f,
      members: items.filter((i) => i.groups[0] === f.id).map((i) => ({ slug: i.href.replace("/treatments/", ""), name: i.title })),
    }));
    return groups.filter((g) => g.members.length > 0);
  }
  const list = (await records()).get(modality) ?? [];
  const out: KindGroup[] = [];
  const placed = new Set<string>();
  if (modality === "supplement") {
    for (const g of SUPPLEMENT_GROUPS) {
      const members = list.filter((r) => !placed.has(r.slug) && g.match.test(`${r.compound} ${r.name}`)).map((r) => ({ slug: r.slug, name: r.name }));
      members.forEach((m) => placed.add(m.slug));
      if (members.length) out.push({ id: g.id, label: g.label, description: null, members: members.sort(byName) });
    }
  } else {
    for (const g of CATEGORY_GROUPS[modality] ?? []) {
      const members = list.filter((r) => g.categories.includes(r.category)).map((r) => ({ slug: r.slug, name: r.name }));
      members.forEach((m) => placed.add(m.slug));
      if (members.length) out.push({ id: g.id, label: g.label, description: null, members: members.sort(byName) });
    }
  }
  const rest = list.filter((r) => !placed.has(r.slug)).map((r) => ({ slug: r.slug, name: r.name }));
  if (rest.length) out.push({ id: "other", label: out.length ? "Other" : "All", description: null, members: rest.sort(byName) });
  return out;
}

/** Example treatments named on the treatment hub, by slug; only those whose records exist are shown. */
export async function examples(slugs: string[]): Promise<GroupMember[]> {
  const out: GroupMember[] = [];
  for (const slug of slugs) {
    const t = await loadTreatment(slug);
    if (t) out.push({ slug: t.identity.slug, name: displayTitle(t) });
  }
  return out;
}

/** Hub items for search (every treatment, or one kind), with brand names and classes as search words. */
export async function hubItems(modality?: string): Promise<HubItem[]> {
  return (await loadTreatmentHub(modality)).items;
}

