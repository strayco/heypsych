/**
 * Search intents: when a query clearly asks for one destination, offer it
 * directly ("zoloft vs prozac" → the comparison; "simplepractice
 * alternatives" → the alternatives page; "psychiatrist near me" → the
 * directory). Deterministic phrase rules over the catalog; no model and no
 * generated answer. When nothing is clear, there is no intent and the grouped
 * results stand on their own.
 *
 * Privacy: an intent's link never carries the visitor's words or a health
 * interest in its URL beyond the public page it names.
 */

import { bestMatch, exactMatches, isCrisisQuery, normalize, type SearchEntry } from "./match";

export interface SearchIntent {
  kind: "compare" | "alternatives" | "directory" | "affordable" | "plan" | "condition" | "entity" | "practice";
  /** What the destination is, in a few words. */
  title: string;
  /** One line on what the visitor will find there. */
  note: string;
  href: string;
}

const TREATMENT_KINDS = ["medication", "therapy", "treatment"] as const;
const slugOf = (e: SearchEntry) => e.href.split("/").pop() ?? "";

/** "zoloft vs prozac", "lexapro or zoloft", "cbt compared to dbt", "simplepractice versus therapynotes". */
function compareIntent(entries: SearchEntry[], q: string): SearchIntent | null {
  const m = q.match(/^(.+?)\s+(?:vs|versus|v|or|compared to|compared with|against)\s+(.+)$/);
  if (!m) return null;
  const [a, b] = [m[1], m[2]];
  const ta = bestMatch(entries, a, [...TREATMENT_KINDS]);
  const tb = bestMatch(entries, b, [...TREATMENT_KINDS]);
  if (ta && tb && ta.id !== tb.id) {
    const curated = entries.find((e) => e.kind === "comparison" && e.pair && e.pair.includes(ta.id) && e.pair.includes(tb.id));
    return {
      kind: "compare",
      title: `Compare ${ta.title} and ${tb.title}`,
      note: "Side by side: what each is used for, how it is taken, side effects and how quickly it works.",
      href: curated?.href ?? `/treatments/compare?items=${slugOf(ta)},${slugOf(tb)}`,
    };
  }
  const sa = bestMatch(entries, a, ["software"]);
  const sb = bestMatch(entries, b, ["software"]);
  if (sa && sb && sa.id !== sb.id) {
    const curated = entries.find((e) => e.kind === "comparison" && e.pair && e.pair.includes(sa.id) && e.pair.includes(sb.id));
    if (curated) return { kind: "compare", title: `${sa.title} and ${sb.title}, compared`, note: "What each covers, what it costs and where they differ.", href: curated.href };
    return { kind: "alternatives", title: `${sa.title} and its alternatives`, note: `Products that do what ${sa.title} does, including ${sb.title} where it fits.`, href: `/tools/alternatives/${slugOf(sa)}` };
  }
  return null;
}

/** "simplepractice alternatives", "alternatives to therapynotes", "jane app competitors", "switch from x". */
function alternativesIntent(entries: SearchEntry[], q: string): SearchIntent | null {
  const m = q.match(/^(?:alternatives? to|instead of|switch(?:ing)? from|replace|replacing|leave|leaving)\s+(.+)$/) ?? q.match(/^(.+?)\s+(?:alternatives?|competitors?|replacements?)$/);
  if (!m) return null;
  const s = bestMatch(entries, m[1], ["software"]);
  if (!s) return null;
  return { kind: "alternatives", title: `${s.title} alternatives`, note: `Products that do what ${s.title} does, what they cost and what changes if you switch.`, href: `/tools/alternatives/${slugOf(s)}` };
}

const AFFORDABLE = /\b(free|low cost|low-cost|cheap|affordable|sliding scale|without insurance|no insurance|uninsured|cant afford|cannot afford|medicaid)\b/;
const CARE_WORDS = /\b(therap|counsel|psychiatr|psycholog|care|help|treatment|support|doctor|clinic)/;
const NEAR = /\b(near me|nearby|in my area|local|close to me)\b/;

