// SERVER COMPONENT - Comparison Page with Static Generation + SEO
// Enables instant page loads for treatment comparisons (e.g., "Lexapro vs Zoloft")
//
// Features:
// - Static generation via generateStaticParams()
// - ISR with 24-hour revalidation
// - Comparison-specific schema.org (ItemPage with Table)
// - FAQ schema for rich snippets
// - Apple-level visual design matching site aesthetic

import { notFound } from "next/navigation";
import { Metadata } from "next";
import { readFileSync, existsSync, readdirSync } from "fs";
import { join } from "path";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SITE_CONFIG } from "@/lib/seo/config";
import { buildTreatmentIndex, loadTreatment } from "@/lib/comparison/treatment-loader";
import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { TreatmentComparisonView } from "@/components/comparison/TreatmentComparisonView";
import { compareTreatments } from "@/domains/visual/treatment-comparison";

// Types for comparison JSON
interface ComparisonEntity {
  slug: string;
  name: string;
  generic_name?: string;
  drug_class?: string;
}

interface ComparisonRow {
  feature: string;
  entity_a: string;
  entity_b: string;
}

interface ComparisonSection {
  type: string;
  heading: string;
  content?: string;
  items?: string[];
  subsections?: {
    heading: string;
    content?: string;
    items?: string[];
  }[];
  recommendations?: {
    choose: string;
    when: string;
  }[];
}

interface ComparisonFAQ {
  q: string;
  a: string;
}

export interface ComparisonData {
  slug: string;
  type: string;
  name: string;
  title: string;
  description: string;
  metadata: {
    category: string;
    comparison_type: string;
    drug_class?: string;
  };
  entities: {
    entity_a: ComparisonEntity;
    entity_b: ComparisonEntity;
  };
  summary: {
    bottom_line: string;
    winner_for?: Record<string, string>;
  };
  comparison_table: {
    headers: string[];
    rows: ComparisonRow[];
  };
  sections: ComparisonSection[];
  faqs: ComparisonFAQ[];
  related_comparisons?: string[];
  seo: {
    title: string;
    description: string;
    keywords: string[];
  };
  editorial: {
    medicalReviewerIds: string[];
    reviewBoard: string;
    lastReviewed: string;
    lastUpdated: string;
  };
}

// Get comparison data from JSON file
function getComparisonData(slug: string): ComparisonData | null {
  const filePath = join(process.cwd(), "data/treatments/compare", `${slug}.json`);
  
  if (!existsSync(filePath)) {
    return null;
  }
  
  try {
    const content = readFileSync(filePath, "utf-8");
    return JSON.parse(content) as ComparisonData;
  } catch (error) {
    console.error(`Failed to read comparison file: ${slug}`, error);
    return null;
  }
}

// Get all comparison slugs for static generation
function getAllComparisonSlugs(): string[] {
  const comparePath = join(process.cwd(), "data/treatments/compare");
  
  if (!existsSync(comparePath)) {
    return [];
  }
  
  try {
    const files = readdirSync(comparePath);
    return files
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.replace(".json", ""));
  } catch (error) {
    console.error("Failed to read comparison directory", error);
    return [];
  }
}

// Generate static params for all comparisons
export async function generateStaticParams() {
  const slugs = getAllComparisonSlugs();
  console.log(`📦 Generating ${slugs.length} static comparison pages at build time`);
  return slugs.map((slug) => ({ slug }));
}

// Generate SEO metadata
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = getComparisonData(slug);
  
  if (!data) {
    return {
      title: "Treatment Comparison",
      description: "Compare mental health treatments side by side.",
    };
  }
  
  return {
    title: data.seo.title,
    description: data.seo.description,
    keywords: data.seo.keywords.join(", "),
    alternates: {
      canonical: `${SITE_CONFIG.url}/treatments/compare/${slug}`,
    },
    openGraph: {
      images: ["/images/og/heypsych.png?v=20261216"],
      title: data.seo.title,
      description: data.seo.description,
      url: `${SITE_CONFIG.url}/treatments/compare/${slug}`,
      type: "article",
    },
    twitter: {
      images: ["/images/og/heypsych.png?v=20261216"],
      card: "summary_large_image",
      title: data.seo.title,
      description: data.seo.description,
    },
  };
}

