/**
 * Condition records → the parts of a condition reference page.
 *
 * The review line, who assesses it, the screener people can take, a few
 * everyday tools, the questions people ask, and the clinical detail, each
 * from the records alone. A part the record cannot fill comes back empty and
 * the page leaves it out (no empty cards). Nothing is scored or invented;
 * labels are words, never data keys. Pure: callers pass in what they read.
 *
 * Checked on every condition record in `__tests__/condition-reference.test.ts`.
 */

import { reviewAttribution, reviewedByLine } from "@/domains/review/attribution";
import { classificationOf, icdCodes } from "@/domains/conditions/classification";
import { labelFor } from "@/domains/conditions/experience/model";
import { isClinicianFacing, isCrisisTool, isListable, toFinderApp } from "@/domains/patient-tools/finder/model";
import type { DigitalToolV3 } from "@/lib/schemas/digital-tool-v3";
import { parseLinks } from "@/lib/utils/link-parser";

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** A record's text with its link tokens read as words. */
export function plain(text: string): string {
  return parseLinks(text)
    .map((p) => p.content)
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------------
// Names

/**
 * What to call the condition in a sentence or a tab: its short name when the
 * record has one ("ADHD"); otherwise null, and the page says "it".
 */
export function shortNameOf(name: string, shortName: string | null): string | null {
  return shortName && shortName.length < name.length ? shortName : null;
}

// ---------------------------------------------------------------------------
// How common: natural-frequency figures that keep the record's own terms

export interface FrequencyFigure {
  filled: number;
  total: number;
  /** The record's own rate, per 100 ("5"), as stated. */
  percent: number;
  /** "1 in 20": the natural frequency, as drawn. */
  rate: string;
  /** "children": who the rate is about, in the record's words. */
  group: string;
  /** "worldwide": the place, only when the record names one for this rate. */
  place: string | null;
  /** "in a given year": the timeframe, only when the record gives one. */
  timeframe: string | null;
  /** "About 1 in 14 adults, in a given year": the rate, its population, place and timeframe. */
  caption: string;
}

const TIMEFRAME = /\b(in a given year|each year|every year|in their lifetime|at some point in (?:their|life|their lives)|at some point)\b/i;
const PLACE = /\b(worldwide|globally|around the world|in the (?:US|U\.S\.|United States)|in (?:the )?(?:UK|United Kingdom|England|Europe|Canada|Australia))\b/i;

/**
 * The figures to draw for a record's stated rates. A rate given as a range
 * ("6 to 10 in 100") is not drawn: a figure of either end would state a
 * precision the record does not have, so the sentence carries it alone.
 * A place is kept only from the clause that states the rate ("worldwide" in
 * "5 in 100 children and 2.5 in 100 adults worldwide"), never borrowed from a
 * neighbouring sentence about something else.
 */
export function frequencyFigures(prevalence: string | null, frequencies: { group: string; percent: number; display: string; dots: { total: number; filled: number } | null }[]): FrequencyFigure[] {
  if (!prevalence) return [];
  const clauses = prevalence.split(/(?<=[.;])\s+/);
  return frequencies
    .filter((f) => f.dots)
    .filter((f) => !new RegExp(`\\d+(?:\\.\\d+)?\\s*(?:to|–|-|and)\\s*${String(f.percent).replace(".", "\\.")}\\s*(?:%|in\\s+100)`, "i").test(prevalence))
    .slice(0, 2)
    .map((f) => {
      const number = new RegExp(`(^|[^\\d.])${String(f.percent).replace(".", "\\.")}\\s*(?:%|in\\s+100)`, "i");
      const clause = clauses.find((c) => number.test(c)) ?? prevalence;
      const place = clause.match(PLACE)?.[1] ?? null;
      const timeframe = (clause.match(TIMEFRAME)?.[1] ?? prevalence.match(TIMEFRAME)?.[1] ?? null)?.toLowerCase() ?? null;
      return {
        filled: f.dots!.filled,
        total: f.dots!.total,
        percent: f.percent,
        rate: f.display,
        group: f.group,
        place,
        timeframe,
        caption: `About ${f.display} ${f.group}${place ? ` ${place}` : ""}${timeframe ? `, ${timeframe}` : ""}`,
      };
    });
}

/**
 * What a record's prevalence sentence says beyond the rates its figures draw
 * ("It is more common in women."), so the page does not state a figure twice;
 * the whole sentence when nothing is drawn; null when the figures say it all.
 * A clause is left out only when it states a rate a figure draws.
 */
export function beyondTheFigures(prevalence: string | null, figures: FrequencyFigure[]): string | null {
  if (!prevalence) return null;
  if (figures.length === 0) return prevalence;
  const drawn = figures.map((f) => new RegExp(`(^|[^\\d.])${String(f.percent).replace(".", "\\.")}\\s*(?:%|in\\s+100)`, "i"));
  const rest = prevalence
    .split(/(?<=[.;])\s+/)
    .filter((clause) => !drawn.some((re) => re.test(clause)))
    .map((clause) => clause.trim().replace(/;$/, "."));
  if (rest.length === 0) return null;
  return rest.map((clause) => clause.charAt(0).toUpperCase() + clause.slice(1)).join(" ");
}

// ---------------------------------------------------------------------------
// Review state

export interface ReviewLine {
  /** "Reviewed by the HeyPsych Medical Review Board, November 2025" (src/domains/review/attribution.ts); null without a dated board review. */
  by: string | null;
  /** "November 2025", only when the record shows a review by the board or a named reviewer. */
  reviewed: string | null;
  /** "December 2026", only when the record was updated in a later month than its review. */
  updated: string | null;
  /** How many sources the record cites. */
  sources: number;
}


export function citationsOf(content: Record<string, unknown>): { text: string; url: string | null }[] {
  const raw = Array.isArray(content.citations) ? content.citations : Array.isArray(content.references) ? content.references : [];
  return raw
    .map((c) => (typeof c === "string" ? { text: c.trim(), url: null } : isObj(c) ? { text: str(c.text) ?? str(c.title) ?? str(c.citation) ?? "", url: str(c.url) ?? str(c.link) } : null))
    .filter((c): c is { text: string; url: string | null } => !!c && c.text.length > 0);
}

export function reviewLine(editorial: unknown, content: Record<string, unknown>): ReviewLine {
  // One attribution model for every clinical page: board review and named members are separate facts.
  const a = reviewAttribution(editorial);
  const label = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) : null);
  return {
    by: reviewedByLine(a),
    reviewed: label(a.reviewed),
    updated: label(a.updated),
    sources: citationsOf(content).length,
  };
}

