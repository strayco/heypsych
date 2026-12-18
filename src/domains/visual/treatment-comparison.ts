/**
 * Two to four treatment records → a decision-first comparison.
 *
 * What differs comes first, on the dimensions that change a decision: what
 * each is used (or approved) for, how soon it tends to help, its common side
 * effects with the record's rates, its notable risks, and how it is taken.
 * Then what they share, stated only when it is true of all of them, and the
 * evidence each record gives. Nothing is scored and there is no overall
 * winner: a cell is the record's own words, or says the record is silent.
 * Pure; the page loads the records.
 */

import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import { buildTreatmentExperience, type ConditionUse } from "@/domains/treatments/experience/model";
import {
  boxedPlainOf,
  classLine,
  conditionLabel,
  courseOf,
  displayTitle,
  doNotCombineOf,
  evidenceOf,
  groupedUses,
  howTaken,
  isDrugLike,
  rateOf,
  risksOf,
  sentences,
  sourcesOf,
  onsetClause,
  treatmentKind,
  type TreatmentKind,
} from "./treatment-visuals";

export interface ComparedTreatment {
  slug: string;
  name: string;
  kind: TreatmentKind;
  /** "SSRI antidepressant", "Psychotherapy" */
  classLine: string | null;
}

export interface CellItem {
  text: string;
  /** Shared by every treatment compared. */
  shared?: boolean;
  /** A figure or note printed beside the item ("26 in 100"). */
  note?: string | null;
}

export interface ComparisonCell {
  /** A short label above the cell's content ("FDA-approved for", "A course"). */
  label?: string | null;
  items: CellItem[];
  /** Plain text when the dimension is one statement. */
  text?: string | null;
  /** Set when the record holds nothing for this dimension, or it does not apply. */
  empty?: "unknown" | "na";
  emptyText?: string;
}

export interface DifferenceRow {
  id: "uses" | "timing" | "effects" | "risks" | "taken";
  label: string;
  cells: ComparisonCell[];
}

export interface TreatmentComparisonModel {
  treatments: ComparedTreatment[];
  /** One plain sentence on how their uses differ, or null. */
  usesSummary: string | null;
  rows: DifferenceRow[];
  /** Statements true of every treatment compared. */
  shared: string[];
  evidence: { slug: string; name: string; text: string | null; placeInCare: string | null; sources: number }[];
  /** Each record's last update, for the method note. */
  updated: { name: string; date: string | null }[];
}

const norm = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const conditionKey = (u: ConditionUse) => (u.hasPage ? `page:${u.slug}` : `name:${norm(u.name)}`);
/**
 * Side effects match on their first word ("Nausea and GI upset" ~ "Nausea"),
 * or their first two when the first says only which way something moves
 * ("Weight gain" is not "Weight loss").
 */
const GENERIC_FIRST = /^(weight|increased|decreased|low|high|dry|blurred|loss|change|changes|trouble|blood|heart|skin|muscle|stomach|appetite|sleep)$/;
const effectKey = (e: string) => {
  const words = norm(e.split(/[/(,]/)[0] ?? e).split(" ").filter(Boolean);
  return GENERIC_FIRST.test(words[0] ?? "") ? words.slice(0, 2).join(" ") : words[0] ?? "";
};

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

const inSentence = (name: string) => (/^[A-Z]{2,}\b/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));
/** "SSRI antidepressant" → "SSRI antidepressants"; "Psychotherapy" → "psychotherapies". */
const plural = (cls: string) => inSentence(cls).replace(/y$/, "ie").replace(/([^s])$/, "$1s");

