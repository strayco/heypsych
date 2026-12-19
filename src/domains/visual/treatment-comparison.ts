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
  /** A second labelled list under the first ("Also used for" under "FDA-approved for"). */
  more?: { label: string; items: CellItem[] } | null;
}

/** Something every treatment compared shares on one dimension, said once across them. */
export interface SharedLine {
  /** "Both FDA-approved for", "Both carry a boxed warning", "Both". */
  label: string;
  items: CellItem[];
  text?: string | null;
  /** A shared boxed warning reads as one. */
  tone?: "caution" | null;
}

export interface DifferenceRow {
  id: "uses" | "timing" | "effects" | "risks" | "taken";
  label: string;
  /** What they share on this dimension, said once; the cells then hold only what differs. */
  both: SharedLine[];
  /** Every cell says the same thing, so the shared line says it for all of them. */
  allSame?: boolean;
  cells: ComparisonCell[];
}

export interface TreatmentComparisonModel {
  treatments: ComparedTreatment[];
  /** One plain sentence on how their uses differ, or null. */
  usesSummary: string | null;
  rows: DifferenceRow[];
  /** What the side-effect row's frequencies are, or why they are left out; null when there are none. */
  effectsNote: string | null;
  /** Statements true of every treatment compared that the table does not already show. */
  shared: string[];
  /** "Both are SSRI antidepressants.": the shared kind, which a page's subtitle may already say. */
  sharedClass: string | null;
  evidence: { slug: string; name: string; text: string | null; placeInCare: string | null; sources: number }[];
  /** Each record's last update, for the method note. */
  updated: { name: string; date: string | null }[];
  /** Conditions every treatment compared is used for that have a page: where to go next. */
  conditions: { slug: string; name: string }[];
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

  // Uses: what each record lists as a use (not off-label), marked where every treatment lists it. "FDA-approved"
  // only where the record flags the approval; a use listed without that flag is "also used for".
  const listedUses = items.map(({ groups }) => [...groups.main, ...groups.other]);
  const approvedKeys = items.map(({ kind, groups }) => new Set(isDrugLike(kind) && groups.approved ? groups.main.map(conditionKey) : []));
  const anyKeys = items.map(({ groups }) => new Set([...groups.main, ...groups.other, ...groups.extra].map(conditionKey)));
  const useCount = new Map<string, number>();
  for (const list of listedUses) for (const key of new Set(list.map(conditionKey))) useCount.set(key, (useCount.get(key) ?? 0) + 1);
  const sharedUse = (u: ConditionUse) => (useCount.get(conditionKey(u)) ?? 0) === all;
  const bothWord = all === 2 ? "Both" : "All";
  // A use every treatment lists is said once, across them; each cell keeps the uses that differ.
  const isShared = (u: ConditionUse) => all > 1 && sharedUse(u);
  const useItems = (list: ConditionUse[]) => list.filter((u) => !isShared(u)).map((u) => ({ text: conditionLabel(u.name) }));
  const approvedEverywhere = (u: ConditionUse) => approvedKeys.every((set) => set.has(conditionKey(u)));
  const sharedUses = all > 1 ? (listedUses[0] ?? []).filter(isShared) : [];
  const usesBoth: SharedLine[] = [];
  const sharedApprovedUses = sharedUses.filter(approvedEverywhere);
  const sharedOtherUses = sharedUses.filter((u) => !approvedEverywhere(u));
  if (sharedApprovedUses.length) usesBoth.push({ label: `${bothWord} FDA-approved for`, items: sharedApprovedUses.map((u) => ({ text: conditionLabel(u.name), shared: true })) });
  if (sharedOtherUses.length) usesBoth.push({ label: `${bothWord} used for`, items: sharedOtherUses.map((u) => ({ text: conditionLabel(u.name), shared: true })) });
  const also = (label: string) => (usesBoth.length ? `Also ${/^[A-Z][a-z]/.test(label) ? label.charAt(0).toLowerCase() + label.slice(1) : label}` : label);
  const usesRow: DifferenceRow = {
    id: "uses",
    label: "What it is used for",
    both: usesBoth,
    cells: items.map(({ kind, groups }, i) => {
      if (listedUses[i].length === 0) {
        return groups.extra.length
          ? { label: isDrugLike(kind) ? "Used off-label for" : "Also used for", items: groups.extra.map((u) => ({ text: conditionLabel(u.name) })) }
          : { items: [], empty: "unknown" as const, emptyText: "Not in HeyPsych’s records" };
      }
      const rest = listedUses[i].filter((u) => !isShared(u));
      if (rest.length === 0) return { items: [], text: "No other uses in its record" };
      if (isDrugLike(kind) && groups.approved) {
        const main = useItems(groups.main);
        const other = useItems(groups.other);
        return main.length
          ? { label: also("FDA-approved for"), items: main, more: other.length ? { label: "Also used for", items: other } : null }
          : { label: also("Used for"), items: other };
      }
      return { label: also(kind === "therapy" || kind === "complementary" ? "Commonly used for" : "Used for"), items: useItems(listedUses[i]) };
    }),
  };

