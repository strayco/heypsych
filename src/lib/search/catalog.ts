/**
 * The search catalog: every page HeyPsych wants found, as one small index.
 *
 * Built on the server from the same records and gates as the sitemaps (the
 * local data files, the indexation firewall, the tools' publication gate),
 * so a suggestion always points at a real, published page. Each entry
 * carries the words people actually type: aliases, brand and generic
 * names, drug classes and the plain-language synonyms in ./synonyms.
 *
 * The index is served once as static JSON (/api/search-index) and matched in
 * the browser (./match), so typing costs no request and no model.
 */

import fs from "node:fs";
import path from "node:path";
import { getAllLocal } from "@/lib/data/local-queries";
import { getAllPublishableCurated } from "@/lib/tools/curated-comparisons";
import { filterEntitiesForSitemapWithReport } from "@/lib/seo/sitemap-eligibility";
import { classifyRow } from "@/lib/search/shape-results";
import { getIndexableSymptoms } from "@/domains/symptoms";
import { ToolService } from "@/lib/tools/tool-service";
import { filterToolsForSitemap } from "@/lib/tools/tools-seo";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { SCHEMA_TO_TAXONOMY_CATEGORY } from "@/lib/schemas/clinician-tool-v4";
import { getCategoryBySlug } from "@/lib/config/condition-categories";
import { LANDSCAPE_DOMAINS } from "@/domains/landscape/landscape";
import { getCapability } from "@/domains/architect/schemas/lifecycle";
import type { Entity } from "@/lib/types/database";
import { getTreatmentsForCondition } from "@/domains/treatments/experience/treatments-for-condition";
import { SYNONYMS } from "./synonyms";
import type { SearchEntry, SearchKind } from "./match";

const TREATMENT_KIND: Record<string, SearchKind> = {
  medication: "medication",
  therapy: "therapy",
  supplement: "treatment",
  alternative: "treatment",
  interventional: "treatment",
  investigational: "treatment",
};

const TREATMENT_LABEL: Record<string, string> = {
  medication: "Medication",
  therapy: "Therapy",
  supplement: "Supplement",
  alternative: "Complementary approach",
  interventional: "Procedure",
  investigational: "Investigational treatment",
};

