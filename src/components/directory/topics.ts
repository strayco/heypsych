/**
 * Names and tones for the subject areas of the reference, shared by the
 * hubs (/browse, /conditions, /treatments, /symptoms and their sub-pages).
 *
 * Short names match the homepage and the condition-page breadcrumbs, so a
 * topic is called the same thing wherever someone meets it. Tones come from
 * `toneFor` (the same palette as each condition's banner).
 */

import { toneFor, type WaveTone } from "@/components/illustrations/Waves";

export const CONDITION_TOPIC_SHORT: Record<string, string> = {
  "mood-depression": "Depression and bipolar",
  "anxiety-fear": "Anxiety and panic",
  "attention-learning": "ADHD and learning",
  "trauma-stress": "Trauma and PTSD",
  "obsessive-compulsive": "OCD and related",
  "eating-body-image": "Eating and body image",
  "psychotic-disorders": "Psychosis",
  "personality-disorders": "Personality",
  "substance-use-disorders": "Substance use",
  "autism-development": "Autism and development",
  "dementia-memory": "Memory and dementia",
  "behavioral-disorders": "Behavior",
  "sleep-disorders": "Sleep",
  "sexual-health": "Sexual health",
  "dissociative-disorders": "Dissociation",
  "somatic-health-anxiety": "Health anxiety",
};

export function conditionTopicTone(slug: string): WaveTone {
  return toneFor(slug);
}

/** Kinds of treatment, in reading order, each with its own hub. */
export const TREATMENT_KINDS: { id: string; label: string; description: string; href: string; noun: string }[] = [
  { id: "medication", label: "Medications", description: "Prescription medicines: antidepressants, mood stabilizers, stimulants and more.", href: "/treatments/medications", noun: "medications" },
  { id: "therapy", label: "Therapies", description: "Talking and skills-based treatments such as CBT, DBT and EMDR.", href: "/treatments/therapy", noun: "therapies" },
  { id: "interventional", label: "Procedures & devices", description: "TMS, ECT, ketamine, neurofeedback and light therapy.", href: "/treatments/interventional", noun: "procedures" },
  { id: "supplement", label: "Supplements", description: "Nutritional supplements, with what the evidence says.", href: "/treatments/supplements", noun: "supplements" },
  { id: "alternative", label: "Lifestyle & alternative", description: "Meditation, breathwork, yoga, creative arts therapies and other approaches.", href: "/treatments/alternative", noun: "approaches" },
  { id: "investigational", label: "Investigational", description: "Treatments still in clinical trials, such as psilocybin.", href: "/treatments/investigational", noun: "treatments" },
];

export function treatmentKindTone(id: string): WaveTone {
  return toneFor(id);
}

/**
 * Symptom areas have no banner of their own yet; each borrows the tone of
 * the condition area it sits closest to, so colours mean the same thing
 * across symptoms and conditions.
 */
const SYMPTOM_AREA_TONE: Record<string, WaveTone> = {
  "mood-motivation": toneFor("mood-depression"),
  "worry-fear": toneFor("anxiety-fear"),
  sleep: toneFor("sleep-disorders"),
  "attention-memory": "ochre",
  "thoughts-perceptions": toneFor("psychotic-disorders"),
  "trauma-stress": toneFor("trauma-stress"),
  "eating-body-image": toneFor("eating-body-image"),
  "energy-physical": "ochre",
  "behavior-impulses": toneFor("behavioral-disorders"),
  "relationships-social": "terracotta",
};

export function symptomAreaTone(id: string | null | undefined): WaveTone {
  return (id && SYMPTOM_AREA_TONE[id]) || "sage";
}

/**
 * "Sertraline (Zoloft)" → ["Sertraline", "Zoloft"]: the name people look
 * for, then what is in brackets, so lists can set the second part quietly.
 */
export function splitName(title: string): [string, string | null] {
  const m = title.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
  return m ? [m[1], m[2]] : [title, null];
}

/** "therapies" → "therapy", "approaches" → "approach", "conditions" → "condition". */
export function singular(noun: string): string {
  if (/ies$/.test(noun)) return noun.replace(/ies$/, "y");
  if (/(ch|sh|x|ss)es$/.test(noun)) return noun.replace(/es$/, "");
  return noun.replace(/s$/, "");
}

/** "11 conditions", "1 condition". */
export function countOf(n: number, noun: string): string {
  return `${n} ${n === 1 ? singular(noun) : noun}`;
}
