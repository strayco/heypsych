// SERVER COMPONENT - a condition reference, rendered whole on the server.
//
// - Canonical, title and description from MetadataFactory (generateMetadata).
// - JSON-LD from SchemaFactory: MedicalCondition (codes via classification),
//   MedicalWebPage, BreadcrumbList, reviewer, FAQPage.
// - Every part of the page is built from the record by the visual adapters
//   (src/domains/visual/condition-*.ts); the page only gathers the records.
// - Static generation follows the static-generation policy; ISR otherwise.
// @see src/lib/build/static-generation-policy.ts

import { notFound } from "next/navigation";
import { Metadata } from "next";
import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { MetadataFactory } from "@/lib/seo/metadata-factory";
import { SchemaFactory, safeJsonLd } from "@/lib/seo/schema-factory";
import { enhanceEntityContent } from "@/lib/linking/content-enhancer";
import { pruneDeadLinks } from "@/lib/linking/live-paths";
import ConditionClientWrapper from "./client-wrapper";
import { ConditionReference } from "@/components/reference/ConditionReference";
import { linkConditions } from "@/domains/conditions/experience/related";
import { buildConditionExperience } from "@/domains/conditions/experience/model";
import { conditionFacts } from "@/domains/path/facts";
import { SYMPTOM_REGISTRY } from "@/domains/symptoms/registry";
import { getTreatmentsForCondition } from "@/domains/treatments/experience/treatments-for-condition";
import { comparisonCandidates, firstChoiceComparison } from "@/domains/visual/condition-visuals";
import { firstChoiceRule } from "@/domains/treatments/first-choices";
import {
  clinicalDetail,
  everydayToolsFromCatalog,
  guideRecord,
  guidesFor,
  questionsOf,
  type GuideRecord,
  reviewLine,
  screenerFor,
  screenerRecord,
  shortNameOf,
  trustedLinks,
  whoAssesses,
} from "@/domains/visual/condition-reference";
import { loadTreatmentFacts } from "@/domains/visual/treatment-facts";
import { getCategoryBySlug } from "@/lib/config/condition-categories";
import { CONDITION_TOPIC_SHORT } from "@/components/directory/topics";
import { getResourcesByCategoryServer } from "@/lib/data/server-queries";
import { ToolService } from "@/lib/tools/tool-service";
import { getEntityType } from "@/lib/utils/entity-type";
import { featureFlags } from "@/lib/config/feature-flags";
import { getNextStepsForEntity, createProviderQuestionsNextStep } from "@/domains/navigation/service";
import type { NextStep } from "@/domains/navigation/types";
import { getStaticParamsForRoute } from "@/lib/build/static-generation-policy";
import { getAllConditionSlugs } from "@/lib/conditions/condition-loader";
import { getEntityBySlug, isEntityFound, isEntityUnavailable } from "@/lib/data/entity-cache";

/** Every guide (data/learn), read once per server: each condition page links the ones whose crosslinks name it. */
let guideCache: GuideRecord[] | null = null;
function allGuides(): GuideRecord[] {
  if (guideCache) return guideCache;
  try {
    const dir = join(process.cwd(), "data/learn");
    guideCache = readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => {
        try {
          return guideRecord(JSON.parse(readFileSync(join(dir, f), "utf-8")));
        } catch {
          return null;
        }
      })
      .filter((g): g is GuideRecord => g !== null);
  } catch {
    guideCache = [];
  }
  return guideCache;
}

/** Smaller topics under /conditions/other, by their data folder. */
const OTHER_TOPICS: Record<string, { title: string; href: string }> = {
  "other-conditions/elimination-disorders": { title: "Elimination disorders", href: "/conditions/other/elimination-disorders" },
};

/** The topic a record belongs to, for the breadcrumb: its short name and page. */
function topicOf(categorySlug: string | undefined): { slug: string; title: string; href: string } | undefined {
  if (!categorySlug) return undefined;
  const other = OTHER_TOPICS[categorySlug];
  if (other) return { slug: categorySlug, ...other };
  const category = getCategoryBySlug(categorySlug);
  return category ? { slug: category.slug, title: CONDITION_TOPIC_SHORT[category.slug] ?? category.displayTitle, href: category.href } : undefined;
}

// Generate static params based on the centralized static generation policy.
// In production builds with SSG_MODE=none (default), returns an empty array;
// every page is still rendered on demand (ISR) with complete HTML and metadata.
export async function generateStaticParams() {
  return getStaticParamsForRoute("conditions", getAllConditionSlugs);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const result = await getEntityBySlug(slug);

  // Data unavailable: safe defaults, never cached as a 404.
  if (isEntityUnavailable(result)) {
    console.error("[ConditionPage] Database unavailable for metadata:", slug);
    return { title: "Condition Information", description: "Learn about mental health conditions with evidence-based information." };
  }
  if (!isEntityFound(result)) {
    return { title: "Condition Information", description: "Learn about mental health conditions with evidence-based information." };
  }
  const entity = result.entity;
  if (getEntityType(entity) !== "condition") {
    return { title: "Not Found", description: "The requested page was not found." };
  }
  // Title, description, keywords, canonical, Open Graph and Twitter card.
  return await MetadataFactory.generate(entity);
}

