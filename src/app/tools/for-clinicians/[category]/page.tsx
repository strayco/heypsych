// /tools/for-clinicians/<job> — one job of the clinician hub (a taxonomy
// category with published products). Categories with no products, and schema
// slugs, redirect; see next.config.ts.

import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { siteConfig } from "@/lib/config/site";
import { categoryHubPath } from "@/lib/tools/category-hub-slug";
import { JobPage } from "@/components/tools/clinician/hub/JobPage";
import { liveJobSlugs, loadJobView } from "@/lib/tools/clinician-hub-data";
import { CLINICIAN_JOBS, formatReviewDate, getJob } from "@/domains/tools/clinician-hub/model";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { catalogRows } from "@/domains/landscape/catalog";
import { catalogFilters } from "@/domains/landscape/catalog-filters";
import { ATLAS_STAGES, chooseToolHref } from "@/domains/landscape/atlas";
import { jobVisual } from "@/components/care/job-visuals";

interface CategoryPageProps {
  params: Promise<{ category: string }>;
}

export const revalidate = 86400;

export async function generateStaticParams() {
  return (await liveJobSlugs()).map((category) => ({ category }));
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { category } = await params;
  const data = await loadJobView(category);
  if (!data) return { title: "Not found", robots: { index: false, follow: true } };

  const { job } = data;
  const canonicalUrl = `${siteConfig.url}/tools/for-clinicians/${job.slug}`;
  const title = `${job.kind} for mental health practices`;
  const description = `${job.line} ${job.products.length} products, with published prices and our reviewers' notes on which practices each suits.`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      images: ["/images/og/heypsych.png?v=20261216"],
      title,
      description,
      url: canonicalUrl,
      type: "website",
    },
  };
}

export default async function CategoryHubPage({ params }: CategoryPageProps) {
  const { category } = await params;

  const data = await loadJobView(category);
  if (!data) {
    // A schema slug (billing-rcm-insurance) → its taxonomy page; a known job
    // or category with nothing published → the hub; anything else 404s.
    const hubPath = categoryHubPath(category);
    if (hubPath && hubPath !== `/tools/for-clinicians/${category}`) permanentRedirect(hubPath);
    if (getJob(category) || hubPath) permanentRedirect("/tools/for-clinicians");
    notFound();
  }

  const { job, comparisons, otherJobs, placement } = data;
  const rows = catalogRows(await ClinicianToolService.loadClinicianTools()).filter((r) => r.job === job.slug);
  const { practices } = catalogFilters(rows);
  const area = ATLAS_STAGES.flatMap((s) => s.areas).find((a) => a.id === jobVisual(job.slug).area);
  const jobArea = ATLAS_STAGES.flatMap((s) => s.areas).find((a) => a.job === job.object);
  const architectHref = (jobArea && chooseToolHref(jobArea)) ?? `/architect?plan=choose-tool&job=${job.object}`;
  const others = CLINICIAN_JOBS.filter((j) => otherJobs.some((o) => o.slug === j.slug)).map(({ slug, name, kind }) => ({ slug, name, kind }));
  const pageUrl = `${siteConfig.url}/tools/for-clinicians/${job.slug}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${job.kind} for mental health practices`,
    url: pageUrl,
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
        { "@type": "ListItem", position: 2, name: "All practice software", item: `${siteConfig.url}/tools/for-clinicians` },
        { "@type": "ListItem", position: 3, name: job.kind, item: pageUrl },
      ],
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: job.products.length,
      itemListElement: job.products.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: p.name,
        url: `${siteConfig.url}${p.href}`,
      })),
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <JobPage
        job={job}
        rows={rows}
        practices={practices}
        otherJobs={others}
        comparisons={comparisons}
        placement={placement}
        needHref={area ? `/practice#${area.id}` : null}
        architectHref={architectHref}
        reviewed={formatReviewDate(job.lastReviewed)}
      />
    </>
  );
}