// ---------------------------------------------------------------------------
// Questions people ask

export interface Question {
  q: string;
  /** May hold link tokens; render with ParsedContent. */
  a: string;
}

export function questionsOf(content: Record<string, unknown>): Question[] {
  const raw = Array.isArray(content.faqs) ? content.faqs : Array.isArray(content.faq) ? content.faq : [];
  return raw
    .map((f) => (isObj(f) ? { q: str(f.question) ?? str(f.q) ?? "", a: str(f.answer) ?? str(f.a) ?? "" } : null))
    .filter((f): f is Question => !!f && f.q.length > 0 && f.a.length > 0);
}

/** The five pathways of a condition reference, by their tab ids (#look … #care). */
export type PathwayId = "look" | "assessment" | "treatment" | "living" | "care";

/**
 * Which pathway a question belongs to, read from its words: where to start
 * (finding care), medicines and therapies (treatment), telling it apart and
 * diagnosis (getting assessed), daily life, school, work and the course over
 * time (living with it), and everything about what it is, its signs and
 * causes (what it can look like). The first rule that matches wins; a
 * question nothing matches stays with what it can look like.
 */
const QUESTION_RULES: { id: PathwayId; test: RegExp }[] = [
  { id: "care", test: /\b(what should I do if I (?:think|suspect|might)|where (?:can|do|should) I (?:get|find|go|start)|who (?:can|should) (?:I see|diagnose|treat|help)|how (?:do|can) I find|how much does .* cost|insurance cover)/i },
  { id: "living", test: /\b(talk to (?:my|our|a|your) |tell (?:my|our|someone|people|others)|explain .* to (?:my|our))/i },
  {
    id: "treatment",
    test: /\b(medications?|medicines?|meds|pills?|drugs?|prescri\w*|antidepressants?|stimulants?|SSRIs?|treat(?:ed|s|ing|ment|ments)?|therap(?:y|ies|ist|ists)|CBT|DBT|EMDR|ERP|coaching|cured?|cures|counsel+ing|supplements?|side effects?|manage[ds]?|managing)\b/i,
  },
  { id: "assessment", test: /\b(vs\.?|versus|difference between|different from|differ from|tell (?:them|it|the two) apart|diagnos\w*|test(?:ed|s|ing)?|assess\w*|screen\w*|how (?:do|can) (?:I|you) (?:know|tell)|the same as|same thing|or (?:just|simply)|could it be)\b/i },
  { id: "look", test: /\b(can (?:children|kids|teens|teenagers|adults|men|women|boys|girls|babies|toddlers|older adults) (?:have|get|develop)|more common in|genetic|inherit\w*|runs? in (?:my|the) family|caus\w*|trigger\w*|brain|chemical|symptoms?|signs?|what is|what does .* (?:feel|look) like)/i },
  { id: "living", test: /\b(work|job|career|school|college|universit\w*|stud(?:y|ying|ents?)|relationships?|partner|marri\w*|famil(?:y|ies)|parent\w*|child(?:ren)?|kids?|teen\w*|outgrow|go(?:es)? away|recover\w*|come(?:s)? back|relapse|lifelong|permanent|forever|disabilit\w*|accommodations?|daily life|everyday|live|living|cope|coping|support|worse with age|ever .* again|driv(?:e|ing))\b/i },
];

