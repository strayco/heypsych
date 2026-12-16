/**
 * Alternatives Page Template
 *
 * Comprehensive alternatives guide for switching from a specific product.
 * High buyer intent - user is actively looking for replacements.
 *
 * URL: /tools/alternatives/[product-slug]
 */

import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { siteConfig } from "@/lib/config/site";
import { ClinicianToolService, type ClinicianToolV4 } from "@/lib/tools/clinician-tool-service";
import { SCHEMA_TO_TAXONOMY_CATEGORY } from "@/lib/schemas/clinician-tool-v4";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ProductMonogram } from "@/components/catalog/ProductChip";
import { ArchitectBand } from "@/components/care/ArchitectBand";
import { BUTTON, CONTAINER } from "@/components/care/tones";
import {
  getSpecializedRecommendations,
  isSensibleAlternative,
  rankAlternatives,
} from "@/lib/tools/alternatives";

interface PageProps {
  params: Promise<{ slug: string }>;
}

// Generate static params
export async function generateStaticParams() {
  const tools = await ClinicianToolService.loadClinicianTools();
  return tools.map((tool) => ({ slug: tool.slug }));
}

// Generate metadata
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = await ClinicianToolService.getBySlug(slug);

  if (!tool) {
    return { title: "Alternatives" };
  }

  // Check if there are enough alternatives to be useful
  const categoryTools = await ClinicianToolService.getByCategory(tool.primary_category);
  // Same filter as the page body, so the title's count matches what is listed.
  const alternativeCount = categoryTools.filter((t) => isSensibleAlternative(t, tool)).length;
  const hasSubstantiveContent = alternativeCount >= 3;

  // CTR-optimized title: includes count and target audience
  const title = alternativeCount > 0
    ? `${alternativeCount} ${tool.name} Alternatives for Therapists & Practices (2026)`
    : `${tool.name} Alternatives (2026) | Top ${tool.name} Competitors`;
  const description = `Looking for ${tool.name} alternatives? Compare ${alternativeCount} top ${tool.name} competitors for mental health practices. See pricing, features, and find the best fit for your practice.`;

  return {
    title,
    description,
    keywords: [
      `${tool.name} alternatives`,
      `${tool.name} competitors`,
      `products like ${tool.name}`,
      `${tool.name} replacement`,
      `switch from ${tool.name}`,
      `better than ${tool.name}`,
    ],
    alternates: {
      canonical: `${siteConfig.url}/tools/alternatives/${slug}`,
    },
    openGraph: {
      images: ["/images/og/heypsych.png?v=20261216"],
      title,
      description,
      url: `${siteConfig.url}/tools/alternatives/${slug}`,
      type: "website",
    },
    // Noindex pages with fewer than 3 alternatives (thin content)
    robots: hasSubstantiveContent ? undefined : { index: false, follow: true },
  };
}

// Get category display name
function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    "ehr-practice-management": "EHR & Practice Management",
    "ai-scribe-documentation": "AI Scribe & Documentation",
    "billing-rcm": "Billing & RCM",
    "telehealth-communication": "Telehealth",
    "provider-networks": "Provider Networks",
    "measurement-dtx": "Measurement & DTx",
  };
  return labels[category] || category.replace(/-/g, " ");
}

// Migration complexity estimate
function getMigrationComplexity(tool: ClinicianToolV4): {
  level: "easy" | "moderate" | "complex";
  timeEstimate: string;
  keySteps: string[];
} {
  if (tool.primary_category === "ehr-practice-management") {
    return {
      level: "complex",
      timeEstimate: "2-4 weeks",
      keySteps: [
        "Export all patient data (demographics, notes, documents)",
        "Set up new system and import data",
        "Run both systems in parallel for 1-2 weeks",
        "Train staff and notify patients of portal changes",
      ],
    };
  }

  if (tool.primary_category.includes("billing")) {
    return {
      level: "moderate",
      timeEstimate: "1-2 weeks",
      keySteps: [
        "Export claims history and outstanding AR",
        "Set up new billing system with fee schedules",
        "Configure clearinghouse connection",
        "Keep old system access for 90+ days for AR follow-up",
      ],
    };
  }

  if (tool.primary_category === "provider-network-virtual-care") {
    return {
      level: "moderate",
      timeEstimate: "2-4 months",
      keySteps: [
        "Review contract terms and notice period",
        "Begin direct insurance credentialing (60-120 days)",
        "Set up your own billing solution",
        "Transfer eligible patients to your practice",
      ],
    };
  }

  // AI scribes, telehealth, and other tools
  return {
    level: "easy",
    timeEstimate: "1-3 days",
    keySteps: [
      "Export any saved templates or settings",
      "Set up new tool and configure preferences",
      "Test with a few sessions before going fully live",
      "Cancel old subscription",
    ],
  };
}

