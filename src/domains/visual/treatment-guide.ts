/**
 * Treatment records → the opening and the guide of a treatment reference.
 *
 * The opening says what the treatment is in one line (its names, kind and how
 * it is obtained) and one lede that adds to the title rather than restating
 * it, then what deserves attention first: every boxed warning, each on its
 * own line, and the serious risks the record names. Therapies and procedures
 * open with what a course is like instead: how many sessions, how often, and
 * what happens in one.
 *
 * The guide is the reference's pathways as answers: each row says, in a few
 * words from the record, what its panel holds ("FDA-approved for 6
 * conditions", "4–6 weeks for many conditions", "Nausea, diarrhea and
 * insomnia"), so a reader with a minute is oriented and a reader with an hour
 * opens the panel.
 *
 * Pure, and checked over every record in `__tests__/treatment-guide.test.ts`:
 * nothing is invented, every sentence and figure is the record's own, and an
 * answer the record cannot give is left out rather than guessed.
 */

import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import type { SideEffect, TreatmentExperience, Warning } from "@/domains/treatments/experience/model";
import {
  boxedPlainOf,
  brandLine,
  classLine,
  conditionLabel,
  displayTitle,
  isDrugLike,
  risksOf,
  sentences,
  treatmentKind,
  type CourseModel,
  type TreatmentKind,
  type UseGroups,
} from "./treatment-visuals";

type Rec = Record<string, unknown>;