export function pathwayOfQuestion(q: string): PathwayId {
  return QUESTION_RULES.find((r) => r.test.test(q))?.id ?? "look";
}

/**
 * The record's questions placed in the pathways the page has, each once, in
 * the record's order. A question whose pathway the page does not show joins
 * what it can look like (or the first pathway there is), so none is lost.
 */
export function questionsByPathway(questions: Question[], shown: PathwayId[]): Record<PathwayId, Question[]> {
  const out: Record<PathwayId, Question[]> = { look: [], assessment: [], treatment: [], living: [], care: [] };
  const fallback: PathwayId = shown.includes("look") ? "look" : shown[0] ?? "look";
  for (const question of questions) {
    const id = pathwayOfQuestion(question.q);
    out[shown.includes(id) ? id : fallback].push(question);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Guides that continue a condition

/** A guide (data/learn) as the condition page needs it. */
export interface GuideRecord {
  slug: string;
  title: string;
  description: string | null;
  minutes: number | null;
  /** Condition slugs the guide's own crosslinks name. */
  conditions: string[];
}

export interface GuideLink {
  href: string;
  title: string;
  description: string | null;
  minutes: number | null;
}

/** A guide file as read from data/learn, reduced to what the page needs. */
export function guideRecord(raw: unknown): GuideRecord | null {
  if (!isObj(raw)) return null;
  const slug = str(raw.slug);
  const title = str(raw.title);
  if (!slug || !title) return null;
  const cross = isObj(raw.crosslinks) ? raw.crosslinks : {};
  const minutes = typeof raw.readingTime === "number" && raw.readingTime > 0 ? Math.round(raw.readingTime) : null;
  return {
    slug,
    title,
    description: str(raw.description),
    minutes,
    conditions: Array.isArray(cross.conditions) ? cross.conditions.filter((c): c is string => typeof c === "string") : [],
  };
}

/**
 * Guides to keep reading about a condition: those whose own crosslinks name
 * it, the ones naming fewest other conditions first (the most specific),
 * then A–Z. Two at most.
 */
export function guidesFor(slug: string, guides: GuideRecord[], limit = 2): GuideLink[] {
  return guides
    .filter((g) => g.conditions.includes(slug))
    .sort((a, b) => a.conditions.length - b.conditions.length || a.title.localeCompare(b.title))
    .slice(0, limit)
    .map((g) => ({ href: `/learn/${g.slug}`, title: g.title, description: g.description, minutes: g.minutes }));
}

// ---------------------------------------------------------------------------
// Who assesses and treats it

export interface WhoAssesses {
  /** The record's own words. */
  text: string;
  /** When the words are the answer to one of the record's questions, that question. */
  question: string | null;
}

const WHO_QUESTION = /\b(what should I do if I (think|suspect|might)|who (can|should|is able to) (diagnose|assess|evaluate|treat)|where (can|do|should) I (get|start|go)|how (do|can) I get (a |an )?(diagnos|assess|evaluat))/i;
const NAMES_A_CLINICIAN = /\b(psychiatrist|psychologist|doctor|physician|pediatrician|neurologist|clinician|therapist|nurse practitioner|specialist|primary care)/i;

export function whoAssesses(content: Record<string, unknown>): WhoAssesses | null {
  const ev = isObj(content.evaluation) ? content.evaluation : {};
  const team = str(ev.team_and_process) ?? str(ev.team_and_context);
  if (team) return { text: team, question: null };
  const faq = questionsOf(content).find((f) => WHO_QUESTION.test(f.q) && NAMES_A_CLINICIAN.test(f.a));
  return faq ? { text: plain(faq.a), question: faq.q } : null;
}

// ---------------------------------------------------------------------------
// A screener people can take

export interface ScreenerRecord {
  slug: string;
  name: string;
  fullName: string | null;
  /** The condition or topic slugs the record says it screens for. */
  conditions: string[];
  duration: string | null;
  items: number | null;
  ages: string | null;
}

export interface Screener {
  name: string;
  fullName: string | null;
  href: string;
  /** "18 questions · about 5 minutes · adults (18+)" from the record. */
  facts: string;
}

/** An assessment record (resources/assessments-screeners) as the screener line needs it. */
export function screenerRecord(entity: { slug: string; name: string; data?: unknown }): ScreenerRecord {
  const d = isObj(entity.data) ? entity.data : {};
  return {
    slug: entity.slug,
    name: entity.name,
    fullName: str(d.full_name),
    conditions: Array.isArray(d.conditions) ? d.conditions.filter((c): c is string => typeof c === "string") : [],
    duration: str(d.duration),
    items: Array.isArray(d.items) ? d.items.length : null,
    ages: str(d.age_range),
  };
}

/**
 * Conditions filed under a topic whose screener does not ask about them: the
 * ASSIST covers substance use, and asks nothing about gambling or caffeine.
 */
const NOT_BY_TOPIC = new Set(["gambling-disorder", "caffeine"]);

/** The screener whose record names this condition, or its whole topic. */
export function screenerFor(slug: string, family: string | null, screeners: ScreenerRecord[]): Screener | null {
  const s = screeners.find((x) => x.conditions.includes(slug)) ?? (family && !NOT_BY_TOPIC.has(slug) ? screeners.find((x) => x.conditions.includes(family)) : undefined);
  if (!s) return null;
  const minutes = s.duration ? s.duration.replace(/\bminutes?\b/i, "minutes").replace(/^(\d)/, "about $1") : null;
  const facts = [s.items ? `${s.items} questions` : null, minutes, s.ages ? s.ages.replace(/^Adults/, "adults").replace(/^Children/, "children") : null].filter(Boolean).join(" · ");
  return { name: s.name, fullName: s.fullName, href: `/resources/${s.slug}`, facts };
}

// ---------------------------------------------------------------------------
// Everyday tools from the one patient-tools catalog

/** What the selection needs from a catalog app (see patient-tools/finder). */
export interface ToolCandidate {
  slug: string;
  name: string;
  href: string;
  summary: string | null;
  cost: string;
  evidence: string | null;
  /** Kinds of help: "therapist" | "prescriber" | "self-guided" | "peer". */
  help: string[];
  needs: string[];
  /** Condition slugs the app's record names. */
  conditions: string[];
  open: boolean;
  notFirstStop: boolean;
  /** Needs a prescription (a digital therapeutic): a treatment, not a tool for daily life. */
  prescribed: boolean;
  /** The finder's order: open first, then research on the record, then privacy, never commercial fields. */
  rank: number;
}

export interface EverydayTools {
  apps: Pick<ToolCandidate, "slug" | "name" | "href" | "summary" | "cost" | "evidence">[];
  /** The stated criterion, shown with the list. */
  criterion: string;
  /** The catalog page with the whole list for this need, when there is one. */
  more: { href: string; label: string } | null;
}

/** A whole first sentence: lists of things people choose never cut a description short. */
function wholeSentence(text: unknown): string | null {
  const t = str(text);
  if (!t) return null;
  const m = t.match(/^.+?[.!?](?=\s|$)/);
  return (m ? m[0] : t).trim();
}

/** A catalog app as the selection needs it, through the finder's own reading of the record. */
export function toolCandidate(tool: DigitalToolV3): ToolCandidate {
  const f = toFinderApp(tool);
  const record = tool as DigitalToolV3 & { conditions?: unknown; related_conditions?: unknown };
  const named = [record.conditions, record.related_conditions].flatMap((v) => (Array.isArray(v) ? v.filter((c): c is string => typeof c === "string") : []));
  return {
    slug: f.slug,
    name: f.name,
    href: f.href,
    summary: wholeSentence(tool.patient_summary) ?? wholeSentence(tool.one_liner),
    cost: f.cost,
    evidence: f.evidence,
    help: f.help,
    needs: f.needs,
    conditions: named,
    open: f.open,
    notFirstStop: f.notFirstStop,
    prescribed: /\b(prescription|prescribes?|prescribed)\b/i.test(`${tool.one_liner ?? ""} ${tool.patient_summary ?? ""}`) && !f.help.includes("prescriber"),
    rank: f.rank,
  };
}

/**
 * The catalog need that is a direct match for a condition. Family-level
 * matches are too loose (speech-sound disorder is not "focus", narcolepsy is
 * not insomnia), so only these conditions borrow a need's list.
 */
const NEED_FOR: { need: string; label: string; href: string; slugs: RegExp }[] = [
  { need: "focus-adhd", label: "focus and ADHD", href: "/tools/focus-adhd", slugs: /^attention-deficit-hyperactivity-disorder$/ },
  { need: "mood-depression", label: "low mood", href: "/tools/mood-depression", slugs: /^(major-depressive-disorder|persistent-depressive-disorder)$/ },
  { need: "anxiety-stress", label: "anxiety and stress", href: "/tools/anxiety-stress", slugs: /^(generalized-anxiety-disorder|panic-disorder|social-anxiety-disorder|agoraphobia|specific-phobia)$/ },
  { need: "sleep", label: "sleep", href: "/tools/sleep", slugs: /^insomnia-disorder$/ },
  { need: "trauma-ptsd", label: "trauma", href: "/tools/trauma-ptsd", slugs: /^(posttraumatic-stress-disorder|acute-stress-disorder)$/ },
  { need: "substance-use", label: "alcohol and drug use", href: "/tools/substance-use", slugs: /^(alcohol|cannabis|opioid|stimulant|sedative-hypnotic-anxiolytic|tobacco)$/ },
];

/**
 * Up to three apps or coaching services for daily life: ones whose records
 * name this condition first, then ones listed for its need, each in the
 * finder's order. Care platforms (therapists, prescribers) belong to finding
 * care, and programs that need a prescription or a referral are not where
 * daily life starts, so neither is listed here. Null when nothing fits.
 */
export function everydayTools(slug: string, displayName: string, tools: ToolCandidate[], limit = 3): EverydayTools | null {
  const need = NEED_FOR.find((n) => n.slugs.test(slug)) ?? null;
  const daily = tools.filter((t) => t.open && !t.notFirstStop && !t.prescribed && t.help.some((h) => h === "self-guided" || h === "peer"));
  const byRank = (a: ToolCandidate, b: ToolCandidate) => a.rank - b.rank || a.name.localeCompare(b.name);
  const named = daily.filter((t) => t.conditions.includes(slug)).sort(byRank);
  const listed = need ? daily.filter((t) => !named.includes(t) && t.needs.includes(need.need)).sort(byRank) : [];
  const picks = [...named, ...listed].slice(0, limit);
  if (picks.length === 0) return null;
  const why = named.length >= picks.length ? `their records name ${displayName}` : named.length > 0 ? `their records name ${displayName} or list them for ${need!.label}` : `they are listed for ${need!.label}`;
  return {
    apps: picks.map(({ slug: s, name, href, summary, cost, evidence }) => ({ slug: s, name, href, summary, cost, evidence })),
    criterion: `From HeyPsych’s apps catalog: apps and coaching for daily life, chosen because ${why}, best-researched first. Nobody pays to appear here.`,
    more: need ? { href: need.href, label: `Apps and online care for ${need.label}` } : { href: "/tools", label: "Apps and online care" },
  };
}

/** The selection over the whole catalog: apps people can still get, not crisis lines, not tools for clinicians. */
export function everydayToolsFromCatalog(slug: string, displayName: string, catalog: DigitalToolV3[]): EverydayTools | null {
  return everydayTools(
    slug,
    displayName,
    catalog.filter((t) => isListable(t) && !isCrisisTool(t) && !isClinicianFacing(t)).map(toolCandidate),
  );
}

// ---------------------------------------------------------------------------
// Links in clinical text

/**
 * Inline links injected into record text are kept only when they can be
 * trusted: a treatment whose own record lists this condition as a use. The
 * injector also links names to near-misses ("Bipolar Disorder" to bipolar
 * disorder due to another medical condition, "CBT" to CBT-E) and links the
 * condition to itself; those read as plain words. A wrong link is worse than
 * none.
 */
export function trustedLinks(text: string, keepTreatments: Set<string>): string {
  return text.replace(/{link:([^:}]+):([^:}]+)(?::([^}]+))?}/g, (token, type: string, slug: string, shown?: string) => {
    const isTreatment = /^(treatment|medication|therapy|supplement|interventional|alternative|investigational)$/.test(type);
    if (isTreatment && keepTreatments.has(slug)) return token;
    return shown ?? plain(token);
  });
}

