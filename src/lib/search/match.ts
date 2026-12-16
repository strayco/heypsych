/**
 * Matching a query against the search catalog, in the browser.
 *
 * Deterministic and explainable: names first, then the words people use
 * for them (aliases, brand names, drug classes, synonyms), then words
 * anywhere in the name, with a one-letter typo forgiven in longer words.
 * Results come back grouped by kind, best group first. A query that may
 * mean someone is in danger puts the crisis line first, always.
 */

import { CRISIS_TERMS } from "./synonyms";

export type SearchKind =
  | "condition"
  | "symptom"
  | "medication"
  | "therapy"
  | "treatment"
  | "assessment"
  | "support"
  | "care"
  | "resource"
  | "app"
  | "software"
  | "workflow"
  | "page";

export interface SearchEntry {
  id: string;
  kind: SearchKind;
  title: string;
  subtitle?: string;
  href: string;
  /** Lowercased words that also find this entry. */
  terms: string[];
  /** Base importance, 1–9. */
  weight: number;
}

export interface SearchGroup {
  kind: SearchKind;
  label: string;
  entries: (SearchEntry & { score: number })[];
}

export const KIND_LABEL: Record<SearchKind, string> = {
  condition: "Conditions",
  symptom: "Symptoms",
  medication: "Medications",
  therapy: "Therapies",
  treatment: "Other treatments",
  assessment: "Assessments",
  support: "Support",
  care: "Find care",
  resource: "Guides and resources",
  app: "Apps and online care",
  software: "Practice software",
  workflow: "The work of a practice",
  page: "On HeyPsych",
};

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9+]+/g, " ")
    .trim();
}

/** True when a and b differ by at most one edit (insert, delete, substitute, swap). */
function nearlyEqual(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

function scoreText(text: string, q: string, qWords: string[]): number {
  if (!text) return 0;
  if (text === q) return 100;
  if (text.startsWith(q)) return 82;
  const tWords = text.split(" ");
  // Every query word starts a word in the text ("bipo dis" → "bipolar disorder").
  if (qWords.every((w) => tWords.some((t) => t.startsWith(w)))) return 70 - Math.min(10, tWords.length);
  if (text.includes(q)) return 48;
  // One typo in a longer word ("sertaline", "adhd" stays exact).
  if (q.length >= 5 && qWords.every((w) => w.length < 4 || tWords.some((t) => nearlyEqual(t.slice(0, w.length + 1), w) || nearlyEqual(t.slice(0, w.length), w)))) return 36;
  return 0;
}

export function isCrisisQuery(query: string): boolean {
  const q = ` ${normalize(query)} `;
  return CRISIS_TERMS.some((t) => q.includes(` ${normalize(t)} `) || (t.length > 5 && q.includes(normalize(t))));
}

export function searchCatalog(entries: SearchEntry[], query: string, perGroup = 4): SearchGroup[] {
  const q = normalize(query);
  if (q.length < 2 && !/^\d$/.test(q)) return [];
  const qWords = q.split(" ").filter(Boolean);
  const scored: (SearchEntry & { score: number })[] = [];
  for (const e of entries) {
    const title = normalize(e.title);
    let best = scoreText(title, q, qWords);
    for (const t of e.terms) {
      const s = scoreText(t, q, qWords);
      // A synonym or alias is a strong signal, a little below the name itself.
      if (s > 0) best = Math.max(best, s - 4);
    }
    if (best > 0) scored.push({ ...e, score: best + e.weight * 2 });
  }
  if (isCrisisQuery(query)) {
    const crisis = entries.find((e) => e.id === "page:crisis");
    if (crisis && !scored.some((s) => s.id === crisis.id)) scored.push({ ...crisis, score: 1000 });
    for (const s of scored) if (s.id === "page:crisis") s.score = 1000;
  }
  scored.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  const groups = new Map<SearchKind, SearchGroup>();
  for (const s of scored) {
    const g = groups.get(s.kind) ?? { kind: s.kind, label: KIND_LABEL[s.kind], entries: [] };
    if (g.entries.length < perGroup) g.entries.push(s);
    groups.set(s.kind, g);
  }
  return [...groups.values()].sort((a, b) => b.entries[0].score - a.entries[0].score);
}