// Generate schema.org structured data
function generateSchemas(data: ComparisonData): Record<string, unknown>[] {
  const pageUrl = `${SITE_CONFIG.url}/treatments/compare/${data.slug}`;
  
  // ItemPage schema with comparison table
  const itemPageSchema = {
    "@context": "https://schema.org",
    "@type": "ItemPage",
    "@id": `${pageUrl}#page`,
    name: data.title,
    description: data.description,
    url: pageUrl,
    mainEntity: {
      "@type": "Table",
      about: `Comparison of ${data.entities.entity_a.name} vs ${data.entities.entity_b.name}`,
    },
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: [".bottom-line", ".comparison-table", "h1"],
    },
  };
  
  // MedicalWebPage schema
  const medicalWebPageSchema = {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    "@id": `${pageUrl}#webpage`,
    name: data.title,
    url: pageUrl,
    description: data.description,
    inLanguage: "en-US",
    lastReviewed: data.editorial.lastReviewed,
    dateModified: data.editorial.lastUpdated,
    specialty: "Psychiatry",
    audience: {
      "@type": "MedicalAudience",
      audienceType: "Patient",
    },
  };
  
  // FAQ schema
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${pageUrl}#faq`,
    mainEntity: data.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.a,
      },
    })),
  };
  
  // Breadcrumb schema
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": `${pageUrl}#breadcrumb`,
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: SITE_CONFIG.url,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Treatments",
        item: `${SITE_CONFIG.url}/treatments`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: "Compare",
        item: `${SITE_CONFIG.url}/treatments/compare`,
      },
      {
        "@type": "ListItem",
        position: 4,
        name: data.name,
        item: pageUrl,
      },
    ],
  };
  
  return [itemPageSchema, medicalWebPageSchema, faqSchema, breadcrumbSchema];
}

/** Editorial sections shown as notes. The verdict picks a winner per situation and the cost section quotes unsourced prices, so neither is shown. */
const NOTE_SECTIONS = new Set(["overview", "effectiveness", "side_effects", "drug_interactions", "special_populations", "switching"]);