// ---------------------------------------------------------------------------
// Clinical detail

export type ClinicalBlock =
  /** A paragraph; may hold trusted link tokens. */
  | { kind: "text"; text: string }
  | { kind: "list"; items: string[] }
  /** Lettered criteria (A., B., …), with numbered parts where the record numbers them. */
  | { kind: "criteria"; items: { mark: string; text: string; parts: string[] }[] }
  /** Named parts of a field, each a paragraph or a list. */
  | { kind: "fields"; items: { label: string; text: string | null; items: string[] }[] }
  /** Comparisons and illustrative cases: a title and labelled paragraphs. */
  | { kind: "entries"; items: { title: string; body: { label: string | null; text: string }[] }[] }
  | { kind: "codes"; items: { label: string; code: string }[] }
  | { kind: "links"; items: { name: string; href?: string }[] }
  | { kind: "references"; items: { text: string; url: string | null }[] };

export interface ClinicalSection {
  /** Anchor id, unique on the page. */
  id: string;
  title: string;
  /** Shown beside a closed section's title: what is inside. */
  hint: string | null;
  /** Long sections start closed; the short, central ones are open. */
  open: boolean;
  /** A note set apart above the blocks (composite examples, the code system). */
  note: string | null;
  blocks: { label: string | null; block: ClinicalBlock }[];
}

