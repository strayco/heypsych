/**
 * Treatment records → what a treatment reference shows.
 *
 * The title block (what it is called and what kind of treatment it is), the
 * facts a reader scans in seconds, the course of treatment over time, what a
 * course of therapy involves, the risks, the evidence and the sources. Pure:
 * the page loads the record and asks these, so a new record gets its page
 * from its data alone and a fix here reaches every treatment.
 *
 * Rules, checked over every record in `__tests__/treatment-visuals.test.ts`:
 * - Nothing is invented or scored. Time points, rates and wording are the
 *   record's own, in its order. A value the record lacks is left out, and the
 *   block that would show it is hidden; it is never filled with a guess.
 * - Approval language belongs to medicines (and devices, where the record
 *   flags it). Therapies, supplements and complementary approaches never read
 *   "FDA-approved", even where a record's access field says so.
 * - Labels are words, never data keys.
 */

import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import type { ConditionUse, SideEffect, TreatmentExperience, Warning } from "@/domains/treatments/experience/model";
import type { PathwayStep, Stage } from "./schema";

// ---------------------------------------------------------------------------
// Text

type Rec = Record<string, unknown>;

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const obj = (v: unknown): Rec | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : null);
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => (typeof x === "string" ? plain(x) : "")).filter((x) => x.length > 0) : typeof v === "string" && v.trim() ? [plain(v)] : [];

/** Placeholder text some imports left in fields; it never reaches a page. */
const PLACEHOLDER = /^(?:not applicable|n\/a\b|none\.?$|unknown\.?$|not established|not specified|not available|not documented|varies\.?$|tbd\b|-+$)/i;

function titleFromSlug(slug: string): string {
  return slug.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
}

/**
 * A record string as plain words: `{link:condition:x:Label}` becomes "Label",
 * markdown-style citations ("([FDA label][3])") and doubled spaces go. Pages
 * that render links use the raw text with `ParsedContent` instead.
 */