  // The difference in a sentence or two, from the same sets. "Approved" only where the record flags it. "Only X
  // is approved for" when no other record lists that use except as off-label; "only X is used for" when no other
  // record lists it at all, and never for a medicine's unflagged uses, whose context ("with olanzapine") a
  // sentence would drop.
  let usesSummary: string | null = null;
  const sharedList = listedUses[0]?.filter(sharedUse) ?? [];
  const isApprovedEverywhere = (u: ConditionUse) => approvedKeys.every((set) => set.has(conditionKey(u)));
  const named = (list: ConditionUse[]) => list.map((u) => inSentence(conditionLabel(u.name)));
  const capped = (list: string[]) => `${joinNames(list.slice(0, 5))}${list.length > 5 ? ` and ${list.length - 5} more` : ""}`;
  if (all >= 2 && listedUses.every((l) => l.length > 0)) {
    const both = all === 2 ? "Both" : "All";
    const parts: string[] = [];
    const sharedApproved = sharedList.filter(isApprovedEverywhere);
    const sharedUsed = sharedList.filter((u) => !isApprovedEverywhere(u));
    if (sharedApproved.length) parts.push(`${both} are FDA-approved for ${joinNames(named(sharedApproved))}.`);
    if (sharedUsed.length) parts.push(`${both} are ${sharedApproved.length ? "also " : ""}used for ${joinNames(named(sharedUsed))}.`);
    const listedKeys = listedUses.map((list) => new Set(list.map(conditionKey)));
    items.forEach(({ kind, groups }, i) => {
      const elsewhere = (sets: Set<string>[], u: ConditionUse) => sets.some((set, j) => j !== i && set.has(conditionKey(u)));
      const approvedOnly = groups.main.filter((u) => approvedKeys[i].has(conditionKey(u)) && !elsewhere(listedKeys, u));
      const usedOnly = isDrugLike(kind) && groups.approved ? [] : listedUses[i].filter((u) => !elsewhere(anyKeys, u));
      const name = inSentence(treatments[i].name);
      if (approvedOnly.length) parts.push(`Only ${name} is approved for ${capped(named(approvedOnly))}.`);
      if (usedOnly.length) parts.push(`Only ${name} is used for ${capped(named(usedOnly))}.`);
    });
    usesSummary = parts.length ? parts.join(" ") : null;
  }