const SKIP_KEYS = new Set(["id", "nav", "deep_link", "content_refs", "linkedMedications", "linked_medications", "slug", "context"]);

function sentenceList(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => (typeof x === "string" ? x.trim() : isObj(x) ? str(x.text) ?? str(x.name) ?? str(x.description) ?? fieldsLine(x) : null))
    .filter((x): x is string => !!x && x.length > 0);
}

/** An object's string parts on one line ("Name: … · Why: …"), for list items that are small objects. */
function fieldsLine(o: Record<string, unknown>): string | null {
  const parts = Object.entries(o)
    .filter(([k, v]) => !SKIP_KEYS.has(k) && typeof v === "string" && v.trim())
    .map(([k, v]) => `${labelFor(k)}: ${String(v).trim()}`);
  return parts.length ? parts.join(" · ") : null;
}

/** Any record value as labelled fields: strings become paragraphs, arrays lists, objects one level down. */
function asFields(v: Record<string, unknown>): { label: string; text: string | null; items: string[] }[] {
  const out: { label: string; text: string | null; items: string[] }[] = [];
  for (const [k, val] of Object.entries(v)) {
    if (SKIP_KEYS.has(k)) continue;
    if (typeof val === "string" && val.trim()) out.push({ label: labelFor(k), text: val.trim(), items: [] });
    else if (Array.isArray(val)) {
      const items = sentenceList(val);
      if (items.length) out.push({ label: labelFor(k), text: null, items });
    } else if (isObj(val)) {
      const line = fieldsLine(val);
      const nested = Object.entries(val).filter(([, x]) => Array.isArray(x));
      if (line) out.push({ label: labelFor(k), text: line, items: [] });
      for (const [nk, nv] of nested) {
        const items = sentenceList(nv);
        if (items.length) out.push({ label: `${labelFor(k)}: ${labelFor(nk).toLowerCase()}`, text: null, items });
      }
    }
  }
  return out;
}