/** "therapist without insurance", "free counseling", "psychiatrist near me", "find a therapist". */
function careIntent(q: string): SearchIntent | null {
  if (AFFORDABLE.test(q) && CARE_WORDS.test(q)) {
    return { kind: "affordable", title: "Free and lower-cost care", note: "Sliding-scale fees, community clinics, training clinics, insurance and free support lines.", href: "/find-support/affordable" };
  }
  if (/\bpsychiatr/.test(q) && (NEAR.test(q) || /^(find|finding|a|my)?\s*(a )?psychiatrists?\b/.test(q))) {
    return { kind: "directory", title: "Find a psychiatrist", note: "Search the directory by location. Availability and insurance are confirmed with the practice.", href: "/psychiatrists" };
  }
  if (/\b(therapist|counsel+or|psychologist|therapy)\b/.test(q) && (NEAR.test(q) || /^(find|finding|looking for)\b/.test(q))) {
    return { kind: "directory", title: "Finding a therapist", note: "The kinds of therapist, how to find one near you or online, and what to ask first.", href: "/find-support" };
  }
  return null;
}

/** "cost of starting a private practice", "leave my job for private practice", "add a clinician". */
function planIntent(q: string): SearchIntent | null {
  if (/\b(leav(e|ing)|quit(ting)?)\b.*\b(job|employment|hospital|agency|group)\b/.test(q) && /\bpractice\b/.test(q)) {
    return { kind: "plan", title: "Leaving a job for private practice", note: "When your own practice would pay what your job does, and what it takes to get there.", href: "/architect?plan=leave-job" };
  }
  if (/\b(add|adding|hire|hiring)\b.*\b(clinician|therapist|provider|associate|psychiatrist)\b/.test(q)) {
    return { kind: "plan", title: "Adding a clinician", note: "What one more clinician changes: break-even, software at the new headcount, what it leaves out.", href: "/architect?plan=add-clinician" };
  }
  if (/\b(start|starting|open|opening|launch|launching|cost of|costs? to|how much)\b/.test(q) && /\b(private practice|practice)\b/.test(q) && !/\bsoftware\b/.test(q)) {
    return { kind: "plan", title: "Starting a private practice", note: "Cash to open, break-even and a full caseload, worked out in Practice Architect from your own figures.", href: "/architect?plan=start" };
  }
  return null;
}

const AGE = /\s+(?:in|for|among)\s+(teens?|teenagers?|adolescents?|kids|children|a child|my child|my son|my daughter|adults?|older adults|women|men|pregnancy|college students?)$/;

/** "adhd in teenagers", "anxiety in children": the condition, which covers how it looks at different ages. */
function conditionIntent(entries: SearchEntry[], q: string): SearchIntent | null {
  const m = q.match(AGE);
  if (!m) return null;
  const c = bestMatch(entries, q.replace(AGE, ""), ["condition"], 82);
  if (!c) return null;
  return { kind: "condition", title: c.title, note: `What it is and how it can look in ${m[1]}, how it is assessed and treated.`, href: c.href };
}

/** "telehealth software", "prescribing software", "ehr for therapists": the need in the technology landscape. */
function practiceIntent(entries: SearchEntry[], q: string): SearchIntent | null {
  if (!/\b(software|platform|platforms|system|tools?|apps?|ehr|emr)\b/.test(q)) return null;
  const need = q.replace(/\b(software|platform|platforms|system|tools?|apps?|for|therapists?|psychiatrists?|practices?|clinicians?|best|a|the)\b/g, " ").replace(/\s+/g, " ").trim();
  if (!need) return null;
  const w = bestMatch(entries, need, ["workflow"], 82);
  if (!w) return null;
  return { kind: "practice", title: `${w.title} in the technology landscape`, note: "What it does, the products that do it, their published prices and what to check first.", href: w.href };
}

/**
 * A query that names exactly one condition, medication, therapy or symptom ("adhd", "zoloft", "cbt")
 * goes straight to it. Two or more exact names ("anxiety" is a symptom and a condition's alias) are
 * left to the grouped results, which offer each.
 */
function entityIntent(entries: SearchEntry[], q: string): SearchIntent | null {
  const exact = exactMatches(entries, q, ["condition", "medication", "therapy", "treatment", "symptom", "assessment"]);
  if (exact.length !== 1) return null;
  const e = exact[0];
  return { kind: "entity", title: e.title, note: e.subtitle ?? "", href: e.href };
}

export function resolveIntent(entries: SearchEntry[], query: string): SearchIntent | null {
  // Someone who may be in danger gets the crisis line first, never a shortcut elsewhere.
  if (isCrisisQuery(query)) return null;
  const q = normalize(query);
  // Three letters is enough for the abbreviations people search by (cbt, ocd, tms).
  if (q.length < 3) return null;
  return compareIntent(entries, q) ?? alternativesIntent(entries, q) ?? planIntent(q) ?? careIntent(q) ?? conditionIntent(entries, q) ?? practiceIntent(entries, q) ?? entityIntent(entries, q);
}