export default async function ConditionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await getEntityBySlug(slug);

  // A temporary failure goes to the error boundary instead of being cached as a 404.
  if (isEntityUnavailable(result)) {
    console.error("[ConditionPage] Database unavailable:", slug);
    throw new Error("Database temporarily unavailable");
  }
  if (!isEntityFound(result)) notFound();

  const entity = result.entity;
  // Treatments live at /treatments/[slug], resources at /resources/[slug].
  if (getEntityType(entity) !== "condition") notFound();

  // Inline cross-links ({link:} tokens) for the clinical text; only trusted ones are kept (see trustedLinks).
  const enhancedEntity = await enhanceEntityContent(entity);
  const schemas = SchemaFactory.generateAll(entity);

  // Curated next steps (Navigation V1), where a journey exists.
  let nextSteps: NextStep[] = [];
  if (featureFlags.contextualNextSteps && featureFlags.ocdJourneyEnabled && slug === "obsessive-compulsive-disorder") {
    nextSteps = await getNextStepsForEntity("condition", slug, "patient");
    if (!nextSteps.some((step) => step.kind === "assessment")) nextSteps.push(createProviderQuestionsNextStep(slug, entity.name || "OCD"));
  }

  // If a record's shape ever defeats the adapters, the page keeps its original
  // layout rather than failing.
  let reference: React.ReactNode = null;
  try {
    const content = (entity.data ?? {}) as Record<string, unknown>;
    const linked = ((pruneDeadLinks(enhancedEntity).data ?? {}) as Record<string, unknown>);
    const metadata = (entity.metadata ?? {}) as Record<string, unknown>;
    const editorial = (entity as { editorial?: unknown }).editorial;
    const categorySlug = typeof metadata.category === "string" ? metadata.category : undefined;
    const family = categorySlug ? categorySlug.split("/")[0] : null;
    const experience = buildConditionExperience(entity.name, content, metadata);
    const short = shortNameOf(entity.name, experience.shortName);
    const treatments = await getTreatmentsForCondition(slug);
    // The usual first choices, compared on what their records hold (structured, never scored).
    const therapyFirst = firstChoiceRule(slug)?.therapyFirst ?? false;
    const comparison = firstChoiceComparison(entity.name, treatments, await loadTreatmentFacts(comparisonCandidates(treatments, therapyFirst).map((t) => t.slug)), undefined, therapyFirst);
    const [screeners, catalog] = await Promise.all([getResourcesByCategoryServer("assessments-screeners"), ToolService.getAll()]);
    // Links in clinical text are kept only to treatments whose own records list this condition.
    const keep = new Set(treatments.map((t) => t.slug));
    const misdiagnosis = (content.misdiagnosis_explained ?? {}) as Record<string, unknown>;

    reference = (
      <ConditionReference
        slug={slug}
        name={entity.name}
        experience={experience}
        content={content}
        family={family}
        category={topicOf(categorySlug)}
        treatments={treatments}
        comparison={comparison}
        review={reviewLine(editorial, content)}
        who={whoAssesses(content)}
        screener={screenerFor(slug, family, screeners.map(screenerRecord))}
        tools={everydayToolsFromCatalog(slug, short ?? entity.name, catalog)}
        questions={questionsOf(linked).map((q) => ({ q: q.q, a: trustedLinks(q.a, keep) }))}
        clinical={clinicalDetail(linked, metadata, { treatmentSlugs: keep, linkCondition: (names) => linkConditions(names, slug) })}
        guides={guidesFor(slug, allGuides())}
        pathFacts={featureFlags.pathWorkspace ? conditionFacts(content, editorial) : null}
        relatedSymptoms={SYMPTOM_REGISTRY.filter((sym) => sym.conditionRelationships.some((r) => r.conditionSlug === slug)).map((sym) => ({ slug: sym.slug, name: sym.name }))}
        relatedConditions={linkConditions(content.comorbidities, slug)}
        confusedWith={linkConditions(misdiagnosis.commonly_confused_with, slug)}
        nextSteps={nextSteps}
      />
    );
  } catch (error) {
    console.error("[ConditionPage] Reference failed; using the original layout:", slug, error);
  }

  return (
    <>
      {schemas.map((schema, index) => (
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }} />
      ))}
      {reference ? (
        <div className="min-h-screen bg-canvas" itemScope itemType="https://schema.org/MedicalWebPage">
          {reference}
        </div>
      ) : (
        <ConditionClientWrapper entity={pruneDeadLinks(enhancedEntity)} nextSteps={nextSteps} />
      )}
    </>
  );
}

// Weekly. Everything this page renders comes from data/ files in the repo, so
// it only changes with a deploy, and a deploy starts a fresh ISR cache anyway.
// Each regeneration re-renders the page and writes it back to the ISR cache
// (billed as Fluid CPU and ISR writes) with identical output; crawlers revisit
// these long-tail pages daily, so a daily interval re-rendered them daily for
// nothing. The week bounds how long a bad render could stick.
export const revalidate = 604800;

// Allow dynamic slugs not in generateStaticParams.
export const dynamicParams = true;