function valueBlock(v: unknown): ClinicalBlock | null {
  if (typeof v === "string" && v.trim()) return { kind: "text", text: v.trim() };
  if (Array.isArray(v)) {
    if (v.length && v.every(isObj)) return entriesBlock(v as Record<string, unknown>[]);
    const items = sentenceList(v);
    return items.length ? { kind: "list", items } : null;
  }
  if (isObj(v)) {
    const items = asFields(v);
    return items.length ? { kind: "fields", items } : null;
  }
  return null;
}

/** "A. … B. …" read as lettered criteria, with "(1) … (2) …" as parts. */
export function criteriaOf(text: string): { mark: string; text: string; parts: string[] }[] | null {
  const t = text.replace(/\s+/g, " ").trim();
  if (!/^A\.\s/.test(t) || !/\sB\.\s/.test(t)) return null;
  const pieces = t.split(/(?:^|\s)(?=[A-H]\.\s)/).map((p) => p.trim()).filter(Boolean);
  const items = pieces.map((p) => {
    const mark = p.slice(0, 1);
    const body = p.slice(2).trim();
    const numbered = body.split(/\s?\((\d{1,2})\)\s/);
    if (numbered.length >= 5) {
      const lead = numbered[0].trim().replace(/[:;,]\s*$/, ":");
      const parts: string[] = [];
      for (let i = 2; i < numbered.length; i += 2) parts.push(numbered[i].trim().replace(/;\s*$/, "").replace(/\.\s*$/, ""));
      return { mark, text: lead, parts };
    }
    return { mark, text: body, parts: [] };
  });
  // Every letter in order, or it is not a criteria list.
  return items.every((it, i) => it.mark === String.fromCharCode(65 + i)) ? items : null;
}

const TITLE_KEYS = ["condition", "compared_to", "comparison_to", "compare_to", "comparing_to", "condition_name", "condition_or_concept", "concept", "framework", "analogy", "comparison_title", "comparison_type", "title", "often_confused_with", "confused_with", "commonly_confused_with"];

/** A list of objects (comparisons, cases) as titled entries with labelled paragraphs. */
function entriesBlock(list: Record<string, unknown>[]): ClinicalBlock | null {
  const items = list
    .map((o) => {
      const a = str(o.condition_a) ?? str(o.condition1) ?? str(o.condition_1);
      const b = str(o.condition_b) ?? str(o.condition2) ?? str(o.condition_2);
      const titleKey = TITLE_KEYS.find((k) => str(o[k]));
      const title = a && b ? `${a} and ${b}` : titleKey ? str(o[titleKey])! : null;
      const used = new Set([titleKey, "condition_a", "condition_b", "condition1", "condition2", "condition_1", "condition_2"]);
      const body = Object.entries(o)
        .filter(([k]) => !used.has(k) && !SKIP_KEYS.has(k))
        .flatMap(([k, v]) => {
          const label = /^(explanation|story|scenario|narrative|person|comparison|text|description)$/.test(k) ? null : labelFor(k);
          if (typeof v === "string" && v.trim()) return [{ label, text: v.trim() }];
          const items = sentenceList(v);
          return items.length ? [{ label, text: items.join(" ") }] : [];
        });
      return title || body.length ? { title: title ?? "Example", body } : null;
    })
    .filter((x): x is { title: string; body: { label: string | null; text: string }[] } => !!x && x.body.length > 0);
  return items.length ? { kind: "entries", items } : null;
}

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export interface ClinicalOptions {
  /** Treatment slugs whose records list this condition as a use (links to them are kept). */
  treatmentSlugs: Set<string>;
  /** Strict name matching for condition names (see conditions/experience/related). */
  linkCondition: (names: unknown) => { name: string; href?: string }[];
}