  // How soon it helps: the record's own timing; a therapy's course length when it has no onset.
  const timingRow: DifferenceRow = {
    id: "timing",
    label: "How soon it tends to help",
    both: [],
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
  // How often, side by side only when every record states it the same way: "26 in 100" beside "Common (up to
  // 30–50% in some series)" invites a comparison the figures cannot support, so then the effects stand alone.
  const noteKind = (list: { note: string | null }[]) => {
    const notes = list.map((e) => e.note).filter((n): n is string => Boolean(n));
    if (!notes.length) return null;
    const rates = notes.filter((n) => /\bin 100\b/.test(n)).length;
    return rates === notes.length ? "rate" : rates === 0 ? "words" : "mixed";
  };
  const kinds = new Set(effectLists.map(noteKind).filter(Boolean));
  const showNotes = kinds.size <= 1 && !kinds.has("mixed");
  const effectsNote = !kinds.size
    ? null
    : showNotes
      ? kinds.has("rate")
        ? "Rates are from clinical studies, as each record states them; they describe groups of people, not what will happen to any one person."
        : null
      : "The records state how often these happen in different ways, so frequencies are not set side by side here; each treatment’s page gives its own.";
  const effectCount = new Map<string, number>();
  for (const list of effectLists) for (const key of new Set(list.map((e) => effectKey(e.effect)))) effectCount.set(key, (effectCount.get(key) ?? 0) + 1);
  const effectsRow: DifferenceRow = {
    id: "effects",
    label: "Common side effects",
    both: [],
    cells: effectLists.map((list) =>
      list.length
        ? { items: list.slice(0, 5).map((e) => ({ text: e.effect, note: showNotes ? e.note : null, shared: all > 1 && (effectCount.get(effectKey(e.effect)) ?? 0) === all })) }
        : { items: [], empty: "unknown" as const, emptyText: "Not in HeyPsych’s records" }
    ),
  };

  // Notable risks: a boxed warning, the record's serious risks, what it is not taken with. A boxed warning every
  // treatment carries word for word is marked in common here and not repeated below.
  const boxes = items.map(({ x }) => boxedPlainOf(x));
  const sameBox = all > 1 && boxes.every((b) => b && b === boxes[0]);
  // The serious risks each record names first, and which of them every record names (by the risk's name).
  const riskKey = (h: string) => norm(h.split(/[:(—–-]/)[0] ?? h);
  const seriousShown = items.map(({ risks }, i) => {
    const boxed = boxes[i];
    // A serious risk the boxed warning already states is not repeated beside it.
    const restates = (h: string) => Boolean(boxed) && ((/suicid/i.test(h) && /suicid/i.test(boxed!)) || (/dementia/i.test(h) && /dementia/i.test(boxed!)));
    return risks.serious.filter((w) => !restates(w.headline)).slice(0, 3);
  });
  const riskCount = new Map<string, number>();
  for (const list of seriousShown) for (const key of new Set(list.map((w) => riskKey(w.headline)))) riskCount.set(key, (riskCount.get(key) ?? 0) + 1);
  const risksRow: DifferenceRow = {
    id: "risks",
    label: "Notable risks",
    // A boxed warning every treatment carries word for word is a shared safety fact: said once, across them.
    both: sameBox ? [{ label: `${bothWord} carry the same boxed warning`, items: [], text: boxes[0], tone: "caution" }] : [],
    cells: items.map(({ t, risks }, i) => {
      const list: CellItem[] = [];
      const boxed = boxes[i];
      if (boxed && !sameBox) list.push({ text: `Boxed warning: ${boxed}` });
      for (const w of seriousShown[i]) list.push({ text: sentences(w.headline, 1) ?? w.headline, shared: all > 1 && (riskCount.get(riskKey(w.headline)) ?? 0) === all });
      const never = doNotCombineOf(t);
      if (never.length) list.push({ text: `Not taken with ${joinNames(never.map(inSentence))}` });
      if (!list.length && risks.contraindications.absolute.length) list.push({ text: `Usually not used when: ${risks.contraindications.absolute.join("; ")}` });
      if (!list.length && sameBox) return { items: [], text: "Nothing more in its record" };
      return list.length ? { items: list } : { items: [], empty: "unknown" as const, emptyText: "Not in HeyPsych’s records" };
    }),
  };

  // How it is taken: route and rhythm for medicines; sessions and formats for the rest.
  const takenRow: DifferenceRow = {
    id: "taken",
    label: "How it is taken",
    both: [],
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

  // A dimension on which every record says exactly the same thing ("By mouth, once daily") is said once, for all of them.
  for (const row of [timingRow, takenRow]) {
    const texts = row.cells.map((c) => (c.empty ? null : c.text ?? null));
    if (all > 1 && texts.every((x) => x && x === texts[0]) && row.cells.every((c) => !c.label)) {
      row.both = [{ label: bothWord, items: [], text: texts[0] }];
      row.allSame = true;
    }
  }

  // What they share, stated only when true of all, and only what the table does not already show: shared uses
  // are in the opening sentence, and shared side effects and boxed warnings are marked in common in the table.
  const shared: string[] = [];
  const both = all === 2 ? "Both" : "All";
  const classes = treatments.map((tr) => tr.classLine);
  const sharedClass = classes[0] && !classes[0].includes("·") && classes.every((c) => c === classes[0]) ? `${both} are ${plural(classes[0])}.` : null;
  const access = records.map((t) => t.clinical_profile?.access ?? {});
  if (access.every((a) => a.generic_available === true)) shared.push(`${both} are available as generics.`);
  if (items.every(({ kind }) => kind === "medication") && access.every((a) => a.prescription_required === true)) shared.push(`${both} need a prescription.`);

  const evidence = items.map(({ t }, i) => {
    const ev = evidenceOf(t);
    return {
      slug: t.identity.slug,
      name: treatments[i].name,
      // Whole sentences, two at most, and one on where it fits: the treatment's own page has the rest.
      text: sentences(ev?.level ?? ev?.efficacy?.text ?? null, 2),
      placeInCare: ev?.placeInCare ? sentences(ev.placeInCare, 1) : null,
      sources: sourcesOf(t).length,
    };
  });

  return {
    treatments,
    usesSummary,
    rows: [usesRow, timingRow, effectsRow, risksRow, takenRow],
    effectsNote,
    shared,
    sharedClass,
    evidence,
    updated: records.map((t, i) => ({ name: treatments[i].name, date: month(t.editorial?.lastUpdated ?? t.editorial?.lastReviewed) })),
    conditions: sharedUses.filter((u) => u.hasPage).map((u) => ({ slug: u.slug, name: conditionLabel(u.name) })),
  };
}
