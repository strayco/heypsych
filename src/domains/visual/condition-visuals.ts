/**
 * Condition records → visual primitives.
 *
 * - signClusters: how the condition's signs group (ClusterMap).
 * - assessmentSteps: what an evaluation involves, in order (Pathway).
 * - lifeStages: how it shows across ages (StageRail).
 * - firstChoiceComparison: the usual first treatments side by side on what
 *   their records hold (ComparisonMatrix). Server only: it reads treatment
 *   records.
 *
 * Pure apart from reading records. Nothing is scored or inferred.
 */

import type { ConditionExperience } from "@/domains/conditions/experience/model";
import { labelFor } from "@/domains/conditions/experience/model";
import type { Cluster, Matrix, MatrixCell, MatrixRow, PathwayStep, Stage } from "./schema";

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const list = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : str((x as Record<string, unknown>)?.text) ?? str((x as Record<string, unknown>)?.description) ?? "")).filter(Boolean) : [];

function shorten(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  // Cut at a clause, the clause ends as a sentence: "…medical conditions." not "…medical conditions;".
  return stop > max * 0.5 ? cut.slice(0, stop + 1).replace(/;$/, ".") : `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}

/** The condition's symptom groups as branches of one concept, a few signs each. */
export function signClusters(x: ConditionExperience, maxGroups = 6, maxItems = 3): Cluster[] {
  return x.symptoms.slice(0, maxGroups).map((g) => ({
    id: g.id,
    label: g.label,
    items: g.items.slice(0, maxItems).map((i) => shorten(i, 90)),
    ...(g.items.length > maxItems ? { more: g.items.length - maxItems } : {}),
  }));
}

/** Who carries out the evaluation is said where the page talks about finding care, not as a step. */
const NOT_A_STEP = new Set(["team_and_process", "team_and_context"]);

/**
 * What each part of an evaluation is, in words a patient or parent uses. The
 * record's own description stays as the step's detail; only the name of the
 * part is plain ("History psychosocial" is a data key read aloud).
 */
const STEP_TITLES: Record<string, string> = {
  clinical_interview: "A conversation about what has been happening",
  history: "A conversation about what has been happening",
  history_psychosocial: "A conversation about what has been happening",
  history_observation: "A conversation, and what the clinician notices",
  history_physical: "Your history and a physical exam",
  history_environment: "Your history and surroundings",
  collateral_information: "Hearing from people who know you",
  developmental_history: "Development and the early years",
  standardized_measures: "Questionnaires and rating scales",
  standardized_tools: "Questionnaires and rating scales",
  screening_tools: "Questionnaires and rating scales",
  rating_scales: "Questionnaires and rating scales",
  screeners_rating_scales: "Questionnaires and rating scales",
  gold_standard_measures: "Structured interviews",
  medical_assessment: "A medical check",
  medical_workup: "A medical check",
  physical_exam: "A physical exam",
  medical_and_psychiatric_screen: "A medical and mental health check",
  differential_diagnosis: "Ruling out other explanations",
  rule_outs: "Ruling out other explanations",
  comorbidity_screen: "Checking for conditions that often come with it",
  risk_stratification: "Checking safety",
  risk_assessment: "Checking safety",
  functional_assessment: "How daily life is affected",
  duration_and_pervasiveness: "How long, and in how many places",
  cultural_considerations: "Culture and context",
  cognitive_language_adaptive: "Thinking, language and everyday skills",
  sensory_motor_other: "Senses, movement and medical causes",
  speech_language_assessment: "A speech and language assessment",
  neuroimaging: "Brain imaging, when it is needed",
};

/**
 * The record's evaluation, in its order, as steps: named parts
 * (`evaluation.clinical_interview`), or, where a record lists its evaluation
 * as plain sentences (`evaluation_approach`), each sentence as a step.
 */
export function assessmentSteps(content: Record<string, unknown>): PathwayStep[] {
  const ev = content.evaluation;
  if (ev && typeof ev === "object" && !Array.isArray(ev)) {
    const used = new Set<string>();
    const steps = Object.entries(ev as Record<string, unknown>)
      .filter(([k]) => !NOT_A_STEP.has(k))
      .map(([k, v]) => {
        const text = Array.isArray(v) ? list(v).join(", ") : str(v);
        if (!text) return null;
        // Two parts that read alike in plain words keep the record's own names apart.
        const plainTitle = STEP_TITLES[k];
        const title = plainTitle && !used.has(plainTitle) ? plainTitle : labelFor(k);
        used.add(title);
        return { id: k, title, detail: shorten(text, 220) };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);
    if (steps.length) return steps;
  }
  const sentences = Array.isArray(content.evaluation_approach) ? list(content.evaluation_approach) : Array.isArray(ev) ? list(ev) : [];
  return sentences.map((s, i) => ({ id: `step-${i + 1}`, title: shorten(s, 160) }));
}

/** How the condition shows at each age the record describes, in its order. */
export function lifeStages(content: Record<string, unknown>): Stage[] {
  const st = content.developmental_stages;
  if (!st || typeof st !== "object" || Array.isArray(st)) return [];
  return Object.entries(st as Record<string, unknown>)
    .map(([k, v]) => ({ id: k, label: labelFor(k), items: (Array.isArray(v) ? list(v) : str(v) ? [str(v)!] : []).map((i) => shorten(i, 120)) }))
    .filter((s) => s.items.length > 0);
}

// ---------------------------------------------------------------------------
// The usual first choices, compared

export interface ComparableTreatment {
  slug: string;
  name: string;
  modality: string;
  use: "primary" | "secondary" | "off_label";
  fdaApproved: boolean;
  weight: number;
}

/** What a treatment record says, as far as the comparison needs it. Read by the caller (server). */
export interface TreatmentFacts {
  kind: string | null;
  onset: string | null;
  routes: string[];
  formats: string[];
  sessionLength: string | null;
  sideEffects: { effect: string; per100: number | null }[];
}

const KIND_WORD: Record<string, string> = { medication: "Medication", therapy: "Talk therapy", interventional: "Procedure", supplement: "Supplement", alternative: "Complementary", investigational: "In research" };

/** "Depression: initial effects within 1–2 weeks" on an anxiety page is about another condition. */
function onsetFor(onset: string | null, conditionName: string): string | null {
  if (!onset) return null;
  const m = onset.match(/^([^:]{3,40}):\s*(.+)$/);
  if (!m) return onset;
  const about = m[1].toLowerCase();
  const name = conditionName.toLowerCase();
  const stem = (w: string) => w.replace(/(ive|ion|ions|ers|er|s)$/,"");
  const overlap = about.split(/[\s/,-]+/).filter((w) => w.length > 3).some((w) => name.includes(stem(w)));
  return overlap ? m[2].replace(/^./, (c) => c.toUpperCase()) : null;
}

/** "Decreased Appetite and Weight Loss" → "Decreased appetite and weight loss"; acronyms (QT, GI) stay. */
export function sentenceCase(text: string): string {
  const words = text.split(" ");
  const titled = words.filter((w) => /^[A-Z][a-z]/.test(w)).length;
  if (words.length < 2 || titled < Math.ceil(words.length / 2)) return text;
  return words.map((w, i) => (i === 0 || /^[A-Z0-9]{2,}$/.test(w) ? w : w.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()))).join(" ");
}

function lower(list: string[]): string {
  // Lower-case later items mid-sentence, word by word, leaving acronyms (CBT, IV) as written.
  const soften = (x: string) => x.split(" ").map((w) => (/^[A-Z][a-z]/.test(w) ? w.charAt(0).toLowerCase() + w.slice(1) : w)).join(" ");
  const l = list.map((x, i) => (i === 0 ? x : soften(x)));
  return l.length <= 2 ? l.join(" or ") : `${l.slice(0, -1).join(", ")} or ${l[l.length - 1]}`;
}

/**
 * Up to three first-choice medications and three first-choice therapies (the
 * domain's first-line ordering), side by side: what kind it is, whether this
 * use is FDA-approved, when it starts working, how it is given, and its most
 * common side effects with their rates. Every gap says so.
 */
/** Which treatments the comparison draws: up to three first-choice medications and three first-choice therapies. */
export function comparisonCandidates(treatments: ComparableTreatment[], therapyFirst = false): ComparableTreatment[] {
  // One product per molecule: three methylphenidate formulations are one choice, not three.
  const molecule = (t: ComparableTreatment) => t.name.split(/[\s(/]/)[0].toLowerCase();
  const firstLine = (m: string) => {
    const seen = new Set<string>();
    return treatments.filter((t) => {
      if (t.modality !== m || t.weight >= 0 || t.use === "off_label") return false;
      if (m !== "medication") return true;
      const key = molecule(t);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  // Medicines first unless the condition's guideline puts a psychological treatment first (first-choices.ts).
  const meds = firstLine("medication").slice(0, 3);
  const therapies = firstLine("therapy").slice(0, 3);
  return therapyFirst ? [...therapies, ...meds] : [...meds, ...therapies];
}

export function firstChoiceComparison(
  conditionName: string,
  treatments: ComparableTreatment[],
  facts: Map<string, TreatmentFacts>,
  /** On a treatment's own page: that treatment, shown first and marked, beside the usual first choices. */
  focus?: string,
  therapyFirst = false
): Matrix | null {
  let picks = comparisonCandidates(treatments, therapyFirst);
  if (focus && !picks.some((t) => t.slug === focus)) {
    const self = treatments.find((t) => t.slug === focus);
    if (self) picks = [self, ...picks].slice(0, 6);
  }
  if (focus) picks = [...picks.filter((t) => t.slug === focus), ...picks.filter((t) => t.slug !== focus)];
  picks = picks.filter((t) => facts.has(t.slug));
  if (picks.length < 2) return null;

  const rows: MatrixRow[] = picks.map((t) => {
    const f = facts.get(t.slug)!;
    const isDrug = t.modality === "medication" || t.modality === "interventional";
    // A use the record does not flag is unknown, not "not approved": records flag approval only where checked.
    const approved: MatrixCell =
      t.modality === "investigational"
        ? { kind: "no", text: "In research; not an approved treatment" }
        : !isDrug
          ? { kind: "na", text: "Not a drug: no FDA approval applies" }
          : t.fdaApproved
            ? { kind: "yes", text: "FDA-approved for this" }
            : t.use === "off_label"
              ? { kind: "no", text: "Used off-label" }
              : { kind: "unknown", text: "Approval for this use not in HeyPsych’s records" };
    const onset = onsetFor(f.onset, conditionName);
    const session = f.sessionLength ? `${f.sessionLength.replace(/\bminutes\b/, "minute").replace(/\bhours\b/, "hour")} sessions` : null;
    const given = t.modality === "therapy" ? [session, f.formats.length ? lower(f.formats) : null].filter(Boolean).join("; ") : f.routes.length ? lower(f.routes) : "";
    const effects = f.sideEffects.filter((e) => e.effect).slice(0, 2);
    const sideText = effects.map((e) => (e.per100 !== null ? `${sentenceCase(e.effect)} (${e.per100} in 100)` : sentenceCase(e.effect))).join(" · ");
    return {
      id: t.slug,
      label: t.name.replace(/\s*\(.*\)\s*$/, ""),
      href: t.slug === focus ? undefined : `/treatments/${t.slug}`,
      current: t.slug === focus,
      sub: f.kind ?? KIND_WORD[t.modality] ?? undefined,
      cells: [
        { kind: "text", text: KIND_WORD[t.modality] ?? "Treatment" },
        approved,
        // Cells keep the record's whole wording; a table cell wraps, it is never cut short.
        onset ? { kind: "text", text: onset } : { kind: "unknown" },
        given ? { kind: "text", text: given } : { kind: "unknown" },
        sideText ? { kind: "text", text: sideText } : t.modality === "therapy" ? { kind: "na", text: "Not a drug; see what can be hard" } : { kind: "unknown" },
      ],
    };
  });
  return {
    caption: `The usual first choices for ${conditionName}, compared`,
    columns: ["Kind", "FDA approval for this", "Starts working", "How it is given", "Common side effects or downsides"],
    rows,
    note: "Usual first choices follow common guideline picks; the right one depends on the person and is worked out with a clinician. Rates are from clinical studies, as each treatment’s record states them.",
  };
}
