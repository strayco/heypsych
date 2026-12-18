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
  | "comparison"
  | "condition-treatments"
  | "page";

export interface SearchEntry {
  id: string;
  kind: SearchKind;
  title: string;
  subtitle?: string;
  href: string;
  /** Lowercased words that also find this entry. */
  terms: string[];
  /** Conditions a treatment is used for: first-line uses, then other approved uses. They find it, a step below its own names. */
  uses?: { first?: string[]; other?: string[] };
  /** Base importance, 1–9. */
  weight: number;
  /** For a comparison page: the two things it compares, by their own entry ids. */
  pair?: [string, string];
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
  workflow: "In the practice landscape",
  comparison: "Comparisons",
  "condition-treatments": "Treatment options",
  page: "On HeyPsych",
};

/** Clinical kinds lead a mixed result: what something is, then how it is treated, then where to get it. */
const KIND_BONUS: Partial<Record<SearchKind, number>> = {
  condition: 14,
  symptom: 10,
  medication: 10,
  therapy: 10,
  support: 9,
  care: 8,
  assessment: 8,
  treatment: 6,
  page: 4,
  resource: 2,
  comparison: 7,
  "condition-treatments": 12,
};

/** Words that carry no meaning for matching ("therapy near me" is a search for therapy). */
const FILLER = new Set(["a", "an", "the", "of", "for", "to", "in", "on", "and", "or", "with", "my", "me", "i", "is", "it", "near", "best", "top", "find", "help", "how", "what", "do", "does", "can", "about"]);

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
  // Every query word starts a word in the text ("bipo dis" → "bipolar disorder"). A short query that only
  // starts a later word ("sad" in "sexual sadism") is a weak sign.
  if (qWords.every((w) => tWords.some((t) => t.startsWith(w)))) {
    const atStart = tWords[0].startsWith(qWords[0]);
    return (q.length <= 3 && !atStart ? 30 : 70) - Math.min(10, tWords.length);
  }
  if (text.includes(q)) return 48;
  // One typo in a longer word ("sertaline", "adhd" stays exact).
  if (q.length >= 5 && qWords.every((w) => w.length < 4 || tWords.some((t) => nearlyEqual(t.slice(0, w.length + 1), w) || nearlyEqual(t.slice(0, w.length), w)))) return 36;
  return 0;
}

export function isCrisisQuery(query: string): boolean {
  const q = ` ${normalize(query)} `;
  return CRISIS_TERMS.some((t) => q.includes(` ${normalize(t)} `) || (t.length > 5 && q.includes(normalize(t))));
}

/** How well one query (already normalized) matches an entry: its name, then its other names, then the conditions it is used for. */
/** How well a query matches an entry's own names (title, aliases, brands, synonyms). */
function nameScore(e: SearchEntry, title: string, q: string, qWords: string[]): number {
  let best = scoreText(title, q, qWords);
  for (const t of e.terms) {
    const s = scoreText(t, q, qWords);
    // A synonym or alias is a strong signal, a little below the name itself.
    if (s > 0) best = Math.max(best, s - 4);
  }
  return best;
}

/**
 * How well a query matches the conditions a treatment is used for. Equal for
 * every first-line treatment of a condition: search position never implies
 * that one treatment is clinically better than another (docs/active/PRODUCT.md §6).
 */
function indicationScore(e: SearchEntry, q: string, qWords: string[]): number {
  let best = 0;
  for (const t of e.uses?.first ?? []) {
    const s = scoreText(t, q, qWords);
    if (s >= 70) best = Math.max(best, s - 22);
  }
  for (const t of e.uses?.other ?? []) {
    const s = scoreText(t, q, qWords);
    if (s >= 70) best = Math.max(best, s - 30);
  }
  return best;
}

/** How well one query (already normalized) matches an entry: its name, then its other names, then the conditions it is used for. */
function scoreEntry(e: SearchEntry, title: string, q: string, qWords: string[]): number {
  return Math.max(nameScore(e, title, q, qWords), indicationScore(e, q, qWords));
}

