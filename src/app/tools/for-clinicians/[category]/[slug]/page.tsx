// src/app/tools/for-clinicians/[category]/[slug]/page.tsx
// Product detail page for V4 clinician tools, in the entity-page system
// (art bible §13). Metadata, structured data, the canonical-category redirect
// and the commercial kill switch are unchanged from the previous page.

import { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import retiredProducts from "../../../../../../data/tools-v4/retired-products.json";
import retiredRedirects from "../../../../../../data/tools-v4/retired-redirects.json";
import { siteConfig } from "@/lib/config/site";
import {
  ClinicianToolService,
  isToolPublishable,
  type ClinicianToolV4,
} from "@/lib/tools/clinician-tool-service";
import { SCHEMA_TO_TAXONOMY_CATEGORY } from "@/lib/schemas/clinician-tool-v4";
import clinicianCategoriesData from "../../../../../../data/tools-v4/taxonomies/clinician-categories.json";
import { ClinicianToolExperience, type Replaces } from "@/components/tools/clinician/experience/ClinicianToolExperience";
import { buildClinicianToolExperience, ESTIMATE_MAX_PROVIDERS, priceSentence, priceSummaryFor } from "@/domains/tools/clinician-experience/model";
import type { GuideChapter } from "@/components/guide/GuideChapters";
import { readingMinutes, teaserFrom } from "@/components/guide/guide-text";
import {
  getSpecializedRecommendations,
  isSensibleAlternative,
  rankAlternatives,
} from "@/lib/tools/alternatives";
import { buildClinicianToolSchemas } from "@/lib/seo/schema-builders/clinician-tool";
import { getPublicConsensus } from "@/lib/live/state";
import { resolveOutbound } from "@/lib/commercial/outbound";
import { formatReviewDate, getJob } from "@/domains/tools/clinician-hub/model";
import { CLINICIAN_KEY_COMPARISONS } from "@/lib/seo/programmatic-seo-engine";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { buildLandscape } from "@/domains/landscape/landscape";
import { allAreas, buildAtlas, chooseToolHref } from "@/domains/landscape/atlas";
import { couldReplace, profileCoverage } from "@/domains/landscape/profile";

interface PageProps {
  params: Promise<{ category: string; slug: string }>;
}

// Get category metadata
function getCategoryBySlug(slug: string) {
  return clinicianCategoriesData.categories.find((cat) => cat.slug === slug);
}

// Generate static params for all publishable tools
// Uses taxonomy slugs (e.g., "billing-rcm") not schema slugs (e.g., "billing-rcm-insurance")
export async function generateStaticParams() {
  const tools = await ClinicianToolService.loadClinicianTools();
  return tools.map((tool) => ({
    category: SCHEMA_TO_TAXONOMY_CATEGORY[tool.primary_category] || tool.primary_category,
    slug: tool.slug,
  }));
}

// Generate metadata
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = await ClinicianToolService.getBySlug(slug);

  if (!tool || !isToolPublishable(tool)) {
    return {
      title: "Tool Not Found",
      robots: { index: false, follow: false },
    };
  }

  // Use taxonomy slug for canonical URL
  const canonicalCategorySlug = SCHEMA_TO_TAXONOMY_CATEGORY[tool.primary_category] || tool.primary_category;
  const category = getCategoryBySlug(canonicalCategorySlug);
  // Slashless canonical for consistency with sitemap
  const canonicalUrl = `${siteConfig.url}/tools/for-clinicians/${canonicalCategorySlug}/${slug}`;

  // No year in the title: it changed every January whether or not the
  // record was reviewed. The title keeps the vendor's own price line; the
  // description states the cost engine's figure, as the page does.
  const priceDisplay = tool.pricing?.starting_price_display;
  const kind = getJob(canonicalCategorySlug)?.kind || category?.display_name || "Practice software";
  const title = `${tool.name}: ${kind}${priceDisplay ? `, ${priceDisplay}` : ""}`;
  const descCore = tool.one_liner || tool.short_description || `${tool.name} for mental health clinicians.`;
  const pricing = priceSentence(priceSummaryFor(tool));
  const description = `${descCore}${pricing ? ` ${pricing}` : ""} Who it suits, plans, compliance and alternatives.`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      images: ["/images/og/heypsych.png?v=20261216"],
      title: tool.name,
      description: tool.short_description || tool.one_liner,
      url: canonicalUrl,
      type: "website",
    },
    // Only index publishable tools with sufficient content
    robots: tool.short_description && tool.short_description.length > 50
      ? { index: true, follow: true }
      : { index: false, follow: true },
  };
}