const clean = (s: unknown): string => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");
const words = (list: unknown): string[] => (Array.isArray(list) ? list.map(clean).filter(Boolean) : []);
/** A result line whole when it is short; otherwise to its last clause that fits, never cut mid-word with "…". */
const shorten = (s: string, max = 120) => {
  if (s.length <= max) return s;
  const head = s.slice(0, max);
  const cut = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; "), head.lastIndexOf(" — "), head.lastIndexOf(" – "), head.lastIndexOf(" ("));
  return cut >= 40 ? s.slice(0, cut).replace(/[,;:]+$/, "") : s;
};
const firstSentence = (s: string) => clean(s).match(/^.+?[.!?](\s|$)/)?.[0].trim() ?? clean(s);

function indexable(entities: Entity[], href: (e: Entity) => string): Entity[] {
  const report = filterEntitiesForSitemapWithReport(entities, href);
  const keep = new Set(report.eligible.map((e) => e.slug));
  return entities.filter((e) => keep.has(e.slug));
}

function conditionEntry(e: Entity): SearchEntry {
  const meta = (e.metadata ?? {}) as Record<string, unknown>;
  const data = ((e.data ?? {}) as Record<string, unknown>) ?? {};
  const aeo = (data.aeo ?? {}) as Record<string, unknown>;
  const category = typeof meta.category === "string" ? getCategoryBySlug(meta.category) : undefined;
  const aliases = words(meta.aliases);
  return {
    id: `condition:${e.slug}`,
    kind: "condition",
    title: e.name,
    subtitle: shorten(firstSentence(clean(aeo.what_is) || clean(data.shortDefinition) || clean(e.description)) || (category ? category.displayTitle : "Condition")),
    href: `/conditions/${e.slug}`,
    terms: aliases,
    weight: 6,
  };
}

function treatmentEntry(e: Entity): SearchEntry | null {
  const placement = classifyRow({ slug: e.slug, name: e.name, type: e.type, metadata: e.metadata as { category?: string } });
  if (!placement || placement.type !== "treatment") return null;
  const meta = (e.metadata ?? {}) as Record<string, unknown>;
  const data = (e.data ?? {}) as Record<string, unknown>;
  const identity = (data.identity ?? {}) as Record<string, unknown>;
  const taxonomy = (data.taxonomy ?? {}) as Record<string, unknown>;
  const classes = words(taxonomy.drug_classes);
  const brands = [...words(meta.brand_names), ...words(identity.brand_names)];
  const generic = clean(identity.generic_name);
  const type = e.type ?? "";
  const kind = TREATMENT_KIND[type] ?? "treatment";
  const summary = clean(data.summary) || clean(e.description);
  return {
    id: `${kind}:${e.slug}`,
    kind,
    title: e.name,
    subtitle: shorten(classes[0] ? `${classes[0]}${summary ? ` · ${firstSentence(summary)}` : ""}` : firstSentence(summary) || TREATMENT_LABEL[type] || "Treatment"),
    href: placement.href,
    terms: [...new Set([generic, ...brands, ...classes].filter(Boolean))],
    weight: kind === "medication" ? 5 : 4,
  };
}

function resourceEntry(e: Entity): SearchEntry | null {
  const placement = classifyRow({ slug: e.slug, name: e.name, type: e.type, metadata: e.metadata as { category?: string } });
  if (!placement) return null;
  const meta = (e.metadata ?? {}) as Record<string, unknown>;
  const category = clean(meta.category);
  const isAssessment = /assessment|screen/.test(category) || /phq|gad-7|screener|assessment|questionnaire|scale/i.test(e.name);
  const kind: SearchKind = placement.type === "tool" ? "app" : isAssessment ? "assessment" : category === "support-community" ? "support" : "resource";
  return {
    id: `${kind}:${e.slug}`,
    kind,
    title: e.name,
    subtitle: shorten(firstSentence(clean(e.description)) || (kind === "assessment" ? "Assessment" : "Resource")),
    href: placement.href,
    terms: [],
    weight: kind === "support" ? 5 : kind === "assessment" ? 4 : 2,
  };
}

/** Pages that are destinations in their own right. */
const PAGES: SearchEntry[] = [
  { id: "page:find-support", kind: "page", title: "Find support", subtitle: "A short guided start for yourself or someone you care about", href: "/find-support", terms: ["help me", "where do i start", "support", "getting help"], weight: 5 },
  { id: "page:psychiatrists", kind: "care", title: "Find a psychiatrist", subtitle: "Search a directory of psychiatrists by location", href: "/psychiatrists", terms: ["psychiatrist near me", "find a doctor", "prescriber", "mental health doctor"], weight: 5 },
  { id: "page:crisis", kind: "support", title: "Immediate crisis support", subtitle: "Call or text 988 in the US, any time", href: "/resources/support-community/immediate-crisis", terms: ["988", "crisis", "suicide", "emergency", "hotline", "self harm"], weight: 9 },
  { id: "page:conditions", kind: "page", title: "Conditions", subtitle: "What a condition can feel like, how it is assessed and treated", href: "/conditions", terms: ["disorders", "diagnoses", "mental illness"], weight: 3 },
  { id: "page:symptoms", kind: "page", title: "Symptoms", subtitle: "Describe what you are noticing in your own words", href: "/symptoms", terms: ["signs", "what am i feeling"], weight: 3 },
  { id: "page:treatments", kind: "page", title: "Treatments", subtitle: "Therapy, medication and other approaches, side by side", href: "/treatments", terms: ["treatment options", "how is it treated"], weight: 3 },
  { id: "page:medications", kind: "page", title: "Medications", subtitle: "Psychiatric medications: uses, effects and safety", href: "/treatments/medications", terms: ["meds", "drugs", "prescriptions", "psychiatric medication"], weight: 3 },
  { id: "page:therapy", kind: "page", title: "Therapies", subtitle: "Talk therapies and how they work", href: "/treatments/therapy", terms: ["talk therapy", "counseling", "psychotherapy", "counselling"], weight: 3 },
  { id: "page:compare", kind: "page", title: "Compare treatments", subtitle: "Two treatments side by side", href: "/treatments/compare", terms: ["vs", "versus", "comparison"], weight: 2 },
  { id: "page:assessments", kind: "page", title: "Assessments and screeners", subtitle: "Validated questionnaires, explained", href: "/resources/assessments-screeners", terms: ["quiz", "test", "screening", "questionnaire"], weight: 3 },
  { id: "page:apps", kind: "page", title: "Apps and online care", subtitle: "Online therapy, psychiatry and apps, matched to what you need", href: "/tools", terms: ["online therapy", "therapy apps", "telehealth", "virtual care"], weight: 3 },
  { id: "page:learn", kind: "page", title: "Learn", subtitle: "Short, plain-language guides and research explained", href: "/learn", terms: ["guides", "articles", "education"], weight: 2 },
  { id: "page:explore", kind: "page", title: "The technology landscape", subtitle: "Every part of running a practice and the software that does it", href: "/practice", terms: ["practice software", "ehr", "landscape", "health tech", "atlas"], weight: 3 },
  { id: "page:architect", kind: "page", title: "Practice Architect", subtitle: "Work out a practice decision: opening, leaving a job, hiring, choosing a tool", href: "/architect", terms: ["start a practice", "private practice", "open a practice", "leave my job", "practice plan"], weight: 4 },
  { id: "page:clinician-software", kind: "page", title: "All practice software", subtitle: "EHRs, AI notes, billing, telehealth and more: search, filter and compare", href: "/tools/for-clinicians", terms: ["clinician tools", "software", "ehr", "emr"], weight: 3 },
  { id: "page:about", kind: "page", title: "About HeyPsych", subtitle: "Who we are and how the site is reviewed", href: "/about", terms: ["about", "who", "team"], weight: 1 },
  { id: "page:review", kind: "page", title: "How we review", subtitle: "Clinical review and sources", href: "/about/review-methodology", terms: ["methodology", "sources", "editorial"], weight: 1 },
];

export async function buildSearchCatalog(): Promise<SearchEntry[]> {
  const all = getAllLocal().filter((e) => e.status === "active" || e.status === undefined || e.status === null);
  const conditions = indexable(all.filter((e) => e.type === "condition"), (e) => `/conditions/${e.slug}`);
  const treatments = indexable(all.filter((e) => (e.type ?? "") in TREATMENT_KIND), (e) => `/treatments/${e.slug}`);
  const resources = all.filter((e) => e.type === "resource");

  const entries: SearchEntry[] = [
    ...PAGES,
    ...conditions.map(conditionEntry),
    ...treatments.map(treatmentEntry).filter((x): x is SearchEntry => !!x),
    ...indexable(resources, (e) => classifyRow({ slug: e.slug, name: e.name, type: e.type, metadata: e.metadata as { category?: string } })?.href ?? `/resources/${e.slug}`)
      .map(resourceEntry)
      .filter((x): x is SearchEntry => !!x),
  ];

  for (const s of getIndexableSymptoms()) {
    entries.push({ id: `symptom:${s.slug}`, kind: "symptom", title: s.name, subtitle: "Symptom", href: `/symptoms/${s.slug}`, terms: words(s.aliases), weight: 5 });
  }

  // Patient apps and online care that pass the tools' sitemap gate.
  try {
    for (const { tool, decision } of filterToolsForSitemap(await ToolService.getAll())) {
      if (!decision.sitemapEligible) continue;
      if (entries.some((x) => x.href === `/tools/${tool.slug}`)) continue;
      entries.push({ id: `app:${tool.slug}`, kind: "app", title: tool.name, subtitle: firstClause(firstSentence(clean(tool.one_liner || tool.short_description))), href: `/tools/${tool.slug}`, terms: [], weight: 3 });
    }
  } catch {
    // The apps directory is optional for search; the rest of the index stands.
  }

  // Practice software, with the job it does.
  for (const tool of await ClinicianToolService.loadClinicianTools()) {
    if (!tool.short_description || tool.short_description.length <= 50) continue;
    const job = SCHEMA_TO_TAXONOMY_CATEGORY[tool.primary_category] || tool.primary_category;
    entries.push({
      id: `software:${tool.slug}`,
      kind: "software",
      title: tool.name,
      subtitle: shorten(firstSentence(clean(tool.short_description))),
      href: `/tools/for-clinicians/${job}/${tool.slug}`,
      terms: [clean(tool.company_name)].filter(Boolean),
      weight: 3,
    });
  }

  // Curated comparisons, so "lexapro vs zoloft" or "doxy.me vs simplepractice" can go straight to one.
  const byHref = new Map(entries.map((e) => [e.href, e]));
  try {
    const dir = path.join(process.cwd(), "data/treatments/compare");
    for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith(".json")) : []) {
      const c = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as { slug?: string; entities?: { entity_a?: { slug?: string }; entity_b?: { slug?: string } } };
      const a = byHref.get(`/treatments/${c.entities?.entity_a?.slug}`);
      const b = byHref.get(`/treatments/${c.entities?.entity_b?.slug}`);
      if (!c.slug || !a || !b) continue;
      entries.push({ id: `comparison:${c.slug}`, kind: "comparison", title: `${a.title} vs ${b.title}`, subtitle: "Side by side: uses, side effects and how quickly each works", href: `/treatments/compare/${c.slug}`, terms: [], weight: 4, pair: [a.id, b.id] });
    }
  } catch {
    // Comparisons are a shortcut; the index stands without them.
  }
  try {
    for (const c of await getAllPublishableCurated()) {
      const [x, y] = c.tools;
      const a = entries.find((e) => e.id === `software:${x}`);
      const b = entries.find((e) => e.id === `software:${y}`);
      if (!a || !b) continue;
      entries.push({ id: `comparison:${c.slug}`, kind: "comparison", title: `${a.title} vs ${b.title}`, subtitle: "What each covers, what it costs and where they differ", href: `/tools/compare/${c.slug}`, terms: [], weight: 3, pair: [a.id, b.id] });
    }
  } catch {
    // As above.
  }

  // The work of a practice, as Explore shows it.
  for (const d of LANDSCAPE_DOMAINS) {
    for (const id of d.capabilities) {
      const cap = getCapability(id);
      if (!cap) continue;
      entries.push({ id: `workflow:${id}`, kind: "workflow", title: cap.name, subtitle: `${d.title} · practice landscape`, href: `/practice#${id}`, terms: [], weight: 2 });
    }
  }

  // Plain-language and professional synonyms, attached to the entries they mean.
  const entryByHref = new Map(entries.map((e) => [e.href, e]));
  for (const [term, hrefs] of Object.entries(SYNONYMS)) {
    for (const href of hrefs) entryByHref.get(href)?.terms.push(term);
  }
  // Treatments are also found by the conditions they are used for: the usual first choices a step
  // above other approved uses (from the treatments-for-condition index, which orders them).
  const conditionWords = new Map(
    entries.filter((e) => e.kind === "condition").map((e) => [e.href.replace("/conditions/", ""), [e.title, ...e.terms].map((t) => t.toLowerCase()).filter((t) => t.split(" ").length <= 5).slice(0, 5)])
  );
  const uses = new Map<string, { first: Set<string>; other: Set<string> }>();
  const conditionsWithTreatments = new Set<string>();
  for (const [conditionSlug, names] of conditionWords) {
    for (const t of await getTreatmentsForCondition(conditionSlug)) {
      const first = t.weight < 0 && t.use !== "off_label";
      if (!first && !t.fdaApproved) continue;
      conditionsWithTreatments.add(conditionSlug);
      const u = uses.get(t.slug) ?? { first: new Set<string>(), other: new Set<string>() };
      for (const n of names) (first ? u.first : u.other).add(n);
      uses.set(t.slug, u);
    }
  }
  // Each condition's treatment options, in context on its own page (with the guideline basis and
  // the comparison), so a condition search does not return a bare list of drugs.
  for (const e of entries.filter((x) => x.kind === "condition")) {
    const slug = e.href.replace("/conditions/", "");
    if (!conditionsWithTreatments.has(slug)) continue;
    entries.push({
      id: `condition-treatments:${slug}`,
      kind: "condition-treatments",
      title: `Treatments for ${e.title}`,
      subtitle: "Medication, therapy and how the usual options compare",
      href: `/conditions/${slug}#treatment-title`,
      terms: [...e.terms],
      weight: 5,
    });
  }
  for (const e of entries) {
    if (e.kind !== "medication" && e.kind !== "therapy" && e.kind !== "treatment") continue;
    const u = uses.get(e.href.replace(/^\/treatments\//, ""));
    if (!u) continue;
    const other = [...u.other].filter((n) => !u.first.has(n));
    e.uses = { ...(u.first.size ? { first: [...u.first].slice(0, 12) } : {}), ...(other.length ? { other: other.slice(0, 12) } : {}) };
  }

  // One entry per page, and one per service: an app record of a crisis line is the support entry's twin.
  const seen = new Set<string>();
  const supportTitles = new Set(entries.filter((e) => e.kind === "support").map((e) => e.title.toLowerCase()));
  return entries
    .filter((e) => (seen.has(e.href) ? false : (seen.add(e.href), true)))
    .filter((e) => !(e.kind === "app" && supportTitles.has(e.title.toLowerCase())))
    .map((e) => ({ ...e, terms: [...new Set(e.terms.map((t) => t.toLowerCase()))] }));
}

/** "Online ADHD care by video, from a company whose…" → "Online ADHD care by video": a result line says what it is, not its history. */
function firstClause(text: string | null | undefined): string | undefined {
  if (!text) return undefined;
  const cut = text.length > 70 ? text.split(/,\s|;\s| — | – /)[0] : text;
  return shorten(cut.replace(/[.,;:]+$/, ""));
}