/**
 * The record's clinical depth, in the order a clinician reads a reference:
 * overview, criteria, presentations and codes, differential, course, causes,
 * co-occurring conditions, treatment approaches, illustrative cases,
 * references. Fields a record lacks are simply absent.
 */
export function clinicalDetail(content: Record<string, unknown>, metadata: Record<string, unknown>, opts: ClinicalOptions): ClinicalSection[] {
  const link = (t: string) => trustedLinks(t, opts.treatmentSlugs);
  const linkBlock = (b: ClinicalBlock | null): ClinicalBlock | null => {
    if (!b) return null;
    switch (b.kind) {
      case "text":
        return { kind: "text", text: link(b.text) };
      case "list":
        return { kind: "list", items: b.items.map(link) };
      case "fields":
        return { kind: "fields", items: b.items.map((f) => ({ label: f.label, text: f.text ? link(f.text) : null, items: f.items.map(link) })) };
      case "entries":
        return { kind: "entries", items: b.items.map((e) => ({ title: plain(e.title), body: e.body.map((p) => ({ label: p.label, text: link(p.text) })) })) };
      default:
        return b;
    }
  };
  const sections: ClinicalSection[] = [];
  const push = (s: Omit<ClinicalSection, "blocks"> & { blocks: { label: string | null; block: ClinicalBlock | null }[] }) => {
    const blocks = s.blocks.filter((b): b is { label: string | null; block: ClinicalBlock } => !!b.block);
    if (blocks.length) sections.push({ ...s, blocks });
  };

  // Overview: the clinical definition, apart from the plain one in the title.
  const description = content.description;
  const overview = typeof description === "string" ? description : isObj(description) ? str(description.overview) ?? str(description.summary) : null;
  const clinicalDefinition = str(content.shortDefinition) ?? str(content.short_definition);
  push({
    id: "cd-overview",
    title: "Overview",
    hint: null,
    open: true,
    note: null,
    blocks: [{ label: null, block: linkBlock(valueBlock(overview ?? clinicalDefinition)) }],
  });

  // Criteria.
  const criteriaText = str(content.diagnostic_criteria);
  const lettered = criteriaText ? criteriaOf(criteriaText) : null;
  push({
    id: "cd-criteria",
    title: "Diagnostic criteria",
    hint: null,
    open: true,
    note: null,
    blocks: [{ label: null, block: lettered ? { kind: "criteria", items: lettered } : valueBlock(content.diagnostic_criteria) }],
  });

  // Codes and presentations: one table of codes, then the specifiers that are not already in it.
  const classification = classificationOf(metadata);
  const codes: { label: string; code: string }[] = classification.codes.map((c) => ({ label: "This condition", code: c }));
  const specifiers = isObj(content.specifiers) ? content.specifiers : null;
  const severityLevels = isObj(content.severity_levels) ? content.severity_levels : null;
  const specFields: { label: string; text: string | null; items: string[] }[] = [];
  if (specifiers) {
    for (const [k, v] of Object.entries(specifiers)) {
      // Severity is described in full under time course and severity.
      if (severityLevels && /severity/i.test(k)) continue;
      if (!Array.isArray(v)) {
        const b = valueBlock(v);
        if (b?.kind === "text") specFields.push({ label: labelFor(k), text: b.text, items: [] });
        continue;
      }
      const names: string[] = [];
      for (const item of v) {
        if (typeof item === "string" && item.trim()) names.push(item.trim());
        else if (isObj(item) && str(item.name)) {
          // Codes are read only through classification (ICD-10-CM); a coded presentation is listed in the table.
          const own = icdCodes(item.icd10_code);
          for (const code of own) codes.push({ label: str(item.name)!, code });
          if (own.length === 0) names.push(str(item.name)!);
        }
      }
      if (names.length) specFields.push({ label: labelFor(k), text: null, items: names });
    }
  }
  push({
    id: "cd-codes",
    title: specFields.length ? "Codes and specifiers" : "Codes",
    hint: null,
    open: true,
    note: null,
    blocks: [
      { label: null, block: codes.length ? { kind: "codes", items: codes } : null },
      { label: null, block: specFields.length ? { kind: "fields", items: specFields } : null },
      { label: null, block: classification.dsm5 ? { kind: "text", text: `DSM-5 code given in the record: ${classification.dsm5}.` } : null },
    ],
  });

  // How long, when it starts, how severe.
  const severity = severityLevels ? asFields(severityLevels) : [];
  push({
    id: "cd-time",
    title: severity.length ? "Time course and severity" : "Time course",
    hint: null,
    open: false,
    note: null,
    blocks: [
      { label: null, block: linkBlock(valueBlock(content.temporal_criteria)) },
      { label: "Severity", block: severity.length ? { kind: "fields", items: severity } : null },
    ],
  });

  // Differential diagnosis.
  const mis = content.misdiagnosis_explained;
  const misBlocks: { label: string | null; block: ClinicalBlock | null }[] = [];
  if (isObj(mis)) {
    // Names are matched on their words, never on an injected token.
    const confused = opts.linkCondition(sentenceList(mis.commonly_confused_with).map(plain));
    if (confused.length) misBlocks.push({ label: "Often confused with", block: { kind: "links", items: confused } });
    const why = str(mis.why_confusion_occurs);
    if (why) misBlocks.push({ label: "Why", block: linkBlock({ kind: "text", text: why }) });
    const clarifying = sentenceList(mis.clarifying_factors);
    if (clarifying.length) misBlocks.push({ label: "What tells them apart", block: linkBlock({ kind: "list", items: clarifying }) });
    const rest = Object.fromEntries(Object.entries(mis).filter(([k]) => !["commonly_confused_with", "why_confusion_occurs", "clarifying_factors"].includes(k)));
    if (Object.keys(rest).length) misBlocks.push({ label: null, block: linkBlock(valueBlock(rest)) });
  } else {
    misBlocks.push({ label: null, block: linkBlock(valueBlock(mis)) });
  }
  const comparisons = Array.isArray(content.comparisons) ? content.comparisons : [];
  const missed = sentenceList(content.missed_diagnosis_factors);
  const over = sentenceList(content.overdiagnosis_factors);
  push({
    id: "cd-differential",
    title: "Differential diagnosis",
    hint: comparisons.length ? count(comparisons.length, "comparison", "comparisons") : null,
    open: false,
    note: null,
    blocks: [
      ...misBlocks,
      { label: "Compared with similar conditions", block: linkBlock(valueBlock(comparisons)) },
      { label: "Why it can be missed", block: missed.length ? linkBlock({ kind: "list", items: missed }) : null },
      { label: "Why it can be diagnosed when it is not there", block: over.length ? linkBlock({ kind: "list", items: over }) : null },
    ],
  });

  // Course and prognosis.
  const pf = isObj(content.prognosis_factors) ? content.prognosis_factors : null;
  push({
    id: "cd-course",
    title: "Course and outlook",
    hint: null,
    open: false,
    note: null,
    blocks: [
      { label: null, block: linkBlock(valueBlock(content.prognosis)) },
      { label: "Tends to go better with", block: pf ? linkBlock(valueBlock(pf.positive_factors)) : null },
      { label: "Can be harder with", block: pf ? linkBlock(valueBlock(pf.challenging_factors ?? pf.negative_factors)) : null },
      {
        label: null,
        block: pf ? linkBlock(valueBlock(Object.fromEntries(Object.entries(pf).filter(([k]) => !["positive_factors", "challenging_factors", "negative_factors"].includes(k))))) : null,
      },
    ],
  });

  // Causes and risk factors.
  const risk = content.risk_factors;
  const riskCount = isObj(risk) ? Object.values(risk).reduce<number>((n, v) => n + (Array.isArray(v) ? v.length : 1), 0) : 0;
  push({
    id: "cd-causes",
    title: "Causes and risk factors",
    hint: riskCount ? count(riskCount, "factor", "factors") : null,
    open: false,
    note: null,
    blocks: [
      { label: null, block: linkBlock(valueBlock(risk)) },
      { label: "What is known about the brain", block: linkBlock(valueBlock(content.neurobiology)) },
    ],
  });

  // Co-occurring conditions.
  const comorbid = opts.linkCondition(sentenceList(content.comorbidities).map(plain));
  push({
    id: "cd-comorbid",
    title: "Conditions that often occur with it",
    hint: null,
    open: true,
    note: null,
    blocks: [{ label: null, block: comorbid.length ? { kind: "links", items: comorbid } : null }],
  });

  // Treatment approaches.
  const approaches = isObj(content.treatment_approaches) ? content.treatment_approaches : null;
  const goals = sentenceList(content.treatment_goals);
  push({
    id: "cd-treatment",
    title: "Treatment approaches",
    hint: null,
    open: false,
    note: null,
    blocks: [
      { label: null, block: approaches ? linkBlock(valueBlock(approaches)) : null },
      { label: "What treatment aims for", block: goals.length ? linkBlock({ kind: "list", items: goals }) : null },
    ],
  });

  // Illustrative cases: composite examples, labelled as such.
  const cases = Array.isArray(content.real_life_examples) ? content.real_life_examples : [];
  push({
    id: "cd-cases",
    title: "Illustrative cases",
    hint: cases.length ? count(cases.length, "composite example", "composite examples") : null,
    open: false,
    note: "Composite examples written to show common patterns. They are not accounts of real people, and no one example will match any one person.",
    blocks: [{ label: null, block: valueBlock(cases.map((c) => (typeof c === "string" ? { story: c } : c))) }],
  });

  // References.
  const refs = citationsOf(content);
  push({
    id: "cd-references",
    title: "References",
    hint: null,
    open: true,
    note: null,
    blocks: [{ label: null, block: refs.length ? { kind: "references", items: refs } : null }],
  });

  return sections;
}