/** A name inside a sentence: "serotonin syndrome", but "QT prolongation", "MAO inhibitors" and "Stevens–Johnson…" keep their capitals. */
const lowerFirst = (s: string) => ((/^[A-Z][a-z]/.test(s) || /^An? [a-z]/.test(s)) && !/^[A-Z][a-z]*[–\-/][A-Z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

const STOP = new Set(["which", "there", "their", "about", "other", "these", "those", "while", "being", "could", "would", "should", "after", "before", "under", "people", "years", "taking", "using"]);
const words = (text: string) => new Set((text.toLowerCase().match(/[a-z]{5,}/g) ?? []).filter((w) => !STOP.has(w)));
/** Whether a sentence says much of what a boxed warning already says (three or more of its words). */
function restatesWarning(sentence: string, warning: string | null): boolean {
  if (!warning) return false;
  const w = words(warning);
  let shared = 0;
  for (const word of words(sentence)) if (w.has(word)) shared++;
  return shared >= 3;
}
const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "a, b and c"; "a or b". */
export function joinWords(items: string[], word = "and"): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${word} ${items[items.length - 1]}`;
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** "6 conditions", "one condition": numbers people read at a glance, words for the small ones in prose. */
export const countOf = (n: number, noun: string, plural = `${noun}s`) => `${n <= 10 ? WORDS[n] : n} ${n === 1 ? noun : plural}`;

// ---------------------------------------------------------------------------
// The opening

/**
 * The names and kind on one line, then how it is obtained, from the record:
 * "Zoloft · SSRI antidepressant · Prescription · Generic available". A
 * controlled medicine says its schedule.
 */
export function contextLine(t: TreatmentV3): string[] {
  const kind = treatmentKind(t);
  const out = [brandLine(t), classLine(t)].filter((v): v is string => Boolean(v));
  if (kind === "medication" || kind === "supplement") {
    const access = (t.clinical_profile?.access ?? {}) as Rec;
    const controlled = (access.controlled_substance ?? null) as Rec | null;
    if (access.prescription_required === true) out.push("Prescription");
    else if (access.prescription_required === false && kind === "medication") out.push("Over the counter");
    if (controlled?.is_controlled === true) out.push(typeof controlled.schedule === "string" && controlled.schedule.trim() ? `Controlled, ${controlled.schedule.trim().replace(/^schedule\s+/i, "Schedule ")}` : "Controlled substance");
    if (access.generic_available === true) out.push("Generic available");
  }
  return [...new Set(out)];
}

/** The topic a boxed warning already states, so the lede does not say it again just above it. */
const BOXED_TOPIC = /suicid|boxed|black[- ]box|dementia-related/i;

/**
 * The one paragraph under the title. A medicine's record usually opens with
 * a sentence that restates the title, brand, class and uses ("Sertraline
 * (Zoloft) is an SSRI used for depression, panic, OCD…"); the title, the line
 * under it and the guide already say all of that, so the lede is the record's
 * next sentences instead ("It usually takes weeks—not hours—to work. Early
 * side effects… can show up before benefits."), leaving out one the boxed
 * warning states. A record with nothing after its opening sentence, and every
 * other kind (whose opening sentence does not restate a title), keep it.
 */
export function ledeOf(t: TreatmentV3, hasUses = true, boxed: string | null = null): string | null {
  const summary = t.patient_summary ?? t.summary ?? t.description ?? null;
  const first = sentences(summary, 1);
  if (!first) return null;
  // Only where the page already says what it is (its class under the title, its uses in the guide).
  if (treatmentKind(t) !== "medication" || !classLine(t) || !hasUses) return first;
  const title = displayTitle(t).toLowerCase();
  const brands = (t.identity?.brand_names ?? []).filter((b): b is string => typeof b === "string" && b.trim().length > 2).map((b) => b.toLowerCase());
  const opener = first.toLowerCase();
  const restates = opener.startsWith(title) || brands.some((b) => opener.startsWith(b)) || /^this (medicine|medication)\b/.test(opener);
  if (!restates) return first;
  const rest = (sentences(summary, 4) ?? "").slice(first.length).trim();
  const next = (sentences(rest, 3) ?? "")
    .split(/(?<=[.!?]["”’)]?)\s+(?=["“‘(]?[A-Z0-9])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !BOXED_TOPIC.test(s) && !restatesWarning(s, boxed));
  // A sentence that leans on the one before ("But it's not a 'set it and forget it' med…", "The biggest is…",
  // "It can also cause…") cannot open a page: without the opener it reads as a dangling addition, and the page
  // would open on side effects alone.
  if (
    next.length === 0 ||
    /^(?:But|And|Or|So|Yet|However|Still|Also|Plus|Though|Although|Even so|That|These|Those|The (?:biggest|main|most|other|first|second|catch)|Its (?:biggest|main))\b/.test(next[0]) ||
    /^(?:\S+\s+){0,3}also\b(?!\s+(?:known|called|sold|marketed)\b)/i.test(next[0])
  )
    return first;
  // Two sentences at most, and never a wall of text.
  const two = next.slice(0, 2).join(" ");
  return two.length <= 300 ? two : next[0];
}

// ---------------------------------------------------------------------------
// What deserves attention first

export interface SafetyModel {
  /** Each boxed warning in plain words, one per item (a record can carry several). */
  boxed: string[];
  /** The label's own words, for the risks panel. */
  boxedOfficial: string | null;
  /** The record's serious risks, whole. */
  serious: Warning[];
  /** Up to three short names of serious risks for the opening line, the ones a boxed warning states left out. */
  highlights: string[];
  /** Whether the warnings concern suicidal thoughts (the page then shows 988). */
  suicideRisk: boolean;
}

/**
 * The sentences that continue a boxed warning in the shared plain wording
 * ("It is not approved for that.", "Tell someone right away if that
 * happens.", "Regular blood tests are needed."). Every other sentence starts
 * a warning of its own, so a new warning is never folded into the one before.
 */
const CONTINUES = /^(?:Take it|An ECG|Call your|Tell (?:your|someone)|Regular blood tests|Stop it|It is|Do not)\b/;

/**
 * The plain boxed-warning text as separate warnings: "Raises the risk of death
 * in older adults with dementia-related psychosis. It is not approved for
 * that. In people under 25, it can raise suicidal thoughts…" → two items.
 * Every word is kept.
 */
export function splitBoxed(plain: string | null): string[] {
  if (!plain) return [];
  const parts = plain.split(/(?<=[.!?])\s+(?=[A-Z])/).map((s) => s.trim()).filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    if (out.length === 0 || !CONTINUES.test(p)) out.push(p);
    else out[out.length - 1] = `${out[out.length - 1]} ${p}`;
  }
  return out;
}

/** A serious risk's short name for a sentence: "Severe low blood sodium", "Tardive dyskinesia"; null when it has none short enough. */
function shortName(w: Warning): string | null {
  const head = w.headline.split(/\s[–-]\s/)[0].replace(/\.$/, "").replace(/\s*\([^()]*\)\s*$/, "").trim();
  return head.length >= 4 && head.length <= 48 ? head : null;
}

export function safetyOf(t: TreatmentV3, x: TreatmentExperience): SafetyModel {
  const plain = boxedPlainOf(x);
  const boxed = splitBoxed(plain);
  const risks = risksOf(t, x);
  const serious = risks.serious;
  // A serious risk the boxed warning already states is not named again beside it: in its plain words, or in the label's
  // own (most of the risk's words appear in the official text: "Myocarditis and cardiomyopathy", "Seizures").
  const official = words(`${x.boxedWarning ?? ""} ${plain ?? ""}`);
  const covered = (headline: string) => {
    const sig = [...words(headline)];
    return sig.length > 0 && sig.filter((w) => official.has(w)).length / sig.length >= 0.67;
  };
  const restates = (w: Warning) =>
    Boolean(plain) &&
    ((/suicid/i.test(w.headline) && /suicid/i.test(plain!)) ||
      (/dementia/i.test(w.headline) && /dementia/i.test(plain!)) ||
      restatesWarning(w.headline, boxed.join(" ")) ||
      (/white blood cell|neutropen|agranulocyt/i.test(w.headline) && /white blood cell/i.test(plain!)) ||
      covered(shortName(w) ?? w.headline) ||
      covered((shortName(w) ?? w.headline).split(",")[0]));
  const highlights = serious
    .filter((w) => !restates(w))
    .map(shortName)
    .filter((n): n is string => Boolean(n))
    .slice(0, 3);
  return { boxed, boxedOfficial: x.boxedWarning, serious, highlights, suicideRisk: risks.suicideRisk };
}

/** "Serious risks include serotonin syndrome, mania/hypomania and severe low blood sodium." */
export function highlightSentence(highlights: string[]): string | null {
  if (highlights.length === 0) return null;
  return `Serious risks include ${joinWords(highlights.map(lowerFirst))}.`;
}

// ---------------------------------------------------------------------------
// What a course is like

export interface CourseFigure {
  /** What one mark stands for. */
  unit: "session" | "week" | "month";
  /** Marks drawn solid: the low end of the record's range. */
  low: number;
  /** Marks drawn in outline up to here: the high end. */
  high: number;
  /** The record's own words for it: "12–20 sessions on average". */
  text: string;
}

const RANGE = /(\d{1,2})\s*(?:–|-|to)\s*(\d{1,2})\s*(sessions?|treatments?|weeks?|months?)\b/i;
const SINGLE = /\b(\d{1,2})\s*(sessions?|treatments?|weeks?|months?)\b/i;
const CAP = { session: 40, week: 16, month: 24 } as const;

function figureFrom(text: string | null): CourseFigure | null {
  if (!text) return null;
  const m = text.match(RANGE);
  const unitOf = (u: string): CourseFigure["unit"] => (/^month/i.test(u) ? "month" : /^week/i.test(u) ? "week" : "session");
  if (m) {
    const low = Number(m[1]);
    const high = Number(m[2]);
    const unit = unitOf(m[3]);
    if (low >= 1 && high > low && high <= CAP[unit]) return { unit, low, high, text };
    return null;
  }
  const s = text.match(SINGLE);
  if (s && !/\bper session\b|\beach\b/i.test(text)) {
    const n = Number(s[1]);
    const unit = unitOf(s[2]);
    if (n >= 1 && n <= CAP[unit]) return { unit, low: n, high: n, text };
  }
  return null;
}

/**
 * How long a course is, as marks to count: sessions when the record counts
 * them ("12–20 sessions on average", "6–12 treatments per acute course"),
 * otherwise weeks or months ("daily sessions for 4–6 weeks"). Only a clean
 * figure is drawn; anything else stays words.
 */
export function courseFigure(course: CourseModel | null): CourseFigure | null {
  if (!course) return null;
  const candidates = [course.length, course.total];
  const sessions = candidates.map(figureFrom).find((f) => f?.unit === "session");
  return sessions ?? figureFrom(course.length) ?? figureFrom(course.total);
}

// ---------------------------------------------------------------------------
// The guide's answers

/** "FDA-approved for 6 conditions; 4 off-label uses", "Major depressive disorder, Generalized anxiety disorder and 11 more". */
export function usesAnswer(groups: UseGroups, kind: TreatmentKind): string | null {
  const listed = [...groups.main, ...groups.other];
  const extra = groups.extra.length;
  if (listed.length === 0 && extra === 0) return null;
  if (isDrugLike(kind) && groups.approved) {
    const parts = [`${kind === "procedure" ? "FDA-cleared or approved" : "FDA-approved"} for ${n(groups.main.length, "condition")}`];
    if (groups.other.length) parts.push(`also used for ${groups.other.length}`);
    if (extra) parts.push(`${extra} off-label`);
    return parts.join("; ");
  }
  if (listed.length === 0) return isDrugLike(kind) ? `Used off-label, for ${n(extra, "condition")}` : named(groups.extra);
  return named(listed, extra);
}

/** Digits for answers read at a glance: "6 conditions". */
const n = (count: number, noun: string) => `${count} ${count === 1 ? noun : `${noun}s`}`;

/**
 * A use's name as a page shows it: the record's condition name in sentence
 * case, without a note claiming approval that the record does not flag
 * ("Epilepsy (FDA-approved)" on a use whose approval is not recorded).
 */
export function labelOfUse(u: { name: string; fdaApproved?: boolean }): string {
  const label = conditionLabel(u.name);
  return u.fdaApproved ? label : label.replace(/\s*\([^()]*\bFDA\b[^()]*\)/i, "").trim();
}

/** "Major depressive disorder, generalized anxiety disorder and 11 more": short names, so the answer stays an answer. */
function named(uses: { name: string; fdaApproved?: boolean }[], more = 0): string {
  // A qualifier stays ("Major depressive disorder (treatment-resistant)") unless the name is long; a use written as a
  // description ("Long-term weight management, alongside a reduced-calorie diet…") answers by its first phrase.
  const short = uses
    .map((u) => labelOfUse(u))
    .map((name) => (name.length > 50 ? name.replace(/\s*\([^()]*\)\s*$/, "").split(/\s*\(/)[0].trim() : name))
    .map((name) => (name.length > 60 ? name.split(/,\s/)[0] : name))
    .filter((name) => name.length >= 3);
  const take = short[0] && short[0].length > 40 ? 1 : 2;
  const shown = short.slice(0, take).map((name, i) => (i === 0 ? name : lowerFirst(name)));
  const rest = uses.length - shown.length + more;
  return rest > 0 ? `${shown.join(", ")} and ${rest} more` : joinWords(shown);
}

/** "Nausea, diarrhea and insomnia": the record's most common, in its order of how often. */
export function effectsAnswer(effects: SideEffect[]): string | null {
  // A long entry ("Movement side effects: shaking, stiffness…") answers by its name.
  const names = effects
    .map((e) => e.effect.split(/[:(]/)[0].replace(/\s*[,;]\s*$/, "").trim())
    // "Gastrointestinal Symptoms" reads "Gastrointestinal symptoms": records title-case some names; acronyms stay.
    .map((name) => name.replace(/(?<=\s)([A-Z])([a-z]+)\b/g, (_, a: string, b: string) => a.toLowerCase() + b))
    .filter((name) => name.length >= 3 && name.length <= 40)
    .slice(0, 3)
    .map((name, i) => (i === 0 ? upperFirst(name) : lowerFirst(name)));
  return names.length ? joinWords(names) : null;
}

/** "Boxed warning · 7 serious risks"; "9 serious risks"; "Not taken with MAO inhibitors". */
export function risksAnswer(safety: SafetyModel, doNotCombine: string[]): string | null {
  const parts: string[] = [];
  if (safety.boxed.length) parts.push(safety.boxed.length > 1 ? "Boxed warnings" : "Boxed warning");
  if (safety.serious.length) parts.push(n(safety.serious.length, "serious risk"));
  if (parts.length) return upperFirst(parts.join(" · "));
  if (doNotCombine.length) return `Not taken with ${joinWords(doNotCombine.slice(0, 2).map(lowerFirst))}`;
  return null;
}

/** "Weekly sessions · 12–20 sessions on average": how often and how long a course is, as the record states them. */
export function rhythmAnswer(course: CourseModel | null): string | null {
  if (!course) return null;
  const freq = course.frequency ? course.frequency.split(/[,;(]/)[0].trim() : null;
  const length = course.length ?? null;
  // "Typically daily sessions for 4–6 weeks" already says how often.
  const sameWord = freq && length ? length.toLowerCase().includes(freq.split(" ")[0].toLowerCase()) : false;
  const bits = [sameWord ? null : freq, length].filter((b): b is string => Boolean(b && b.length <= 70));
  return bits.length ? upperFirst(bits.map((b, i) => (i === 0 ? b : lowerFirst(b))).join(" · ")) : null;
}

/** What happens, in the record's first sentence about how it works, when that sentence is short; else the first step of a course. */
export function happensAnswer(mechanism: string | null, course: CourseModel | null): string | null {
  const first = sentences(mechanism, 1);
  if (first && first.length <= 120) return first;
  const step = course?.steps.find((s) => s.id !== "prep") ?? course?.steps[0];
  return step && step.title.length <= 110 ? step.title : null;
}

/** Up to three short items as one answer ("Psychiatrists, neurologists and trained TMS technicians"), else the first item whole. */
export function listAnswer(items: string[], max = 80): string | null {
  const clean = items.map((i) => i.replace(/\.$/, "").trim()).filter(Boolean);
  for (const n of [3, 2]) {
    if (clean.length < n) continue;
    const joined = joinWords(clean.slice(0, n).map((c, i) => (i === 0 ? upperFirst(c) : lowerFirst(c))));
    if (joined.length <= max) return clean.length > n ? `${joined.replace(/ and ([^,]+)$/, ", $1")} and others` : joined;
  }
  return firstOf(clean);
}

/** The first item of a list, whole, when it is short enough to answer at a glance. */
export function firstOf(items: string[], max = 90): string | null {
  const first = items.find((i) => i.length <= max) ?? null;
  return first ? upperFirst(first.replace(/\.$/, "")) : null;
}

/**
 * The record's verdict on the evidence: its first sentence when short ("High
 * for depression and OCD; moderate for other conditions."), else the verdict
 * before its explanation ("Very strong" from "Very strong—supported by…").
 */
export function evidenceAnswer(level: string | null): string | null {
  const first = sentences(level, 1);
  if (!first) return null;
  if (first.length <= 100) return first;
  const head = first.split(/—|–|;|:/)[0].replace(/\.$/, "").trim();
  return head.length >= 3 && head.length <= 90 ? upperFirst(head) : null;
}

/**
 * A record's name as it reads mid-sentence: "Cognitive Behavioral Therapy for
 * Insomnia" → "cognitive behavioral therapy for insomnia"; names already in
 * sentence case, acronyms and brands keep their capitals ("TMS", "Zoloft").
 */
export function nameInSentence(name: string): string {
  const bare = name.replace(/\s*\([^()]*\)\s*$/, "").trim();
  const words = bare.split(/\s+/);
  const titled = words.length > 1 && words.filter((w) => /^[A-Z][a-z]/.test(w)).length >= Math.ceil(words.length * 0.6);
  const sentence = titled ? words.map((w, i) => (i > 0 && /^[A-Z][a-z]+$/.test(w) ? w.toLowerCase() : w)).join(" ") : bare;
  return lowerFirst(sentence);
}

/** "Beside escitalopram, bupropion and 2 more": who it is compared with on its page; else its family. */
export function compareAnswer(names: string[], familySize: number | null): string | null {
  if (names.length) {
    const shown = names.slice(0, 2).map(nameInSentence);
    const rest = names.length - shown.length;
    return `Beside ${rest > 0 ? `${shown.join(", ")} and ${rest} more` : joinWords(shown)}`;
  }
  return familySize ? `Beside ${familySize} ${familySize === 1 ? "other" : "others"} in its family` : null;
}