export function searchCatalog(entries: SearchEntry[], query: string, perGroup = 4): SearchGroup[] {
  const raw = normalize(query);
  if (raw.length < 2 && !/^\d$/.test(raw)) return [];
  // "therapy near me" searches for therapy; a query of only filler words is searched as typed.
  const meaningful = raw.split(" ").filter((w) => w && !FILLER.has(w));
  const q = meaningful.length ? meaningful.join(" ") : raw;
  const qWords = q.split(" ").filter(Boolean);
  const scored: (SearchEntry & { score: number })[] = [];
  // When the query names a condition ("adhd", "adhd in teenagers", "anxiety vs adhd"), treatments
  // step aside unless the query also names them: a list of drugs picked by how they match the word
  // would read as a ranking. The condition's own "Treatments for…" entry leads to its options, in context.
  const conditionWords = new Set(
    [q, ...qWords].filter((w) => entries.some((e) => e.kind === "condition" && nameScore(e, normalize(e.title), w, w.split(" ")) >= 96))
  );
  const otherWords = qWords.filter((w) => !conditionWords.has(w));
  for (const e of entries) {
    const title = normalize(e.title);
    if (conditionWords.size && (e.kind === "medication" || e.kind === "therapy" || e.kind === "treatment")) {
      const named = otherWords.some((w) => nameScore(e, title, w, [w]) >= 70);
      if (!named) continue;
    }
    let best = scoreEntry(e, title, q, qWords);
    // Several words that no one entry holds together ("anxiety therapist"): each word on its own finds
    // its entries, ranked below anything that matches the whole query.
    if (best === 0 && qWords.length > 1) {
      const parts = qWords.map((w) => scoreEntry(e, title, w, [w]));
      const hit = parts.filter((p) => p > 0);
      if (hit.length) best = Math.round((hit.reduce((a, b) => a + b, 0) / qWords.length) * 0.6);
    }
    if (best > 0) scored.push({ ...e, score: best + e.weight * 2 + (KIND_BONUS[e.kind] ?? 0) });
  }
  if (isCrisisQuery(query)) {
    const crisis = entries.find((e) => e.id === "page:crisis");
    if (crisis && !scored.some((s) => s.id === crisis.id)) scored.push({ ...crisis, score: 1000 });
    for (const s of scored) if (s.id === "page:crisis") s.score = 1000;
  }
  scored.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  // When the query clearly names something, faint matches beside it are noise ("sad" is not "sadism").
  const cutoff = scored.length && scored[0].score >= 100 ? scored[0].score * 0.5 : 0;
  const groups = new Map<SearchKind, SearchGroup>();
  for (const s of scored) {
    if (s.score < cutoff) continue;
    const g = groups.get(s.kind) ?? { kind: s.kind, label: KIND_LABEL[s.kind], entries: [] };
    if (g.entries.length < perGroup) g.entries.push(s);
    groups.set(s.kind, g);
  }
  return [...groups.values()].sort((a, b) => b.entries[0].score - a.entries[0].score);
}

/**
 * The entry a phrase most plausibly names, among the given kinds, if it names
 * one by its name, an alias, a brand or a synonym (raw match strength ≥ min).
 * Used by search intents ("zoloft vs prozac") to resolve each side.
 */
export function bestMatch(entries: SearchEntry[], text: string, kinds: SearchKind[], min = 70): SearchEntry | null {
  const raw = normalize(text);
  const meaningful = raw.split(" ").filter((w) => w && !FILLER.has(w));
  const q = meaningful.length ? meaningful.join(" ") : raw;
  if (q.length < 2) return null;
  const qWords = q.split(" ").filter(Boolean);
  let best: { e: SearchEntry; s: number } | null = null;
  for (const e of entries) {
    if (!kinds.includes(e.kind)) continue;
    const s = nameScore(e, normalize(e.title), q, qWords);
    if (s >= min && (!best || s > best.s || (s === best.s && e.weight > best.e.weight))) best = { e, s };
  }
  return best?.e ?? null;
}

/** Entries among `kinds` that a phrase names outright (its title or an alias, not a partial or a "used for"). */
export function exactMatches(entries: SearchEntry[], text: string, kinds: SearchKind[]): SearchEntry[] {
  const q = normalize(text);
  if (q.length < 2) return [];
  const qWords = q.split(" ").filter(Boolean);
  return entries.filter((e) => kinds.includes(e.kind) && nameScore(e, normalize(e.title), q, qWords) >= 96);
}