function month(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function compareTreatments(records: TreatmentV3[]): TreatmentComparisonModel {
  const items = records.map((t) => {
    const x = buildTreatmentExperience(t);
    const kind = treatmentKind(t);
    const groups = groupedUses(x, kind);
    return { t, x, kind, groups, risks: risksOf(t, x), course: courseOf(t) };
  });
  const treatments: ComparedTreatment[] = items.map(({ t, kind }) => ({ slug: t.identity.slug, name: displayTitle(t), kind, classLine: classLine(t) }));
  const all = items.length;

  // Uses: the main uses of each (approved ones, for medicines that flag them), marked where every treatment shares them.
  const mainUses = items.map(({ groups }) => [...groups.main, ...groups.other]);
  const useCount = new Map<string, number>();
  for (const list of mainUses) for (const key of new Set(list.map(conditionKey))) useCount.set(key, (useCount.get(key) ?? 0) + 1);
  const sharedUse = (u: ConditionUse) => (useCount.get(conditionKey(u)) ?? 0) === all;
  const usesRow: DifferenceRow = {
    id: "uses",
    label: "What it is used for",
    cells: items.map(({ kind, groups }, i) => {
      const list = mainUses[i];
      const label = isDrugLike(kind) && groups.approved ? "FDA-approved for" : kind === "therapy" || kind === "complementary" ? "Commonly used for" : "Used for";
      if (list.length === 0) {
        return groups.extra.length
          ? { label: isDrugLike(kind) ? "Used off-label for" : "Also used for", items: groups.extra.map((u) => ({ text: conditionLabel(u.name) })) }
          : { items: [], empty: "unknown" as const, emptyText: "Not in HeyPsych’s records" };
      }
      const sorted = [...list].sort((a, b) => Number(sharedUse(b)) - Number(sharedUse(a)));
      return { label, items: sorted.map((u) => ({ text: conditionLabel(u.name), shared: all > 1 && sharedUse(u) })) };
    }),
  };

  // The difference in one sentence, from the same sets.
  let usesSummary: string | null = null;
  const sharedNames = mainUses[0]?.filter(sharedUse).map((u) => inSentence(conditionLabel(u.name))) ?? [];
  const onlies = items.map(({ groups, kind }, i) => ({ name: treatments[i].name, approved: isDrugLike(kind) && groups.approved, only: mainUses[i].filter((u) => !sharedUse(u)).map((u) => inSentence(conditionLabel(u.name))) }));
  if (all >= 2 && mainUses.every((l) => l.length > 0)) {
    const verb = items.every(({ kind, groups }) => isDrugLike(kind) && groups.approved) ? "are FDA-approved for" : "are used for";
    const parts: string[] = [];
    if (sharedNames.length) parts.push(`${all === 2 ? "Both" : "All"} ${verb} ${joinNames(sharedNames)}.`);
    for (const o of onlies) if (o.only.length) parts.push(`Only ${inSentence(o.name)} ${o.approved ? "is approved for" : "is used for"} ${joinNames(o.only.slice(0, 5))}${o.only.length > 5 ? ` and ${o.only.length - 5} more` : ""}.`);
    usesSummary = parts.length ? parts.join(" ") : null;
  }

  // How soon it helps: the record's own timing; a therapy's course length when it has no onset.
  const timingRow: DifferenceRow = {
    id: "timing",
    label: "How soon it tends to help",
    cells: items.map(({ t, course }) => {
      // When people first notice a difference, so every cell in the row means the same thing.
      const when = onsetClause(t);
      if (when) return { items: [], text: when };
      if (course?.length) return { label: "A course", items: [], text: course.length };
      return { items: [], empty: "unknown" as const, emptyText: "Not in HeyPsych’s records" };
    }),
  };

  // Common side effects with the record's rates; shared ones marked.
  const effectLists = items.map(({ x, risks }) =>
    risks.tiers.length ? risks.tiers.flatMap((tier) => tier.items.map((e) => ({ effect: e, note: tier.label }))) : x.sideEffects.map((e) => ({ effect: e.effect, note: rateOf(e.incidence).text }))
  );
  const effectCount = new Map<string, number>();
  for (const list of effectLists) for (const key of new Set(list.map((e) => effectKey(e.effect)))) effectCount.set(key, (effectCount.get(key) ?? 0) + 1);
  const effectsRow: DifferenceRow = {
    id: "effects",
    label: "Common side effects",
    cells: effectLists.map((list) =>
      list.length
        ? { items: list.slice(0, 5).map((e) => ({ text: e.effect, note: e.note, shared: all > 1 && (effectCount.get(effectKey(e.effect)) ?? 0) === all })) }
        : { items: [], empty: "unknown" as const, emptyText: "Not in HeyPsych’s records" }
    ),
  };

  // Notable risks: a boxed warning, the record's serious risks, what it is not taken with.
  const risksRow: DifferenceRow = {
    id: "risks",
    label: "Notable risks",
    cells: items.map(({ t, x, risks }) => {
      const list: CellItem[] = [];
      const boxed = boxedPlainOf(x);
      if (boxed) list.push({ text: `Boxed warning: ${boxed}` });
      for (const w of risks.serious.slice(0, 3)) list.push({ text: w.headline });
      const never = doNotCombineOf(t);
      if (never.length) list.push({ text: `Not taken with ${joinNames(never.map(inSentence))}` });
      if (!list.length && risks.contraindications.absolute.length) list.push({ text: `Usually not used when: ${risks.contraindications.absolute.join("; ")}` });
      return list.length ? { items: list } : { items: [], empty: "unknown" as const, emptyText: "Not in HeyPsych’s records" };
    }),
  };

  // How it is taken: route and rhythm for medicines; sessions and formats for the rest.
  const takenRow: DifferenceRow = {
    id: "taken",
    label: "How it is taken",
    cells: items.map(({ t, course }) => {
      const taken = howTaken(t);
      if (taken) return { items: [], text: taken };
      if (course) {
        const formats = course.formats.map((f, i) => (i === 0 ? f : inSentence(f)));
        const bits = [course.frequency, course.sessionLength ? `sessions of ${course.sessionLength}` : null, formats.length ? joinNames(formats).replace(/ and ([^,]+)$/, " or $1") : null].filter(Boolean);
        if (bits.length) return { items: [], text: bits.join("; ") };
      }
      return { items: [], empty: "unknown" as const, emptyText: "Not in HeyPsych’s records" };
    }),
  };

  // What they share, stated only when true of all.
  const shared: string[] = [];
  const both = all === 2 ? "Both" : "All";
  const classes = treatments.map((tr) => tr.classLine);
  if (classes[0] && !classes[0].includes("·") && classes.every((c) => c === classes[0])) shared.push(`${both} are ${plural(classes[0])}.`);
  if (sharedNames.length) shared.push(`${both} are used for ${joinNames(sharedNames)}.`);
  // Each shared side effect by its shortest name across the records ("nausea", not "nausea and GI upset").
  const sharedKeys = [...new Set(effectLists[0]?.map((e) => effectKey(e.effect)).filter((k) => (effectCount.get(k) ?? 0) === all) ?? [])];
  const commonEffects = sharedKeys.map((k) => effectLists.flat().filter((e) => effectKey(e.effect) === k).map((e) => e.effect).sort((a, b) => a.length - b.length)[0]).filter(Boolean).map(inSentence);
  if (all > 1 && commonEffects.length) shared.push(`${both} list ${joinNames(commonEffects.slice(0, 4))} among common side effects.`);
  const boxes = items.map(({ x }) => boxedPlainOf(x));
  if (boxes.every(Boolean)) shared.push(boxes.every((b) => b === boxes[0]) ? `${both} carry the same boxed warning: ${boxes[0]}` : `${both} carry a boxed warning.`);
  const access = records.map((t) => t.clinical_profile?.access ?? {});
  if (access.every((a) => a.generic_available === true)) shared.push(`${both} are available as generics.`);
  if (items.every(({ kind }) => kind === "medication") && access.every((a) => a.prescription_required === true)) shared.push(`${both} need a prescription.`);
  const routes = items.map(({ t }) => howTaken(t)?.split(",")[0] ?? null);
  if (routes[0] && routes.every((r) => r === routes[0])) shared.push(`${both} are taken the same way: ${routes[0].replace(/^./, (c) => c.toLowerCase())}.`);

  const evidence = items.map(({ t }, i) => {
    const ev = evidenceOf(t);
    return {
      slug: t.identity.slug,
      name: treatments[i].name,
      text: ev?.level ?? ev?.efficacy?.text ?? null,
      placeInCare: ev?.placeInCare ? sentences(ev.placeInCare, 2) : null,
      sources: sourcesOf(t).length,
    };
  });

  return {
    treatments,
    usesSummary,
    rows: [usesRow, timingRow, effectsRow, risksRow, takenRow],
    shared,
    evidence,
    updated: records.map((t, i) => ({ name: treatments[i].name, date: month(t.editorial?.lastUpdated ?? t.editorial?.lastReviewed) })),
  };
}