export default async function AlternativesPage({ params }: PageProps) {
  const { slug } = await params;
  const tool = await ClinicianToolService.getBySlug(slug);

  if (!tool) {
    notFound();
  }

  // Get all tools in the same category
  const categoryTools = await ClinicianToolService.getByCategory(tool.primary_category);

  // Ranked by fit with the tool being replaced. Specialist products (Osmind
  // for ketamine and TMS clinics) only appear for practices in their niche.
  const alternatives = rankAlternatives(tool, categoryTools).filter((t) =>
    isSensibleAlternative(t, tool)
  );

  const topAlternatives = alternatives.slice(0, 3);
  const otherAlternatives = alternatives.slice(3, 9);

  const categoryLabel = getCategoryLabel(tool.primary_category);

  // Get specialized recommendations with concrete reasons
  const specializedRecs = getSpecializedRecommendations(tool, alternatives);

  // Get migration complexity for the migration guide section
  const migrationComplexity = getMigrationComplexity(tool);

  // Structured data
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${tool.name} Alternatives`,
    description: `Top alternatives to ${tool.name} for mental health practices`,
    numberOfItems: alternatives.length,
    itemListElement: topAlternatives.map((alt, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "SoftwareApplication",
        name: alt.name,
        applicationCategory: "HealthApplication",
        url: `${siteConfig.url}/tools/for-clinicians/${SCHEMA_TO_TAXONOMY_CATEGORY[alt.primary_category] || alt.primary_category}/${alt.slug}/`,
      },
    })),
  };

  const toolHref = `/tools/for-clinicians/${SCHEMA_TO_TAXONOMY_CATEGORY[tool.primary_category] || tool.primary_category}/${slug}`;
  const hrefFor = (alt: ClinicianToolV4) =>
    `/tools/for-clinicians/${SCHEMA_TO_TAXONOMY_CATEGORY[alt.primary_category] || alt.primary_category}/${alt.slug}`;
  const nav = [
    topAlternatives.length > 0 ? { id: "top", label: "Top picks" } : null,
    specializedRecs.length > 0 ? { id: "by-need", label: "By need" } : null,
    { id: "migration-guide", label: "How to switch" },
    otherAlternatives.length > 0 ? { id: "more", label: "More options" } : null,
  ].filter((n): n is { id: string; label: string } => Boolean(n));
  const COMPLEXITY_TONE = {
    easy: "bg-botanical-50",
    moderate: "bg-caution-50",
    complex: "bg-terracotta-50",
  } as const;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div className="bg-canvas min-h-screen">
        {/* Opening */}
        <header className={`${CONTAINER} pb-10 pt-8 sm:pb-12 sm:pt-12`}>
          <Link href={toolHref} className="inline-flex min-h-[32px] items-center gap-1.5 text-[14px] font-medium text-evergreen-700 hover:underline">
            <ArrowLeft aria-hidden className="h-4 w-4" /> {tool.name}
          </Link>
          <div className="mt-6 flex items-center gap-3.5">
            <ProductMonogram slug={tool.slug} name={tool.name} size={52} />
            <p className="text-[14.5px] font-medium text-label-secondary">{categoryLabel}</p>
          </div>
          <h1 className="hp-title mt-4 max-w-[20ch] text-[42px] sm:text-[56px] lg:text-[64px]">{tool.name} alternatives</h1>
          <p className="mt-4 max-w-[46rem] text-[19px] leading-snug text-label-primary sm:text-[21px]">
            {alternatives.length > 0
              ? `${alternatives.length} ${alternatives.length === 1 ? "option" : "options"} for practices switching from ${tool.name}, ranked by how closely they fit what it's used for.`
              : `We don't list a close alternative to ${tool.name} yet.`}
          </p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {tool.pricing?.starting_price_display && (
              <li className="rounded-full bg-white px-3 py-1 text-[13px] text-label-secondary ring-1 ring-separator">
                {tool.name} from {tool.pricing.starting_price_display.replace(/^from\s+/i, "")}
              </li>
            )}
            <li className={`rounded-full px-3 py-1 text-[13px] text-label-primary ${COMPLEXITY_TONE[migrationComplexity.level]}`}>
              Switching: {migrationComplexity.level} · {migrationComplexity.timeEstimate}
            </li>
          </ul>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/architect?plan=choose-tool" className={BUTTON.primary}>
              Compare options in Practice Architect <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
            <Link href={`/tools/compare?tools=${slug}`} className={BUTTON.secondary}>
              Compare side by side
            </Link>
          </div>
        </header>

        {nav.length > 1 && (
          <nav aria-label="On this page" className="sticky top-[68px] z-20 border-y border-separator bg-canvas/95 backdrop-blur">
            <ul className={`${CONTAINER} flex gap-1 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>
              {nav.map((item) => (
                <li key={item.id} className="shrink-0">
                  <a href={`#${item.id}`} className="flex min-h-[40px] items-center rounded-full px-3.5 text-[14px] font-medium text-label-secondary hover:bg-fill-quaternary hover:text-label-primary">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className={CONTAINER}>
          {/* Top Alternatives */}
          {topAlternatives.length > 0 && (
            <AltSection id="top" title={`Top ${tool.name} alternatives`} intro="The closest fits: same job, shared kinds of practice, and the most complete records.">
              <ol className="grid gap-3 md:grid-cols-3">
                {topAlternatives.map((alt, idx) => (
                  <li key={alt.slug} className={`flex flex-col rounded-[24px] p-6 ${idx === 0 ? "bg-botanical-50" : "bg-white ring-1 ring-separator"}`}>
                    <div className="flex items-center justify-between">
                      <ProductMonogram slug={alt.slug} name={alt.name} size={44} />
                      <span className="hp-heading text-[28px] tabular-nums text-label-tertiary">
                        <span className="sr-only">Ranked </span>#{idx + 1}
                      </span>
                    </div>
                    <h3 className="mt-4 text-[19px] font-semibold text-label-primary">{alt.name}</h3>
                    <p className="mt-2 line-clamp-3 text-[15px] leading-snug text-label-secondary">{alt.short_description || alt.one_liner}</p>
                    <p className="mt-3 text-[14px]">
                      {alt.pricing?.starting_price_display ? (
                        <>
                          <span className="text-label-tertiary">From </span>
                          <span className="font-semibold text-label-primary">{alt.pricing.starting_price_display}</span>
                        </>
                      ) : (
                        <span className="font-semibold text-label-primary">{alt.pricing?.quote_required ? "Price by quote" : "Price not published"}</span>
                      )}
                    </p>
                    <div className="mt-auto flex gap-2 pt-5">
                      <Link href={hrefFor(alt)} className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-evergreen-700 px-3 text-center text-[14px] font-semibold text-white hover:bg-evergreen-800">
                        View profile
                      </Link>
                      <Link href={`/tools/compare?tools=${slug},${alt.slug}`} className="inline-flex min-h-[44px] items-center rounded-full bg-surface px-4 text-[14px] font-medium text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary">
                        Compare
                      </Link>
                    </div>
                  </li>
                ))}
              </ol>
            </AltSection>
          )}

          {/* Specialized Recommendations */}
          {specializedRecs.length > 0 && (
            <AltSection id="by-need" title="The best alternative for your practice" intro="Different practices need different things. Our reviewers' picks for each:">
              <div className="grid gap-3 sm:grid-cols-2">
                {specializedRecs.map((rec) => (
                  <Link
                    key={rec.label}
                    href={hrefFor(rec.tool)}
                    className="group flex gap-4 rounded-[22px] bg-white p-5 ring-1 ring-separator transition-shadow hover:shadow-elevated"
                  >
                    <ProductMonogram slug={rec.tool.slug} name={rec.tool.name} size={42} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-3">
                        <span className="hp-eyebrow text-botanical-800">{rec.label}</span>
                        {rec.tool.pricing?.starting_price_display && <span className="max-w-[50%] text-right text-[13.5px] font-medium text-label-secondary">{rec.tool.pricing.starting_price_display}</span>}
                      </span>
                      <span className="mt-1 block text-[18px] font-semibold text-label-primary group-hover:text-evergreen-800">{rec.tool.name}</span>
                      <span className="mt-1.5 block text-[15px] leading-snug text-label-secondary">{rec.reason}</span>
                      <span className="mt-1.5 block text-[13px] text-label-tertiary">{rec.description}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </AltSection>
          )}

          <div className="py-4">
            <ArchitectBand
              title={`Replacing ${tool.name}?`}
              text="Practice Architect compares the options for the work it does in your practice, alongside everything else you use, so you can see what each would replace and cost."
              href={`/architect?utm_source=alternative&utm_medium=cta`}
            />
          </div>

          {/* Migration Guide */}
          <AltSection id="migration-guide" title={`How to switch from ${tool.name}`} intro="A rough timeline and the steps that matter.">
            <div className="grid gap-3 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
              <div className={`rounded-[24px] p-6 ${COMPLEXITY_TONE[migrationComplexity.level]}`}>
                <p className="text-[13px] text-label-tertiary">Switching effort</p>
                <p className="hp-heading mt-1 text-[32px] capitalize">{migrationComplexity.level}</p>
                <p className="mt-1 text-[15px] text-label-secondary">About {migrationComplexity.timeEstimate}</p>
              </div>
              <ol className="space-y-4 rounded-[24px] bg-white p-6 ring-1 ring-separator">
                {migrationComplexity.keySteps.map((step, idx) => (
                  <li key={idx} className="flex gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-evergreen-50 text-[13px] font-semibold tabular-nums text-evergreen-800">{idx + 1}</span>
                    <span className="pt-0.5 text-[15px] leading-snug text-label-primary">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
            <ul className="mt-3 grid gap-3 sm:grid-cols-3">
              {[
                { title: "Export first", body: "Export your data before canceling. You may lose access right away." },
                { title: "Check the contract", body: "Read the cancellation terms and notice period to avoid fees." },
                { title: "Tell your team", body: "Make sure staff know about the switch and have time to train." },
              ].map((tip) => (
                <li key={tip.title} className="rounded-[20px] bg-ivory p-5">
                  <p className="text-[15px] font-semibold text-label-primary">{tip.title}</p>
                  <p className="mt-1 text-[14px] leading-snug text-label-secondary">{tip.body}</p>
                </li>
              ))}
            </ul>
          </AltSection>

          {/* Other Alternatives */}
          {otherAlternatives.length > 0 && (
            <AltSection id="more" title={`More ${tool.name} alternatives`}>
              <ul className="grid overflow-hidden rounded-[24px] bg-white ring-1 ring-separator lg:grid-cols-2">
                {otherAlternatives.map((alt) => (
                  <li key={alt.slug} className="border-t border-separator first:border-t-0 lg:odd:border-r lg:[&:nth-child(2)]:border-t-0">
                    <Link href={hrefFor(alt)} className="group flex min-h-[72px] items-center gap-4 px-4 py-4 sm:px-5">
                      <ProductMonogram slug={alt.slug} name={alt.name} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] font-semibold text-label-primary group-hover:text-evergreen-800">{alt.name}</span>
                        {(alt.one_liner || alt.short_description) && <span className="line-clamp-1 text-[14px] text-label-secondary">{alt.one_liner || alt.short_description}</span>}
                      </span>
                      <span className="hidden shrink-0 text-right text-[13.5px] font-medium text-label-primary sm:block">
                        {alt.pricing?.starting_price_display ?? (alt.pricing?.quote_required ? "By quote" : "Price not published")}
                      </span>
                      <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                    </Link>
                  </li>
                ))}
              </ul>
            </AltSection>
          )}

          {/* Why Switch */}
          <AltSection id="why" title={`Why practices look beyond ${tool.name}`}>
            <ul className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
              {[
                { title: "Price", body: "A plan that fits your budget, especially as the practice grows." },
                { title: "Features", body: `Something ${tool.name} doesn't do, or doesn't do well for you.` },
                { title: "Fit", body: "Software built for your kind of practice and the way you work." },
                { title: "Integrations", body: "Better connections with the tools you already use." },
              ].map((r) => (
                <li key={r.title} className="border-t border-separator pt-4">
                  <p className="text-[16px] font-semibold text-label-primary">{r.title}</p>
                  <p className="mt-1 text-[15px] leading-snug text-label-secondary">{r.body}</p>
                </li>
              ))}
            </ul>
          </AltSection>

          {/* Related Links */}
          <nav aria-label="Related" className="mb-16 flex flex-wrap gap-x-6 gap-y-2 border-t border-separator pt-6 text-[15px]">
            <Link href={toolHref} className={BUTTON.quiet}>
              {tool.name} profile <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
            <Link href={`/tools/compare?tools=${slug}`} className="inline-flex min-h-[40px] items-center text-label-secondary hover:text-label-primary">
              Compare tools
            </Link>
            <Link href={`/tools/for-clinicians/${SCHEMA_TO_TAXONOMY_CATEGORY[tool.primary_category] || tool.primary_category}`} className="inline-flex min-h-[40px] items-center text-label-secondary hover:text-label-primary">
              All {categoryLabel}
            </Link>
          </nav>
        </div>
      </div>
    </>
  );
}

function AltSection({ id, title, intro, children }: { id: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-[136px] py-12 sm:py-16">
      <h2 id={`${id}-title`} className="hp-heading text-[28px] sm:text-[34px]">
        {title}
      </h2>
      {intro && <p className="mt-2.5 max-w-[42rem] text-[16px] leading-relaxed text-label-secondary">{intro}</p>}
      <div className="mt-7">{children}</div>
    </section>
  );
}

// Weekly. Everything this page renders comes from data/ files in the repo, so
// it only changes with a deploy, and a deploy starts a fresh ISR cache anyway.
// Each regeneration re-renders the page and writes it back to the ISR cache
// (billed as Fluid CPU and ISR writes) with identical output; crawlers revisit
// these long-tail pages daily, so a daily interval re-rendered them daily for
// nothing. The week bounds how long a bad render could stick.
export const revalidate = 604800;
