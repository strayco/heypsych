/**
 * Subject identity: each condition family has its own picture and palette so
 * ADHD, depression, anxiety, OCD, bipolar disorder and autism do not all look
 * like the same page in six tints (docs/active/PRODUCT.md §4).
 *
 * The palette is for grounds and small marks: `ground` behind a title block,
 * `tint` for a quiet panel, `accent` for a rule or a dot, `ink` for text set
 * on the ground (each `ink` passes 4.5:1 on its `ground` and on paper).
 * Pictures never state a clinical fact; they set mood and recognition.
 */

import type { IllustrationId } from "./registry";

export interface SubjectPalette {
  ground: string;
  tint: string;
  accent: string;
  ink: string;
}

export interface Subject {
  /** The condition family (data/conditions/<family>/) this identity belongs to. */
  family: string;
  illustration: IllustrationId;
  palette: SubjectPalette;
}

const P = (ground: string, tint: string, accent: string, ink: string): SubjectPalette => ({ ground, tint, accent, ink });

/** One identity per condition family. */
export const FAMILY_SUBJECTS: Record<string, Subject> = {
  "attention-learning": { family: "attention-learning", illustration: "condition-adhd", palette: P("#E8EEF2", "#F2F6F8", "#4F7B95", "#23394A") },
  "mood-depression": { family: "mood-depression", illustration: "condition-depression", palette: P("#E6E9EF", "#F1F3F7", "#5D6B8A", "#262E40") },
  "anxiety-fear": { family: "anxiety-fear", illustration: "condition-anxiety", palette: P("#EAF0EA", "#F3F7F2", "#5E8A63", "#22392A") },
  "obsessive-compulsive": { family: "obsessive-compulsive", illustration: "condition-ocd", palette: P("#EEEAF3", "#F6F4F9", "#6D6390", "#2E2742") },
  "trauma-stress": { family: "trauma-stress", illustration: "condition-ptsd", palette: P("#E7EEEC", "#F2F6F5", "#3F7A6E", "#1F3934") },
  "autism-development": { family: "autism-development", illustration: "condition-autism", palette: P("#F1EEE4", "#F8F6F0", "#9A7B3F", "#3F3219") },
  "psychotic-disorders": { family: "psychotic-disorders", illustration: "family-psychotic", palette: P("#E9ECF2", "#F3F5F8", "#4E6A93", "#212F43") },
  "eating-body-image": { family: "eating-body-image", illustration: "family-eating", palette: P("#F6ECE2", "#FAF4EE", "#B26B4C", "#4A2A1D") },
  "sleep-disorders": { family: "sleep-disorders", illustration: "family-sleep", palette: P("#E4E6F0", "#F0F1F7", "#4C5480", "#22263D") },
  "substance-use-disorders": { family: "substance-use-disorders", illustration: "family-substance", palette: P("#E7EEE6", "#F2F6F1", "#5B7F4D", "#243520") },
  "personality-disorders": { family: "personality-disorders", illustration: "family-personality", palette: P("#F0ECE3", "#F7F5EF", "#8C6A4A", "#3B2B1C") },
  "dementia-memory": { family: "dementia-memory", illustration: "family-dementia", palette: P("#F2EDE4", "#F8F5F0", "#8A6A3F", "#3A2C18") },
  "somatic-health-anxiety": { family: "somatic-health-anxiety", illustration: "family-somatic", palette: P("#F3EAE5", "#F9F4F1", "#A0635A", "#452723") },
  "dissociative-disorders": { family: "dissociative-disorders", illustration: "family-dissociative", palette: P("#ECEEF0", "#F5F6F7", "#617080", "#29313A") },
  "sexual-health": { family: "sexual-health", illustration: "family-sexual-health", palette: P("#F5E9E6", "#FAF3F1", "#A65E64", "#47262A") },
  "behavioral-disorders": { family: "behavioral-disorders", illustration: "family-behavioral", palette: P("#EEF1E6", "#F6F8F1", "#6C8A3E", "#2C3A18") },
  "other-conditions": { family: "other-conditions", illustration: "understand", palette: P("#F4EFE5", "#F9F6F0", "#1E5640", "#17432F") },
};

/** Flagship conditions with a picture of their own, by slug. */
const FLAGSHIPS: Record<string, IllustrationId> = {
  "attention-deficit-hyperactivity-disorder": "condition-adhd",
  "major-depressive-disorder": "condition-depression",
  "bipolar-i-disorder": "condition-bipolar",
  "bipolar-ii-disorder": "condition-bipolar",
  "generalized-anxiety-disorder": "condition-anxiety",
  "obsessive-compulsive-disorder": "condition-ocd",
  "posttraumatic-stress-disorder": "condition-ptsd",
  "autism-spectrum-disorder": "condition-autism",
};

/** Route-level topic slugs (/conditions/<topic>) that differ from the data folder name. */
const TOPIC_ALIASES: Record<string, string> = {
  other: "other-conditions",
};

/** The identity for a condition family, by its data folder or topic slug. */
export function familySubject(family: string | undefined | null): Subject {
  const key = family ? TOPIC_ALIASES[family] ?? family : "other-conditions";
  return FAMILY_SUBJECTS[key] ?? FAMILY_SUBJECTS["other-conditions"];
}

/** The identity for one condition: its own picture when it has one, otherwise its family's. */
export function conditionSubject(slug: string, family: string | undefined | null): Subject {
  const base = familySubject(family);
  const own = FLAGSHIPS[slug];
  return own ? { ...base, illustration: own } : base;
}

/** A condition's own picture, if it is a flagship with one (for guides and other pages that mention it). */
export function flagshipIllustration(slug: string | undefined | null): IllustrationId | null {
  return slug ? FLAGSHIPS[slug] ?? null : null;
}