export function plain(text: string): string {
  return text
    .replace(/{link:[^:}]+:([^:}]+):([^}]+)}/g, "$2")
    .replace(/{link:[^:}]+:([^:}]+)}/g, (_, slug: string) => titleFromSlug(slug))
    .replace(/\s*\(\[[^\]]*\]\[\d+\]\)/g, "")
    .replace(/\[(\d+)\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The first `n` sentences, whole (never cut mid-sentence). A full stop ends a
 * sentence only before a space and a capital, digit or quote, or at the end;
 * decimals ("12.5–25 mg") and abbreviations ("e.g.", "approx.") do not.
 */
export function sentences(text: string | null | undefined, n = 1): string | null {
  const s = str(text);
  if (!s) return null;
  const clean = plain(s);
  const out: string[] = [];
  const end = /[.!?]+["”’)]?(?=\s+["“‘(]?[A-Z0-9]|\s*$)/g;
  let start = 0;
  let m: RegExpExecArray | null;
  while (out.length < n && (m = end.exec(clean))) {
    const stop = m.index + m[0].length;
    const chunk = clean.slice(start, stop);
    if (/\b(e\.g|i\.e|approx|vs|etc|Dr|St|Mr|Ms|No|Fig|incl|U\.S)\.$/i.test(chunk)) continue;
    out.push(chunk.trim());
    start = stop;
  }
  if (out.length < n && start < clean.length) out.push(clean.slice(start).trim());
  return out.filter(Boolean).slice(0, n).join(" ") || null;
}

const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Second Generation Antipsychotic" → "Second generation antipsychotic"; GABA-A, H1, 5-HT1A and D2 stay. */
function sentenceCase(text: string): string {
  const titled = /^[A-Z][a-z]+(?:[-–/][A-Z]?[a-z]+)*$/;
  return text
    .split(" ")
    .map((w, i) => {
      if (!titled.test(w)) return i === 0 ? upperFirst(w) : w;
      const lower = w.toLowerCase();
      return i === 0 ? upperFirst(lower) : lower;
    })
    .join(" ");
}

const CONDITION_ACRONYM = /^(ptsd|ocd|adhd|gad|mdd|pmdd|bdd|tbi|asd|odd|bpd|cptsd|sad)$/i;

function joinList(items: string[], word = "and"): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${word} ${items[items.length - 1]}`;
}

// ---------------------------------------------------------------------------
// Kind

export type TreatmentKind = "medication" | "therapy" | "procedure" | "supplement" | "complementary" | "investigational";

export function treatmentKind(t: TreatmentV3): TreatmentKind {
  switch (t.taxonomy?.modality) {
    case "therapy":
      return "therapy";
    case "interventional":
      return "procedure";
    case "supplement":
      return "supplement";
    case "alternative":
      return "complementary";
    case "investigational":
      return "investigational";
    default:
      return "medication";
  }
}

/** Kinds whose uses can carry FDA approval in the record. */
export const isDrugLike = (kind: TreatmentKind) => kind === "medication" || kind === "procedure";

// ---------------------------------------------------------------------------
// Title block

const KEEP_CASE = /^(chinese|tibetan|japanese|korean|indian|ayurvedic|american|siberian|korean|st\.?)$/i;

/**
 * The name a page is titled with. Medicines use the name before the brand
 * ("Sertraline (Zoloft)" → "Sertraline", "Viloxazine ER"). Other kinds use the
 * record's lower-case generic name in sentence case ("Cognitive behavioral
 * therapy"), keeping single letters, codes and proper adjectives ("Vitamin
 * B12", "Herbal Chinese medicine"); records without one keep their own name.
 */
export function displayTitle(t: TreatmentV3): string {
  const name = (t.identity?.name ?? t.identity?.slug ?? "").trim();
  const bare = name.replace(/\s*\([^()]*\)\s*$/, "").trim() || name;
  if (treatmentKind(t) === "medication") return bare;
  const generic = str(t.identity?.generic_name)?.replace(/\s*\([^()]*\)\s*$/, "").trim();
  if (!generic || generic.toLowerCase() !== bare.toLowerCase()) return bare;
  const original = bare.split(/\s+/);
  return generic
    .split(/\s+/)
    .map((w, i) => {
      const was = original[i] ?? w;
      if (i === 0) return upperFirst(w);
      if (/\d/.test(was) || /^[A-Z]$/.test(was) || /^[A-Z0-9-]{2,}$/.test(was) || KEEP_CASE.test(was)) return was;
      return w;
    })
    .join(" ");
}

/**
 * The names a reader may know it by: a medicine's brands as its record names
 * them ("Zoloft"; "Ritalin, Concerta, and other brands"), a therapy's or a
 * procedure's abbreviation ("CBT", "TMS"). Supplement brand lists are retail
 * products, so they are not shown here.
 */
export function brandLine(t: TreatmentV3): string | null {
  const kind = treatmentKind(t);
  if (kind === "supplement") return null;
  const name = t.identity?.name ?? "";
  const paren = name.match(/\(([^()]+)\)\s*$/)?.[1]?.trim() ?? null;
  const brands = (t.identity?.brand_names ?? []).filter((b) => typeof b === "string" && b.trim());
  // A parenthesis that is a note ("off-label for alcohol use disorder") is not a name.
  const parenIsName = paren !== null && !/\b(off-label|for|used|approved|formerly)\b/i.test(paren) && paren.split(/,\s*/).every((p) => /^[A-Z0-9]/.test(p) || /^and other brands$/i.test(p) || /^other brands$/i.test(p));
  if (kind === "medication") {
    if (parenIsName) return paren;
    return brands.length ? brands.slice(0, 2).join(", ") : null;
  }
  // Abbreviations: the parenthesis when it is one ("CBT"), else a short all-caps brand entry.
  if (parenIsName && /^[A-Z][A-Za-z0-9-]{1,9}$/.test(paren!)) return paren;
  const abbr = brands.find((b) => /^[A-Z][A-Z0-9-]{1,9}$/.test(b.trim()));
  return abbr ?? null;
}

const FAMILIAR_ACRONYM = /^(SSRI|SNRI|MAOI|NMDA)$/;
const BROAD_CLASS = /^(antidepressant|antipsychotic|anxiolytic|mood stabilizer|stimulant|sedative|hypnotic|antiseizure agent|anticonvulsant)$/i;
const MECHANISM = /inhibitor|antagonist|agonist|modulator|blocker|enhancer/i;

/**
 * A drug class as words a reader recognises: "Selective Serotonin Reuptake
 * Inhibitor (SSRI)" → "SSRI", "N-Methyl-D-Aspartate (NMDA) Receptor
 * Antagonist" → "NMDA receptor antagonist", "Second Generation (Atypical)
 * Antipsychotic" → "Second-generation antipsychotic".
 */
export function cleanDrugClass(raw: string): string {
  let c = raw.trim();
  c = c.replace(/([A-Za-z][A-Za-z/-]*(?:\s+[A-Za-z][A-Za-z/-]*)*)\s*\(([A-Z][A-Za-z]{1,6})\)/g, (whole, words: string, acr: string) => {
    if (!FAMILIAR_ACRONYM.test(acr)) return words;
    // Consume the words before the acronym whose initials spell it.
    const tokens = words.split(/\s+/);
    let letters = 0;
    let take = 0;
    for (let i = tokens.length - 1; i >= 0 && letters < acr.length; i--) {
      letters += tokens[i].split(/[-/]/).filter(Boolean).length;
      take++;
    }
    return [...tokens.slice(0, tokens.length - take), acr].join(" ");
  });
  // Qualifiers in brackets ("(Miscellaneous)", "(Atypical)", "(off-label use)") are dropped.
  c = c.replace(/\s*\([^()]*\)/g, "").replace(/\s+/g, " ").trim();
  c = c.replace(/^(First|Second)[\s-]+Generation\b/i, (m) => `${m.split(/[\s-]+/)[0]}-generation`);
  return sentenceCase(c);
}

/** "SSRI antidepressant", "Second-generation antipsychotic", "Mood stabilizer"; therapies "Psychotherapy"; supplements "Omega-3 fatty acids". */
export function classLine(t: TreatmentV3): string | null {
  const kind = treatmentKind(t);
  const taxonomy = (t.taxonomy ?? {}) as Rec;
  const details = obj(obj(t.clinical_profile?.modality_details)?.details) ?? {};
  if (kind === "medication") {
    const classes = strings(taxonomy.drug_classes).map(cleanDrugClass).filter(Boolean);
    if (classes.length === 0) return null;
    const acronym = classes.find((c) => FAMILIAR_ACRONYM.test(c));
    const broad = classes.find((c) => BROAD_CLASS.test(c));
    if (acronym && broad) return `${acronym} ${broad.toLowerCase()}`;
    const [first, second] = classes;
    if (BROAD_CLASS.test(first) && second && MECHANISM.test(second) && second.length <= 32) return `${first} · ${lowerFirst(second)}`;
    return first;
  }
  if (kind === "supplement") {
    const compound = str(details.compound_type);
    return compound ? sentenceCase(plain(compound).replace(/\s*\([^()]*\)/g, "")) : null;
  }
  if (kind === "therapy") {
    const types = strings(taxonomy.intervention_types);
    if (types[0]) return sentenceCase(types[0]);
  }
  const category = str(taxonomy.category)?.split("/")[1];
  if (!category) return null;
  const label = CATEGORY_LABEL[category] ?? sentenceCase(category.replace(/-/g, " "));
  return label;
}

const CATEGORY_LABEL: Record<string, string> = {
  neurosurgical: "Neurosurgery",
  ketamine: "Ketamine treatment",
  "mind-body": "Mind–body practice",
  "mind-body-practice": "Mind–body practice",
  "psychedelic-assisted-therapy": "Psychedelic-assisted therapy",
  psychedelic: "Psychedelic-assisted therapy",
  cbt: "Cognitive behavioral therapy",
  "couples-therapy": "Couples therapy",
  "group-therapy": "Group therapy",
  "behavioral-therapy": "Behavioral therapy",
};

/** One sentence that says what it is: the record's plain summary first. */
export function definitionOf(t: TreatmentV3): string | null {
  return sentences(t.patient_summary, 1) ?? sentences(t.summary, 1) ?? sentences(t.description, 1);
}

// ---------------------------------------------------------------------------
// The facts a reader scans

export interface UseGroups {
  /** Whether `main` holds FDA-approved uses (medicines and devices whose record flags approval). */
  approved: boolean;
  /** Medicines: uses the FDA has approved. Others: the main uses. */
  main: ConditionUse[];
  /** Medicines: other on-label uses without an approval flag. */
  other: ConditionUse[];
  /** Medicines: off-label. Others: less established uses. */
  extra: ConditionUse[];
}

/**
 * Uses, deduplicated (records list "OCD" and "Obsessive-compulsive disorder"
 * separately) and grouped. Only medicines and devices are split by approval.
 */
export function groupedUses(x: TreatmentExperience, kind: TreatmentKind): UseGroups {
  const norm = (n: string) => plain(n).toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
  const isAcronym = (n: string) => /^[A-Z]{2,6}$/.test(plain(n).replace(/[()]/g, "").trim());
  // The same condition named twice ("OCD" and "Obsessive-compulsive disorder"),
  // not two uses that share a page ("Treatment-resistant depression" and
  // "Major depressive disorder" both lead to the depression page).
  const same = (a: ConditionUse, b: ConditionUse) =>
    norm(a.name) === norm(b.name) || (a.hasPage && b.hasPage && a.slug === b.slug && (isAcronym(a.name) || isAcronym(b.name) || norm(a.name).includes(norm(b.name)) || norm(b.name).includes(norm(a.name))));
  // A few records hold a note where a use belongs ("None (no FDA-approved therapeutic indications…)"); it is not a use.
  const NOT_A_USE = /^(?:none|n\/a|not applicable|no fda-approved)\b/i;
  const unique: ConditionUse[] = [];
  for (const u of x.uses) if (!NOT_A_USE.test(plain(u.name)) && !unique.some((v) => same(u, v))) unique.push(u);
  // A use the record names "(off-label)" is off-label, whichever list it sits in.
  const saysOffLabel = (u: ConditionUse) => u.offLabel || /off-label/i.test(u.name);
  const onLabel = unique.filter((u) => !saysOffLabel(u));
  const extra = unique.filter(saysOffLabel);
  if (isDrugLike(kind) && onLabel.some((u) => u.fdaApproved)) {
    return { approved: true, main: onLabel.filter((u) => u.fdaApproved), other: onLabel.filter((u) => !u.fdaApproved), extra };
  }
  if (onLabel.length === 0 && extra.length > 0 && isDrugLike(kind)) return { approved: false, main: [], other: [], extra };
  return { approved: false, main: onLabel, other: [], extra };
}

/** Condition names read mid-sentence: "Major Depressive Disorder" → "Major depressive disorder"; "PTSD" stays. */
export function conditionLabel(name: string): string {
  return sentenceCase(
    plain(name)
      .split(" ")
      .map((w) => w.replace(/^([(]?)([A-Za-z]+)([),.]?)$/, (m, a: string, word: string, b: string) => (CONDITION_ACRONYM.test(word) ? `${a}${word.toUpperCase()}${b}` : m)))
      .join(" ")
  );
}

const TIME_UNIT = /\b\d[\d.,]*\s*(?:[-–]|to)?\s*\d*[\d.,]*\+?\s*(?:sec(?:ond)?s?|min(?:ute)?s?|hours?|hrs?|days?|nights?|weeks?|months?|years?)\b|\b(?:seconds|minutes|hours|days|weeks|months)\b/i;
/** Pharmacology, not something a person notices. */
const PK = /half-?li(?:fe|ves)|plasma|\btrough\b|steady[- ]?(?:ish )?state|pharmacokinetic|bioavailab|absorb|absorption|\bt\s?max\b|\bcmax\b|\bpeak (?:blood |plasma |serum )?(?:levels?|concentrations?)\b|\bpeak for\b|\bblood levels?\b|highest level in the blood|reach(?:es)? peak (?:levels?|concentrations?)|clinically relevant levels|metaboli[sz]/i;
const STOPPING = /\bstop(?:ping|ped)?\b|withdraw|discontinu|taper|after the last dose/i;
const BENEFIT = /benefit|improv|better|response|relief|symptom|mood|anxiety|feel|notice|calm|sleep|drows|sedat|appetite|craving|effect|work|change|shift|focus|attention/i;

/**
 * When it works, as the record states it. A record's efficacy "response
 * window" is the best answer ("4–6 weeks for many conditions; up to 12 weeks
 * for OCD/PTSD"); otherwise the first clause of its onset that is about what
 * people notice, never a pharmacology clause ("peak blood levels in 20–40
 * minutes" is not when a medicine helps).
 */
export function timeToWork(t: TreatmentV3): string | null {
  const efficacy = (t.sections ?? []).find((s) => s.type === "efficacy") as Rec | undefined;
  const metric = str(efficacy?.metric);
  const value = str(efficacy?.value);
  if (metric && value && /time|timeline|window|onset|over time|when/i.test(metric) && TIME_UNIT.test(value) && !PK.test(value)) return upperFirst(plain(value).replace(/\.$/, ""));
  return onsetClause(t);
}

/**
 * When people first notice a difference, in the record's words: the first
 * clause of its onset about what people notice (never pharmacology or an
 * anaesthetic effect), else its key points. Comparisons use this, so every
 * row of a "starts working" column means the same thing.
 */
export function onsetClause(t: TreatmentV3): string | null {
  // An anaesthetic or sedation effect is not when a psychiatric treatment helps.
  const usable = (c: string) => !PK.test(c) && !/anesthe|anaesthe/i.test(c) && BENEFIT.test(c) && TIME_UNIT.test(c);
  const onset = obj(obj(t.clinical_profile?.experience)?.onset);
  for (const key of ["therapeutic_response", "initial_effects"]) {
    const display = str(obj(onset?.[key])?.display);
    if (!display) continue;
    const pick = plain(display)
      .split(/;|\.\s+(?=[A-Z])/)
      .map((c) => c.trim().replace(/\.$/, ""))
      .find((c) => c && !PLACEHOLDER.test(c) && usable(c));
    if (pick) return upperFirst(pick);
  }
  // The record's own key points: one about a psychiatric effect ("Psychiatric
  // antidepressant effects: can show up within hours to 1 day in responders"),
  // then the first dated one about a change people notice.
  const points = strings(((t.sections ?? []).find((s) => s.type === "onset_duration") as Rec | undefined)?.key_points)
    .map((p) => p.match(/^([^:]{1,60}):\s*(.+)$/))
    .filter((m): m is RegExpMatchArray => m !== null);
  const psychiatric = points.find((m) => !isTimeLabel(m[1]) && /antidepressant|psychiatric|mood|depress|anxiety|symptom/i.test(m[1]) && usable(m[2]));
  if (psychiatric) return `${upperFirst(psychiatric[1].trim())} ${lowerFirst(psychiatric[2].split(/;\s*/)[0].trim().replace(/\.$/, ""))}`;
  const dated = points.find((m) => isTimeLabel(m[1]) && !STOPPING.test(m[1]) && /mood|symptom|improv|benefit|relief|respon|feel better|notice/i.test(m[2]) && !PK.test(m[2]));
  if (dated) return `${upperFirst(dated[1].trim())}: ${lowerFirst(dated[2].split(/;\s*/)[0].trim().replace(/\.$/, ""))}`;
  return null;
}

const ROUTE_WORDS: { match: RegExp; words: string }[] = [
  { match: /^oral\b|by mouth|^po$/i, words: "By mouth" },
  { match: /intranasal|nasal/i, words: "Nasal spray" },
  { match: /transdermal|patch/i, words: "Skin patch" },
  { match: /sublingual/i, words: "Under the tongue" },
  { match: /buccal/i, words: "Inside the cheek" },
  { match: /intramuscular|\bim\b/i, words: "Injection into a muscle" },
  { match: /subcutaneous|\bsubq\b|\bsc\b/i, words: "Injection under the skin" },
  { match: /intravenous|\biv\b/i, words: "Infusion into a vein" },
  { match: /inhal/i, words: "Inhaled" },
  { match: /rectal/i, words: "Rectal" },
];

const FREQUENCY = /\b(?:usually |typically )?(?:taken )?(?:once|twice|two times|three times|four times|one to (?:two|three) times)(?: a| per)? (?:daily|day|weekly|week|monthly|month)\b|\bevery \d+(?:\s*(?:to|-|–)\s*\d+)? (?:hours|days|weeks|months)\b|\bat bedtime\b|\bonce (?:a|per) (?:night|week|month)\b/i;

/**
 * How it is taken, for medicines and supplements: the record's routes in
 * words and, when the dosing text says it, how often ("By mouth, once
 * daily"). Off-label routes are not listed.
 */
export function howTaken(t: TreatmentV3): string | null {
  const kind = treatmentKind(t);
  if (kind !== "medication" && kind !== "supplement") return null;
  const routes = strings(obj(t.clinical_profile?.delivery)?.routes).filter((r) => !/off-label/i.test(r));
  const words = [...new Set(routes.map((r) => ROUTE_WORDS.find((w) => w.match.test(r))?.words).filter((w): w is string => Boolean(w)))];
  const dosing = (t.sections ?? []).find((s) => s.type === "dosing") as Rec | undefined;
  const titration = str(obj(obj(obj(t.clinical_profile?.modality_details)?.details)?.dosing)?.titration);
  // Only the opening sentence states the usual rhythm; later sentences are
  // about particular phases (an induction, a maintenance schedule).
  const text = sentences(str(dosing?.text), 1) ?? sentences(titration, 1) ?? "";
  const freq = text.match(FREQUENCY)?.[0]?.replace(/^(?:usually |typically )?(?:taken )?/i, "").toLowerCase() ?? null;
  if (words.length === 0) return null;
  const route = words.length > 2 ? `${words.slice(0, 2).join(", ")} and other ways` : joinList(words.map((w, i) => (i === 0 ? w : lowerFirst(w))), "or");
  return freq ? `${route}, ${freq}` : route;
}

// ---------------------------------------------------------------------------
// Over time

export interface TimelineModel {
  /** The record's own framing sentence(s), e.g. "Think slow build, not quick hit." */
  intro: string | null;
  /** Time points in the record's order, each with what the record says happens then. */
  stages: Stage[];
}

/** A label that names a point or span of time ("1–2 weeks", "First few days", "Hours to days"). */
export function isTimeLabel(label: string): boolean {
  const l = label.trim().replace(/[()]/g, "");
  if (!l || l.length > 48) return false;
  if (/\b(daily|dosing|dose|half-?li|release|injectable|oral|patch|food|meal|iv|im|depot|tablet|capsule)\b/i.test(l)) return false;
  if (/^(?:about |around |within |up to |beyond |after |by |over |first |the first |~|≈|≥|<|>)*\s*(?:~|≈)?\s*\d[\d.,]*(?:\s*(?:[-–]|to)\s*\d[\d.,]*)?\+?\s*(?:min(?:ute)?s?|hours?|hrs?|days?|nights?|weeks?|months?|years?)\b/i.test(l)) return true;
  if (/^(?:days?|weeks?|months?|hours?|nights?)\s*\d/i.test(l)) return true;
  return /^(?:(?:the )?first (?:few |several )?(?:days?|weeks?|months?|nights?|doses?|dose)|first days to weeks|several (?:days|weeks)(?: to weeks)?|days|weeks|months|hours|minutes|(?:hours|days|weeks) to (?:days|weeks|months)|within (?:hours|days|weeks)|same day|overnight|next day|long[- ]term|ongoing|maintenance)\b/i.test(l);
}

/**
 * What to expect over time, built only from the record: its onset key points
 * that are labelled with a time ("1–2 weeks: some people notice early
 * shifts"), in its order, with pharmacology and stopping left out; failing
 * that, the dated stages of how people describe it ("Week 1: side effects
 * before benefits"). Fewer than two time points is not a timeline, and the
 * page explains in words instead.
 */
export function timelineOf(t: TreatmentV3, x: TreatmentExperience): TimelineModel {
  const onset = (t.sections ?? []).find((s) => s.type === "onset_duration") as Rec | undefined;
  const intro = sentences(str(onset?.text), 2);
  const stages: Stage[] = [];
  for (const point of strings(onset?.key_points)) {
    const m = point.match(/^([^:]{1,60}):\s*(.+)$/);
    if (!m || !isTimeLabel(m[1]) || STOPPING.test(m[1])) continue;
    const clauses = m[2]
      .split(/;\s*/)
      .map((c) => c.trim().replace(/\.$/, ""))
      .filter((c) => c && !PK.test(c) && !STOPPING.test(c) && !PLACEHOLDER.test(c));
    if (clauses.length === 0) continue;
    stages.push({ id: `t-${stages.length}`, label: upperFirst(m[1].trim()), items: [upperFirst(clauses.join("; "))] });
  }
  if (stages.length >= 2) return { intro, stages };
  // How people describe it, where the record dates it.
  const felt = (x.feel?.stages ?? [])
    .filter((s) => s.when && isTimeLabel(s.when))
    .map((s, i) => ({ id: `f-${i}`, label: upperFirst(s.when!), items: [s.note ? `${s.title}. ${s.note}` : s.title] }));
  if (felt.length >= 2) return { intro: intro ?? sentences(x.feel?.intro, 2), stages: felt };
  return { intro, stages: [] };
}

/**
 * When there is no timeline: the record's own statements about timing
 * ("Depression: early effects in 1–2 weeks…", "Most people need 2–4 weeks of
 * regular dosing…"), pharmacology and stopping left out.
 */
export function timingNotesOf(t: TreatmentV3): { label: string | null; text: string }[] {
  const onset = (t.sections ?? []).find((s) => s.type === "onset_duration") as Rec | undefined;
  const out: { label: string | null; text: string }[] = [];
  for (const point of strings(onset?.key_points)) {
    const m = point.match(/^([^:]{1,60}):\s*(.+)$/);
    const label = m ? m[1].trim() : null;
    const text = (m ? m[2] : point).trim();
    if (!TIME_UNIT.test(text) && !(label && isTimeLabel(label))) continue;
    if (PK.test(text) || STOPPING.test(text) || (label && (PK.test(label) || STOPPING.test(label) || /^(duration|onset|peak|food|elimination|absorption|timing)\b/i.test(label)))) continue;
    out.push({ label: label ? upperFirst(label) : null, text: upperFirst(text.replace(/\.$/, "")) });
  }
  return out;
}

/** Stopping, in the record's words: "isn't physically addictive, but stopping suddenly can…". */
export function stoppingOf(t: TreatmentV3): string | null {
  const details = obj(obj(t.clinical_profile?.modality_details)?.details);
  const guidance = str(obj(details?.discontinuation)?.taper_guidance);
  const tapering = (t.sections ?? []).find((s) => s.type === "tapering") as Rec | undefined;
  return sentences(guidance, 2) ?? sentences(str(tapering?.text), 2);
}

/** Taking it day to day, in the record's words: "usually taken once daily…". */
export function takingOf(t: TreatmentV3): string | null {
  const dosing = (t.sections ?? []).find((s) => s.type === "dosing") as Rec | undefined;
  const titration = str(obj(obj(obj(t.clinical_profile?.modality_details)?.details)?.dosing)?.titration);
  return sentences(str(dosing?.text), 2) ?? sentences(titration, 2);
}

// ---------------------------------------------------------------------------
// A course of therapy or a procedure

export interface CourseModel {
  /** How a course runs, in order: assessment first, then the record's steps. */
  steps: PathwayStep[];
  /** One session: before, during, after. */
  session: PathwayStep[];
  frequency: string | null;
  /** "12–20 sessions" */
  length: string | null;
  /** "45–60 minutes" */
  sessionLength: string | null;
  total: string | null;
  formats: string[];
}

const SESSION_PART: Record<string, string> = {
  pre_session: "At the start",
  preparation: "At the start",
  treatment_phase: "During",
  during_session: "During",
  post_session: "At the end",
  follow_up: "Afterwards",
};

function firstClause(text: string | null, max = 90): string | null {
  if (!text) return null;
  const clause = (sentences(text, 1) ?? "").split(/;\s/)[0]?.trim().replace(/\.$/, "") ?? null;
  return clause && clause.length <= max && !PLACEHOLDER.test(clause) ? clause : null;
}

/** "Psychoeducation about the CBT model…" stays whole; a step is never cut mid-sentence. */
function stepTitle(text: string): { title: string; detail: string | null } {
  const clean = plain(text).replace(/\.$/, "");
  const at = clean.search(/[:—]/);
  if (at > 2 && at <= 60) return { title: upperFirst(clean.slice(0, at).trim()), detail: upperFirst(clean.slice(at + 1).trim()) || null };
  return { title: upperFirst(clean), detail: null };
}

export function courseOf(t: TreatmentV3): CourseModel | null {
  const kind = treatmentKind(t);
  if (kind === "medication" || kind === "supplement") return null;
  const sections = t.sections ?? [];
  const protocol = sections.find((s) => s.type === "protocol") as Rec | undefined;
  const sessionSection = sections.find((s) => s.type === "session_structure") as Rec | undefined;
  const details = obj(obj(t.clinical_profile?.modality_details)?.details) ?? {};
  const delivery = obj(t.clinical_profile?.delivery) ?? {};
  const duration = obj(obj(t.clinical_profile?.experience)?.duration);

  const steps: PathwayStep[] = [];
  const prep = str(protocol?.preparation);
  if (prep) steps.push({ id: "prep", ...stepTitle(prep), meta: "Before starting" });
  strings(protocol?.procedure).forEach((p, i) => steps.push({ id: `step-${i}`, ...stepTitle(p) }));

  const sessionSource = obj(details.session_structure) ?? sessionSection ?? {};
  const session: PathwayStep[] = Object.entries(SESSION_PART)
    .map(([key, title]) => {
      const text = str(sessionSource[key]);
      return text ? { id: key, title, detail: upperFirst(plain(text)) } : null;
    })
    .filter((s): s is NonNullable<typeof s> => s !== null)
    // "preparation" and "pre_session" both read "At the start"; keep the first.
    .filter((s, i, all) => all.findIndex((o) => o.title === s.title) === i);

  const frequency = firstClause(str(protocol?.frequency));
  // The protocol's own length ("12–20 sessions on average") reads better than a display label ("12–20 sessions standard"),
  // unless it opens with how long one session lasts ("20–40 minutes per session; 3–6 weeks in all").
  const fromProtocol = firstClause(str(protocol?.duration));
  const perSession = fromProtocol !== null && /per session|\bminutes?\b|\bhours?\b/i.test(fromProtocol);
  const length = (perSession ? null : fromProtocol) ?? firstClause(str(obj(duration?.typical_course)?.display)) ?? fromProtocol;
  const sessionLength = firstClause(str(obj(delivery.session_duration)?.display), 60);
  const total = firstClause(str(protocol?.total_treatment_time));
  const formats = strings(delivery.format).map((f) => f.replace(/\s*\([^()]*\)/g, "").trim());

  if (steps.length < 2 && session.length < 2 && !length && !frequency) return null;
  return { steps, session, frequency, length, sessionLength, total, formats: [...new Set(formats)] };
}

// The record's own three horizons; no weeks are implied that it does not give.
const OUTCOME_STAGE: Record<string, string> = {
  immediate: "Early on",
  short_term: "In the short term",
  long_term: "Over the long term",
};

/** What changes over a course (therapies and procedures): the record's early, short-term and long-term outcomes, in that order. */
export function outcomesOf(t: TreatmentV3): Stage[] {
  const section = (t.sections ?? []).find((s) => s.type === "expected_outcomes") as Rec | undefined;
  if (!section) return [];
  return Object.entries(OUTCOME_STAGE)
    .map(([key, label]) => ({ id: key, label, items: strings(section[key]).map(upperFirst) }))
    .filter((s) => s.items.length > 0);
}

// ---------------------------------------------------------------------------
// What it asks, who provides it

export interface ParticipationModel {
  /** Who it suits, in the record's words. */
  suits: string[];
  /** What is checked before starting. */
  screening: string[];
  /** Practice between sessions the record names (homework, daily practice). */
  between: string[];
  /** The record's own limitation, e.g. "Requires active participation and homework". */
  limitation: string | null;
}

export function participationOf(t: TreatmentV3): ParticipationModel | null {
  const sections = t.sections ?? [];
  const selection = sections.find((s) => s.type === "patient_selection") as Rec | undefined;
  const research = sections.find((s) => s.type === "research_evidence") as Rec | undefined;
  const integration = sections.find((s) => s.type === "integration_support") as Rec | undefined;
  const protocol = sections.find((s) => s.type === "protocol") as Rec | undefined;
  const suits = strings(selection?.ideal_candidates).map(upperFirst);
  const screening = strings(selection?.screening_required).map(upperFirst);
  const between = [
    ...strings(protocol?.procedure).filter((p) => /homework|between sessions|practice at home|daily practice|assignments?/i.test(p)),
    ...strings(integration?.lifestyle_recommendations).filter((p) => /practice|homework|daily/i.test(p)),
  ].map((p) => upperFirst(p.replace(/\.$/, "")));
  const limitation = sentences(str(research?.limitations), 2);
  if (!suits.length && !screening.length && !between.length && !limitation) return null;
  return { suits, screening, between: [...new Set(between)].slice(0, 4), limitation };
}

export interface ProvidersModel {
  practitioners: string[];
  settings: string[];
  required: boolean | null;
  note: string | null;
}

export function providersOf(t: TreatmentV3): ProvidersModel | null {
  const section = (t.sections ?? []).find((s) => s.type === "training_requirements") as Rec | undefined;
  const details = obj(obj(t.clinical_profile?.modality_details)?.details) ?? {};
  const fromDetails = obj(details.training_requirements) ?? {};
  const fromSection = section ?? {};
  const delivery = obj(t.clinical_profile?.delivery) ?? {};
  const professional = obj(delivery.professional_required);
  const pick = (...vals: unknown[]) => [...new Set(vals.flatMap((v) => strings(v)).map(upperFirst))];
  const practitioners = pick(fromDetails.practitioner, fromDetails.practitioners, fromSection.practitioner, fromSection.practitioners);
  const settings = pick(fromDetails.facility, fromSection.facility, fromDetails.settings, fromSection.settings, delivery.setting);
  const required = typeof professional?.required === "boolean" ? professional.required : null;
  const note = str(professional?.notes);
  if (!practitioners.length && !settings.length) return null;
  return { practitioners, settings, required, note: note ? plain(note) : null };
}

/**
 * A boxed warning in plain words, whole. The shared model's plain version
 * falls back to the record's first sentence clipped at 140 characters; here
 * the whole first sentence is kept instead.
 */
export function boxedPlainOf(x: TreatmentExperience): string | null {
  if (!x.boxedWarningPlain) return null;
  if (!x.boxedWarningPlain.endsWith("…")) return x.boxedWarningPlain;
  return sentences(x.boxedWarning?.replace(/^\[?[^\]:]*boxed warning\]?:\s*/i, ""), 1);
}

/** "On other medicines": each interaction the record lists, with its first sentence whole. */
export function interactionsSituation(t: TreatmentV3): { id: string; label: string; text: string } | null {
  const safety = obj(t.clinical_profile?.safety) ?? {};
  const list = Array.isArray(safety.interactions) ? (safety.interactions as Rec[]) : [];
  const lines = list
    .map((i) => {
      const who = str(i.interactant);
      const what = sentences(str(i.mechanism) ?? str(i.action), 1);
      return who ? `${plain(who)}: ${what ?? ""}`.trim().replace(/:$/, "") : null;
    })
    .filter((l): l is string => Boolean(l))
    .slice(0, 8);
  return lines.length ? { id: "interactions", label: "On other medicines", text: lines.join("\n") } : null;
}

// ---------------------------------------------------------------------------
// Rates

export interface Rate {
  /** People in 100, low and high end; equal for a single figure; null when the record gives no clean figure. */
  low: number | null;
  high: number | null;
  /** What the page prints: "26 in 100", "18–57 in 100 (reported ranges vary…)", or the record's own words. */
  text: string | null;
}

const fmt = (n: number) => (n >= 1 ? String(Math.round(n)) : String(n));

/**
 * A side effect's incidence as people in 100. Only a clean figure or range is
 * drawn; "up to 40% in some trials", "≈25% nausea; 7% vomiting" or "common"
 * keep the record's words and draw nothing, so an upper bound is never shown
 * as a typical rate.
 */
export function rateOf(incidence: string | null | undefined): Rate {
  const s = incidence ? plain(incidence) : "";
  if (!s || PLACEHOLDER.test(s)) return { low: null, high: null, text: null };
  const single = s.match(/^(?:about |around |approximately |roughly |~|≈)?\s*(\d+(?:\.\d+)?)\s*%\s*(\([^)]{1,80}\))?\.?$/i);
  if (single) {
    const v = Number(single[1]);
    if (v > 0 && v <= 100) return { low: v, high: v, text: `${v < 1 ? "Fewer than 1" : fmt(v)} in 100${single[2] ? ` ${single[2]}` : ""}` };
  }
  const range = s.match(/^(?:about |around |approximately |roughly |~|≈)?\s*(\d+(?:\.\d+)?)\s*%?\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*%\s*(.*)$/i);
  if (range) {
    const lo = Number(range[1]);
    const hi = Number(range[2]);
    const rest = range[3].trim().replace(/^[,;]\s*/, "");
    if (lo >= 0 && hi > lo && hi <= 100 && !/[%;]/.test(rest)) return { low: lo, high: hi, text: `${fmt(lo)}–${fmt(hi)} in 100${rest ? ` ${rest}` : ""}` };
  }
  return { low: null, high: null, text: upperFirst(s) };
}

// ---------------------------------------------------------------------------
// Risks

export interface RisksModel {
  /** Medicines and supplements: side effects with the record's rates. */
  common: SideEffect[];
  /** Therapies and procedures: what can be hard, by how often the record says. */
  tiers: { id: "common" | "uncommon" | "rare"; label: string; items: string[] }[];
  serious: Warning[];
  /** Short labels for what a prescriber watches ("Blood sodium in people at higher risk"). */
  monitoring: string[];
  /** Medicines the record says must not be combined with this one. */
  doNotCombine: string[];
  contraindications: { absolute: string[]; relative: string[] };
  /** Whether the record's warnings concern suicidal thoughts (the page then shows 988). */
  suicideRisk: boolean;
}

/** "Worsening mood and suicidal thoughts: especially…" → "Worsening mood and suicidal thoughts". */
function monitorLabel(parameter: string): string {
  const text = plain(parameter);
  const head = (text.split(/[:—(]/)[0] ?? text).replace(/\s+/g, " ").trim().replace(/[.,;]$/, "");
  // "Before starting: kidney and thyroid tests…" names a moment, not a check; keep what follows.
  if (/^(before|after|during|for|when|if|at|early|ongoing|periodic|regular|routine)\b/i.test(head) && head.split(" ").length <= 4) {
    const rest = text.slice(head.length).replace(/^[\s:—(]+/, "").split(/[;.]\s/)[0]?.replace(/[).]+$/, "").trim();
    const joined = rest ? `${head}: ${rest}` : head;
    return upperFirst(joined.length <= 110 ? joined : head);
  }
  return upperFirst(head);
}

/** "MAO inhibitors (including methylene blue)" from interactions the record marks as never together. */
export function doNotCombineOf(t: TreatmentV3): string[] {
  const safety = obj(t.clinical_profile?.safety) ?? {};
  const interactions = Array.isArray(safety.interactions) ? (safety.interactions as Rec[]) : [];
  const never = /should not be (?:used|taken|combined) (?:together|with)|do not combine|must not be combined|contraindicated|never combine|avoid combining/i;
  return [
    ...new Set(
      interactions
        .filter((i) => never.test(`${str(i.mechanism) ?? ""} ${str(i.action) ?? ""}`))
        .map((i) => str(i.interactant))
        .filter((n): n is string => Boolean(n))
        .map((n) => upperFirst(plain(n)))
    ),
  ];
}

/**
 * "Seizures (rare but serious; risk increases at higher doses…)" →
 * { headline: "Seizures", detail: "Rare but serious; risk increases…" }. Never
 * cut short: a long risk keeps all its words.
 */
export function splitSeriousRisk(risk: string): Warning {
  const text = plain(risk).replace(/\s*MEDICAL EMERGENCY\.?$/i, " This is a medical emergency.").trim();
  const colon = text.search(/[:—]/);
  if (colon > 2 && colon <= 90) {
    const detail = text.slice(colon + 1).trim();
    return { headline: text.slice(0, colon).trim(), detail: detail ? upperFirst(detail) : null };
  }
  const paren = text.indexOf(" (");
  if (paren > 2 && paren <= 70) {
    const inside = text.slice(paren + 2).replace(/\)\s*$/, "").replace(/\)\s*/, ". ").trim();
    return { headline: text.slice(0, paren).trim(), detail: inside ? upperFirst(inside.replace(/\.\s*$/, "")) : null };
  }
  return { headline: text, detail: null };
}

export function seriousRisksOf(t: TreatmentV3): Warning[] {
  const safety = obj(t.clinical_profile?.safety) ?? {};
  const list = Array.isArray(safety.serious_risks) ? (safety.serious_risks as unknown[]) : [];
  return list
    .map((r) => (typeof r === "string" ? r : str(obj(r)?.risk)))
    .filter((r): r is string => Boolean(r && !PLACEHOLDER.test(r)))
    .map(splitSeriousRisk);
}

export function risksOf(t: TreatmentV3, x: TreatmentExperience): RisksModel {
  const kind = treatmentKind(t);
  const safety = obj(t.clinical_profile?.safety) ?? {};
  const section = (t.sections ?? []).find((s) => s.type === "side_effects") as Rec | undefined;
  const contraSection = (t.sections ?? []).find((s) => s.type === "contraindications") as Rec | undefined;

  const tiers: RisksModel["tiers"] = [];
  if (section) {
    const labels = { common: "Common", uncommon: "Less common", rare: "Rare" } as const;
    for (const id of ["common", "uncommon", "rare"] as const) {
      const items = strings(section[id]).map(upperFirst);
      if (items.length) tiers.push({ id, label: labels[id], items });
    }
  }
  const usesTiers = tiers.length > 0 && kind !== "medication" && kind !== "supplement";

  const contra = Array.isArray(safety.contraindications) ? (safety.contraindications as Rec[]) : [];
  const absolute = [
    ...contra.filter((c) => str(c.type) === "absolute").map((c) => str(c.contraindication)),
    ...strings(contraSection?.absolute),
  ].filter((c): c is string => Boolean(c)).map((c) => upperFirst(plain(c)));
  const relative = [
    ...contra.filter((c) => str(c.type) === "relative").map((c) => str(c.contraindication)),
    ...strings(contraSection?.relative),
  ].filter((c): c is string => Boolean(c)).map((c) => upperFirst(plain(c)));

  const monitoring = (Array.isArray(safety.monitoring_requirements) ? (safety.monitoring_requirements as Rec[]) : [])
    .map((m) => str(m.parameter))
    .filter((p): p is string => Boolean(p))
    .map(monitorLabel)
    .filter((m) => m.length > 2);

  const serious = seriousRisksOf(t);
  // A therapy's rare "dropout" is already in its tiers; do not say it twice.
  const inTiers = new Set(tiers.flatMap((tier) => tier.items.map((i) => i.toLowerCase())));
  const warningText = [x.boxedWarning ?? "", ...serious.map((w) => `${w.headline} ${w.detail ?? ""}`)].join(" ");
  return {
    common: usesTiers ? [] : x.sideEffects,
    tiers: usesTiers ? tiers : [],
    serious: usesTiers ? serious.filter((w) => !inTiers.has(`${w.headline}${w.detail ? ` (${lowerFirst(w.detail)})` : ""}`.toLowerCase()) && !inTiers.has(w.headline.toLowerCase())) : serious,
    monitoring: [...new Set(monitoring)],
    doNotCombine: doNotCombineOf(t),
    contraindications: { absolute: [...new Set(absolute)], relative: [...new Set(relative)] },
    suicideRisk: /suicid/i.test(warningText),
  };
}

// ---------------------------------------------------------------------------
// Evidence and sources

export interface EvidenceModel {
  /** The record's summary of the evidence ("Strong—hundreds of randomized controlled trials…"). */
  level: string | null;
  support: string | null;
  /** A medicine's efficacy statement ("Typical clinical response window: 4–6 weeks…"). */
  efficacy: { metric: string | null; value: string | null; text: string | null } | null;
  /** Where it fits in care, in the record's words. */
  placeInCare: string | null;
  studies: string[];
  limitations: string | null;
}

export function evidenceOf(t: TreatmentV3): EvidenceModel | null {
  const sections = t.sections ?? [];
  const ev = obj(t.clinical_profile?.evidence) ?? {};
  const research = sections.find((s) => s.type === "research_evidence") as Rec | undefined;
  const efficacy = sections.find((s) => s.type === "efficacy") as Rec | undefined;
  const context = sections.find((s) => s.type === "clinical_context") as Rec | undefined;
  const level = sentences(str(ev.overall_level_original) ?? str(ev.overall_level), 2);
  const support = sentences(str(ev.research_support), 2);
  const metric = str(efficacy?.metric);
  const value = str(efficacy?.value);
  const eff = efficacy
    ? {
        metric: metric && !PLACEHOLDER.test(metric) ? plain(metric) : null,
        value: value && !PLACEHOLDER.test(value) ? plain(value) : null,
        text: sentences(str(efficacy.text), 3),
      }
    : null;
  const studies = strings(research?.studies);
  const limitations = sentences(str(research?.limitations), 3);
  const placeInCare = sentences(str(context?.text), 3);
  const has = level || support || studies.length || limitations || placeInCare || (eff && (eff.text || eff.value));
  return has ? { level, support, efficacy: eff && (eff.text || eff.value) ? eff : null, placeInCare, studies, limitations } : null;
}

export interface SourceItem {
  title: string;
  url: string | null;
  detail: string | null;
}

/** Every source the record names, once: its sources list, its references section and the efficacy citation. */
export function sourcesOf(t: TreatmentV3): SourceItem[] {
  const out: SourceItem[] = [];
  const seen = new Set<string>();
  const add = (title: string | null, url: string | null, detail: string | null) => {
    if (!title || PLACEHOLDER.test(title)) return;
    const cleanUrl = url && /^https?:\/\//.test(url) ? url : null;
    const key = (cleanUrl ?? title).toLowerCase().replace(/[#?].*$/, "");
    const titleKey = title.toLowerCase();
    if (seen.has(key) || seen.has(titleKey)) return;
    seen.add(key);
    seen.add(titleKey);
    out.push({ title: plain(title), url: cleanUrl, detail: detail && !PLACEHOLDER.test(detail) ? plain(detail) : null });
  };
  for (const s of t.sources ?? []) {
    const bits = [s.authors, s.journal, s.year ? String(s.year) : null].filter((b): b is string => Boolean(b && !PLACEHOLDER.test(b)));
    add(s.title, s.url ?? (s.pmid && /^\d+$/.test(s.pmid) ? `https://pubmed.ncbi.nlm.nih.gov/${s.pmid}/` : null), bits.join(" · ") || s.description || null);
  }
  const refs = (t.sections ?? []).find((s) => s.type === "references") as Rec | undefined;
  const list = [...(Array.isArray(refs?.items) ? (refs!.items as unknown[]) : []), ...(Array.isArray(refs?.references) ? (refs!.references as unknown[]) : [])];
  for (const r of list) {
    if (typeof r === "string") add(r, null, null);
    else {
      const o = obj(r);
      if (o) add(str(o.label) ?? str(o.title) ?? str(o.citation), str(o.url), str(o.description) ?? str(o.source));
    }
  }
  const efficacy = (t.sections ?? []).find((s) => s.type === "efficacy") as Rec | undefined;
  const citation = obj(efficacy?.citation);
  if (citation) {
    const bits = [str(citation.authors), str(citation.journal), typeof citation.year === "number" ? String(citation.year) : null].filter((b): b is string => Boolean(b && !PLACEHOLDER.test(b)));
    const doi = str(citation.doi);
    const pmid = str(citation.pmid);
    add(str(citation.title), doi && /^10\./.test(doi) ? `https://doi.org/${doi}` : pmid && /^\d+$/.test(pmid) ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : null, bits.join(" · ") || null);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Research status

/**
 * The plain status a reader needs for kinds whose standing is not a drug
 * approval: a supplement's regulatory note, an investigational treatment's
 * research status, the record's summary of the evidence. Medicines and
 * therapies have none (their uses carry it).
 */
export function researchStatus(t: TreatmentV3): { label: string; text: string } | null {
  const kind = treatmentKind(t);
  const details = obj(obj(t.clinical_profile?.modality_details)?.details) ?? {};
  const ev = obj(t.clinical_profile?.evidence) ?? {};
  const level = sentences(str(ev.overall_level_original) ?? str(ev.overall_level), 1);
  if (kind === "supplement") {
    const note = str(details.regulatory_notes);
    if (note) return { label: "Regulation", text: upperFirst(plain(note).replace(/\.?$/, ".")) };
    return null;
  }
  if (kind === "investigational") {
    return { label: "In research", text: `Still being studied for mental health; not an established treatment.${level ? ` Evidence so far: ${lowerFirst(level)}` : ""}` };
  }
  if (kind === "complementary" || kind === "procedure") {
    return level ? { label: "Evidence", text: upperFirst(level) } : null;
  }
  return null;
}