function month(iso: string | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

/**
 * "prozac-vs-zoloft" → a live comparison of the two records whose brand or
 * generic names match, or null when either is not on HeyPsych. Related
 * written comparisons that do not exist yet then still lead somewhere real.
 */
function relatedLink(slug: string): { href: string; label: string } | null {
  const parts = slug.split("-vs-");
  if (parts.length !== 2) return null;
  const index = buildTreatmentIndex();
  const find = (word: string) =>
    index.find((t) => (t.brandNames ?? []).some((b) => b.toLowerCase() === word) || t.genericName === word || t.slug === word) ??
    index.find((t) => (t.brandNames ?? []).some((b) => b.toLowerCase().split(/\s+/)[0] === word));
  const a = find(parts[0]);
  const b = find(parts[1]);
  if (!a || !b || a.slug === b.slug) return null;
  const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
  return { href: `/treatments/compare?items=${a.slug},${b.slug}`, label: `${cap(parts[0])} vs ${cap(parts[1])}` };
}

// Main page component
export default async function ComparisonPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = getComparisonData(slug);

  if (!data) {
    notFound();
  }

  const schemas = generateSchemas(data);
  const records = (await Promise.all([data.entities.entity_a.slug, data.entities.entity_b.slug].map((s) => loadTreatment(s)))).filter((r): r is TreatmentV3 => r !== null);
  const model = records.length === 2 ? compareTreatments(records) : null;
  const notes = data.sections.filter((s) => NOTE_SECTIONS.has(s.type));
  const related = (data.related_comparisons ?? []).map(relatedLink).filter((r): r is { href: string; label: string } => r !== null);
  const updated = month(data.editorial?.lastUpdated);

  return (
    <>
      {/* Schema.org JSON-LD */}
      {schemas.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <div className="bg-canvas" itemScope itemType="https://schema.org/MedicalWebPage">
        <header className="mx-auto max-w-[1320px] px-5 pb-8 pt-6 sm:px-8 sm:pt-8">
          <Breadcrumbs trail={[{ label: "Treatment", href: "/treatments" }, { label: "Compare", href: "/treatments/compare" }]} current={data.name} />
          <h1 itemProp="name headline" className="hp-title mt-6 max-w-[24ch]">
            {data.name}
          </h1>
          <p className="mt-3 text-[18px] text-label-secondary">
            {[data.entities.entity_a, data.entities.entity_b].map((e) => `${e.name} (${e.generic_name ?? e.slug})`).join(" and ")}
            {data.metadata.drug_class ? `, both ${data.metadata.drug_class}s` : ""}
          </p>
          <p itemProp="abstract" className="bottom-line hp-lede mt-5 max-w-[48rem] text-label-primary">
            {data.summary.bottom_line}
          </p>
          <p className="mt-4 text-[13.5px] text-label-tertiary">
            Written comparison{updated ? ` · updated ${updated}` : ""} · the table below is built from each treatment’s record
          </p>
        </header>

        <div className="mx-auto max-w-[1320px] px-5 pb-16 sm:px-8">
          {model && <TreatmentComparisonView model={model} />}

          {notes.length > 0 && (
            <section aria-labelledby="notes" className="mt-16 border-t border-separator pt-10">
              <h2 id="notes" className="hp-heading">
                Notes from the written comparison
              </h2>
              <div className="mt-6 grid gap-x-14 gap-y-10 lg:grid-cols-2">
                {notes.map((section) => (
                  <div key={section.type}>
                    <h3 data-heading="sans" className="hp-subheading">
                      {section.heading.startsWith(`${data.name}:`) ? section.heading.slice(data.name.length + 1).trim() : section.heading}
                    </h3>
                    {section.content && <p className="hp-reading mt-2 text-label-secondary">{section.content}</p>}
                    {section.items && (
                      <ul className="mt-2 space-y-1.5">
                        {section.items.map((item) => (
                          <li key={item} className="text-[16px] leading-relaxed text-label-secondary">
                            {item}
                          </li>
                        ))}
                      </ul>
                    )}
                    {section.subsections?.map((sub) => (
                      <div key={sub.heading} className="mt-4">
                        <p className="text-[15px] font-semibold text-label-primary">{sub.heading}</p>
                        {sub.content && <p className="mt-1 text-[16px] leading-relaxed text-label-secondary">{sub.content}</p>}
                        {sub.items && (
                          <ul className="mt-1 space-y-1">
                            {sub.items.map((item) => (
                              <li key={item} className="text-[15.5px] leading-relaxed text-label-secondary">
                                {item}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          )}

          {data.faqs?.length > 0 && (
            <section aria-labelledby="faqs" className="mt-16 border-t border-separator pt-10">
              <h2 id="faqs" className="hp-heading">
                Questions people ask
              </h2>
              <div className="mt-6 grid max-w-[54rem] gap-6">
                {data.faqs.map((faq) => (
                  <div key={faq.q}>
                    <h3 data-heading="sans" className="hp-subheading">
                      {faq.q}
                    </h3>
                    <p className="faq-answer mt-1.5 text-[16px] leading-relaxed text-label-secondary">{faq.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section aria-labelledby="more" className="mt-16 border-t border-separator pt-8">
            <h2 id="more" className="hp-subheading">
              Go further
            </h2>
            <ul className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
              {[data.entities.entity_a, data.entities.entity_b].map((e) => (
                <li key={e.slug}>
                  <Link href={`/treatments/${e.slug}`} className="group inline-flex min-h-11 items-center gap-1.5 text-[15.5px] font-semibold text-evergreen-700 hover:text-evergreen-900">
                    {e.name} in full <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
              {related.map((r) => (
                <li key={r.href}>
                  <Link href={r.href} className="group inline-flex min-h-11 items-center gap-1.5 text-[15.5px] font-semibold text-evergreen-700 hover:text-evergreen-900">
                    {r.label} <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-[14px] text-label-tertiary">Educational information, not a diagnosis or medical advice. Starting, stopping or switching a medicine is done with your prescriber.</p>
          </section>
        </div>
      </div>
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

// Allow dynamic slugs not in generateStaticParams
export const dynamicParams = true;
