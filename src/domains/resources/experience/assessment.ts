/**
 * Assessment page model (/resources/<slug>, assessments-screeners).
 *
 * Pure. The framing around a questionnaire, from its record: what it is and
 * measures, how long it takes, who it is for, its limits, what it asks, the
 * questions themselves (to preview), which ones carry a crisis alert, what
 * it screens for, and its scoring, evidence and copyright for anyone who
 * wants them. The questionnaire's scoring is untouched: the page runs the
 * record through the same engine as before (`runEngine`).
 */

type Rec = Record<string, unknown>;

export interface AssessmentItem {
  /** The answer key the engine reads: the item's id, or q<number>. */
  key: string;
  text: string;
  /** An instruction the record attaches to this item ("Include only non-medical use"). */
  note: string | null;
}

export interface AssessmentShellView {
  slug: string;
  name: string;
  fullName: string | null;
  /** What it is and what it measures, in the record's plainest words. */
  summary: string | null;
  duration: string | null;
  questions: number;
  ageRange: string | null;
  selfReport: boolean;
  validated: boolean;
  free: boolean;
  forWhom: string[];
  limitations: string[];
  /** What every question asks about: "Over the last 2 weeks, how often have you been bothered by…". */
  instructions: string | null;
  items: AssessmentItem[];
  /** Items whose answer raises the record's crisis alert (PHQ-9 item 9). */
  safetyItems: string[];
  /** The conditions the record says it screens for, with their pages. */
  screensFor: { slug: string; name: string; href: string }[];
  /** How it is scored, in the record's words. */
  scoring: string | null;
  psychometrics: { label: string; value: string }[];
  references: { text: string; href: string | null }[];
  copyright: string | null;
}

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => str(x)).filter((x): x is string => Boolean(x)) : []);
const isObj = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const CRISIS = /suicid|self-harm|harm yourself|hurting yourself|better off dead/i;

/** "internal_consistency" → "Internal consistency". */
function words(key: string): string {
  const w = key.replace(/[_-]+/g, " ").trim();
  return w.charAt(0).toUpperCase() + w.slice(1);
}

function section(r: Rec, type: string): string | null {
  const s = Array.isArray(r.sections) ? r.sections.find((x) => isObj(x) && String(x.type ?? "").toLowerCase() === type) : null;
  return isObj(s) ? str(s.text) : null;
}

/** A reference as one line, with a link to it when the record gives a DOI or URL. */
function reference(ref: unknown): { text: string; href: string | null } | null {
  if (typeof ref === "string") return str(ref) ? { text: ref.trim(), href: null } : null;
  if (!isObj(ref)) return null;
  const title = str(ref.title);
  if (!title) return null;
  const authors = str(ref.authors);
  const year = typeof ref.year === "number" || typeof ref.year === "string" ? String(ref.year) : null;
  const journal = str(ref.journal);
  const doi = str(ref.doi);
  const url = str(ref.url);
  const text = [authors, year ? `(${year})` : null, title.endsWith(".") ? title : `${title}.`, journal].filter(Boolean).join(" ");
  return { text, href: doi ? `https://doi.org/${doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, "")}` : url };
}

export interface ConditionLookup {
  (slug: string): { name: string; href: string } | null;
}

export function buildAssessmentShell(entity: Rec, lookup: ConditionLookup = () => null): AssessmentShellView | null {
  const r: Rec = { ...((entity.data as Rec) ?? {}), ...entity };
  const name = str(r.name);
  const raw = Array.isArray(r.questions) ? r.questions : Array.isArray(r.items) ? r.items : [];
  // Without questions there is no questionnaire to frame.
  if (!name || raw.length === 0) return null;
  const fullName = str(r.full_name);

  const items: AssessmentItem[] = raw.map((q, i) => {
    const o = isObj(q) ? q : {};
    return { key: str(o.id) ?? `q${i + 1}`, text: str(o.text) ?? "", note: str(o.alert) };
  });

  // Crisis items: the record's own item alerts whose message is about self-harm, or items flagged `alert: true`.
  const rules = isObj(r.scoring) && isObj((r.scoring as Rec).rules) ? ((r.scoring as Rec).rules as Rec) : {};
  const alertRules = isObj(rules.alerts) ? Object.values(rules.alerts as Rec).filter(isObj) : [];
  const keys = new Set(items.map((i) => i.key));
  const safety = new Set<string>();
  for (const rule of alertRules) {
    const item = str(rule.item);
    if (item && keys.has(item) && CRISIS.test(String(rule.message ?? ""))) safety.add(item);
  }
  raw.forEach((q, i) => {
    if (isObj(q) && q.alert === true) safety.add(items[i].key);
  });

  const screensFor = strs(r.conditions)
    .map((slug) => {
      const found = lookup(slug);
      return found ? { slug, ...found } : null;
    })
    .filter((c): c is { slug: string; name: string; href: string } => c !== null);

  const psych = isObj(r.psychometric_properties) ? (r.psychometric_properties as Rec) : {};
  const copyright = isObj(r.copyright) ? [str((r.copyright as Rec).notice), str((r.copyright as Rec).usage)].filter(Boolean).join(" ") : null;

  return {
    slug: str(r.slug) ?? "",
    name,
    fullName: fullName && fullName !== name ? fullName : null,
    // The "about" text is written for the person taking it; the description is written for clinicians.
    summary: section(r, "about") ?? str(r.description) ?? str(r.summary),
    duration: str(r.duration),
    questions: items.length,
    ageRange: str(r.age_range),
    selfReport: str(r.administration)?.toLowerCase() === "self-report",
    validated: r.validated === true,
    free: r.free === true,
    forWhom: strs(r.target_populations).map((p) => p.charAt(0).toUpperCase() + p.slice(1)),
    limitations: strs(r.limitations),
    instructions: section(r, "instructions"),
    items,
    safetyItems: items.filter((i) => safety.has(i.key)).map((i) => i.key),
    screensFor,
    scoring: section(r, "scoring"),
    psychometrics: Object.entries(psych)
      .filter(([, v]) => typeof v === "string" && v.trim())
      .map(([k, v]) => ({ label: words(k), value: String(v).trim() })),
    references: (Array.isArray(r.references) ? r.references : []).map(reference).filter((x): x is { text: string; href: string | null } => x !== null),
    copyright: copyright || null,
  };
}