function profileHref(tool: ClinicianToolV4): string {
  return `/tools/for-clinicians/${SCHEMA_TO_TAXONOMY_CATEGORY[tool.primary_category] || tool.primary_category}/${tool.slug}`;
}

const RETIRED = new Set<string>(retiredProducts as string[]);

function titleCase(slug: string): string {
  return slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

export default async function ToolDetailPage({ params }: PageProps) {
  const { category: categorySlug, slug } = await params;
  const tool = await ClinicianToolService.getBySlug(slug);

  // Products retired from the catalogue (2026-10-22) keep their search value.
  // Duplicates go to the live profile and consumer services to their patient
  // page (retired-redirects.json; next.config does the same before rendering);
  // the rest to their category if it still lists tools, else the hub.
  if (!tool && RETIRED.has(slug)) {
    const clinicianTarget = (retiredRedirects.clinician as Record<string, string>)[slug];
    const target = clinicianTarget ? await ClinicianToolService.getBySlug(clinicianTarget) : null;
    if (target && isToolPublishable(target)) permanentRedirect(profileHref(target));
    const patientTarget = (retiredRedirects.patient as Record<string, string>)[slug];
    if (patientTarget) permanentRedirect(`/tools/${patientTarget}`);
    const counts = await ClinicianToolService.getToolCountsByTaxonomy();
    // Old URLs used schema slugs too (measurement-outcomes-dtx/tridiuum-one).
    const taxonomySlug =
      SCHEMA_TO_TAXONOMY_CATEGORY[categorySlug as ClinicianToolV4["primary_category"]] ?? categorySlug;
    permanentRedirect(counts[taxonomySlug] ? `/tools/for-clinicians/${taxonomySlug}` : "/tools/for-clinicians");
  }

  // 404 if tool doesn't exist or isn't publishable
  if (!tool || !isToolPublishable(tool)) {
    notFound();
  }

  // Get canonical taxonomy slug for this tool's category
  const canonicalCategorySlug = SCHEMA_TO_TAXONOMY_CATEGORY[tool.primary_category] || tool.primary_category;

  // CANONICAL URL ENFORCEMENT: Redirect to taxonomy category if accessed via schema slug or secondary category
  // This prevents duplicate content from /billing-rcm-insurance/tool (schema) and /billing-rcm/tool (taxonomy)
  // Permanent: old URLs under a previous category (eleos-health was filed
  // under EHR, qualifacts-iq under clinical decision support) carry search value.
  if (categorySlug !== canonicalCategorySlug) {
    permanentRedirect(`/tools/for-clinicians/${canonicalCategorySlug}/${slug}`);
  }

  const category = getCategoryBySlug(canonicalCategorySlug);
  const categoryLabel =
    getJob(canonicalCategorySlug)?.kind || category?.short_name || category?.display_name || categorySlug;
  const structuredData = buildClinicianToolSchemas(tool, canonicalCategorySlug, categoryLabel);
  const visit = resolveOutbound({
    slug: tool.slug,
    affiliateUrl: tool.affiliate_url,
    websiteUrl: tool.website_url,
    commercial: tool.commercial,
  });

  // Alternatives: the same ranking and filter as /tools/alternatives/[slug].
  const categoryTools = await ClinicianToolService.getByCategory(tool.primary_category);
  const ranked = rankAlternatives(tool, categoryTools).filter((t) => isSensibleAlternative(t, tool));
  const recommendations = getSpecializedRecommendations(tool, ranked, 2);
  const recommended = new Set(recommendations.map((r) => r.tool.slug));
  const alternatives = ranked
    .filter((t) => !recommended.has(t.slug))
    .slice(0, 3)
    .map((t) => ({
      slug: t.slug,
      name: t.name,
      href: profileHref(t),
      oneLiner: t.one_liner || t.short_description || null,
      price: t.pricing?.starting_price_display ?? null,
    }));
  const comparisons = CLINICIAN_KEY_COMPARISONS.filter(({ a, b }) => a === slug || b === slug).map(({ a, b, slug: cmp }) => ({
    slug: cmp,
    label: `${tool.name} vs ${titleCase(a === slug ? b : a)}`,
  }));

  const x = buildClinicianToolExperience(tool, categoryLabel);
  const [consensusAll, { metadataMap, displayMap }, allTools] = await Promise.all([getPublicConsensus(), loadArchitectCatalog(), ClinicianToolService.loadClinicianTools()]);
  const consensus = consensusAll[slug] ?? null;
  const guide = buildGuide(tool, x);

  // Where it sits in the work of a practice: the atlas's needs, the atlas's platform rule.
  const landscape = buildLandscape(metadataMap, displayMap, allTools.map((t) => ({ slug: t.slug, name: t.name, category: t.primary_category })));
  const atlas = buildAtlas(landscape);
  const coverage = profileCoverage(tool);
  const isPlatform = landscape.products[slug]?.isPlatform ?? false;
  const areas = allAreas(atlas);
  const byTool = new Map(allTools.map((t) => [t.slug, t]));
  const replaces: Replaces[] = isPlatform
    ? couldReplace(
        coverage,
        areas,
        (s) => {
          const t = byTool.get(s);
          return t ? { job: SCHEMA_TO_TAXONOMY_CATEGORY[t.primary_category] || t.primary_category, part: t.positioning?.job ?? null } : null;
        },
        slug
      ).map((r) => ({ id: r.id, title: r.title, instead: r.instead.map((s) => ({ name: landscape.products[s].name, href: landscape.products[s].href })) }))
    : [];

  // Practice Architect, choosing a tool for this product's job (the atlas's link for that job when it has one).
  const object = getJob(canonicalCategorySlug)?.object;
  const jobArea = areas.find((a) => a.job && a.job === object);
  const jobHref = (jobArea && chooseToolHref(jobArea)) ?? (object ? `/architect?plan=choose-tool&job=${object}` : "/architect?plan=choose-tool");
  // Practice Architect opens with this product placed in the practice, as a preview of what would change.
  const architectHref = `${jobHref}${jobHref.includes("?") ? "&" : "?"}product=${encodeURIComponent(slug)}`;

  // This product beside its two closest alternatives, in the order the alternatives are listed.
  const nearest = [...recommendations.map((r) => r.tool.slug), ...alternatives.map((a) => a.slug)].filter((s, i, all) => s !== slug && all.indexOf(s) === i).slice(0, 2);
  const compareHref = nearest.length > 0 ? `/tools/compare?tools=${[slug, ...nearest].join(",")}` : null;

  return (
    <>
      {/* Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div className="bg-canvas min-h-screen">
        <ClinicianToolExperience
          tool={x}
          slug={slug}
          category={{ label: categoryLabel, href: `/tools/for-clinicians/${categorySlug}` }}
          categorySlug={categorySlug}
          visit={visit}
          alternatives={alternatives}
          recommendations={recommendations}
          recommendationHref={(s, primary) =>
            `/tools/for-clinicians/${SCHEMA_TO_TAXONOMY_CATEGORY[primary as ClinicianToolV4["primary_category"]] || primary}/${s}`
          }
          comparisons={comparisons}
          guide={guide}
          consensus={consensus}
          coverage={coverage}
          isPlatform={isPlatform}
          replaces={replaces}
          architectHref={architectHref}
          compareHref={compareHref}
          maxProviders={ESTIMATE_MAX_PROVIDERS}
          lastReviewed={formatReviewDate(tool.governance?.last_reviewed ?? null)}
        />
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// The full guide: everything that is not an explorer above.
// ---------------------------------------------------------------------------

function Prose({ children }: { children: React.ReactNode }) {
  return <div className="text-label-secondary max-w-3xl space-y-4 text-[16px] leading-relaxed">{children}</div>;
}

function buildGuide(tool: ClinicianToolV4, x: ReturnType<typeof buildClinicianToolExperience>): GuideChapter[] {
  const chapters: GuideChapter[] = [];
  const about = tool.long_description || tool.short_description;
  const audience = x.audience;

  if (about) {
    chapters.push({
      id: "about",
      title: `About ${tool.name}`,
      teaser: teaserFrom([about]),
      group: "About",
      minutes: readingMinutes(about),
      content: (
        <Prose>
          {about.split(/\n{2,}/).map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </Prose>
      ),
    });
  }

  if (x.capabilities.length > 0) {
    chapters.push({
      id: "features",
      title: "Features the vendor lists",
      teaser: x.capabilities.slice(0, 3).map((g) => g.label).join(" · "),
      group: "About",
      minutes: 1,
      content: (
        <dl className="grid max-w-3xl gap-x-8 gap-y-5 sm:grid-cols-2">
          {x.capabilities.map((g) => (
            <div key={g.id}>
              <dt className="text-label-primary text-[15px] font-semibold">{g.label}</dt>
              <dd className="text-label-secondary mt-1 text-[15px] leading-relaxed">{g.items.join(", ")}</dd>
            </div>
          ))}
        </dl>
      ),
    });
  }

  if (audience.roles.length > 0 || audience.settings.length > 0 || audience.sizes.length > 0) {
    const rows = [
      { label: "Roles", items: audience.roles },
      { label: "Settings", items: audience.settings },
      { label: "Practice size", items: audience.sizes },
    ].filter((r) => r.items.length > 0);
    chapters.push({
      id: "audience",
      title: "Who uses it",
      teaser: teaserFrom([[...audience.roles, ...audience.settings].join(", ")]),
      group: "About",
      minutes: 1,
      content: (
        <dl className="max-w-3xl space-y-4">
          {rows.map((row) => (
            <div key={row.label}>
              <dt className="text-label-primary text-[15px] font-semibold">{row.label}</dt>
              <dd className="text-label-secondary mt-1 text-[15px] leading-relaxed">{row.items.join(", ")}</dd>
            </div>
          ))}
        </dl>
      ),
    });
  }

  const company = tool.company;
  const companyRows = company
    ? [
        { label: "Founded", value: company.founded_year ? String(company.founded_year) : null },
        { label: "Headquarters", value: company.headquarters ?? null },
        { label: "Employees", value: company.employee_count ?? null },
        { label: "Funding", value: [company.funding_total, company.funding_stage].filter(Boolean).join(" · ") || null },
        { label: "Customers", value: company.customer_count ?? null },
        { label: "Investors", value: company.notable_investors?.join(", ") || null },
      ].filter((r): r is { label: string; value: string } => Boolean(r.value))
    : [];
  if (companyRows.length > 0) {
    chapters.push({
      id: "company",
      title: tool.company_name ? `The company: ${tool.company_name}` : "The company",
      teaser: companyRows.slice(0, 2).map((r) => `${r.label}: ${r.value}`).join(" · "),
      group: "About",
      minutes: 1,
      content: (
        <dl className="border-separator divide-y divide-[var(--color-separator)] border-y">
          {companyRows.map((r) => (
            <div key={r.label} className="flex justify-between gap-6 py-3 text-[15px]">
              <dt className="text-label-secondary">{r.label}</dt>
              <dd className="text-label-primary text-right">{r.value}</dd>
            </div>
          ))}
        </dl>
      ),
    });
  }

  const faqs = tool.seo?.faqs ?? [];
  if (faqs.length > 0) {
    chapters.push({
      id: "questions",
      title: "Questions clinicians ask",
      teaser: faqs.slice(0, 2).map((f) => f.q).join(" · "),
      group: "Questions",
      minutes: readingMinutes(faqs.map((f) => `${f.q} ${f.a}`).join(" ")),
      content: (
        <dl className="max-w-3xl space-y-6">
          {faqs.map((faq) => (
            <div key={faq.q}>
              <dt className="text-label-primary text-[17px] font-medium">{faq.q}</dt>
              <dd className="text-label-secondary mt-1.5 text-[16px] leading-relaxed">{faq.a}</dd>
            </div>
          ))}
        </dl>
      ),
    });
  }

  return chapters;
}

// Structured Data - Nuclear SEO Implementation
// Returns 8-12 schemas for maximum SERP feature coverage
// Weekly. Everything this page renders comes from data/ files in the repo, so
// it only changes with a deploy, and a deploy starts a fresh ISR cache anyway.
// Each regeneration re-renders the page and writes it back to the ISR cache
// (billed as Fluid CPU and ISR writes) with identical output; crawlers revisit
// these long-tail pages daily, so a daily interval re-rendered them daily for
// nothing. The week bounds how long a bad render could stick.
export const revalidate = 604800;
