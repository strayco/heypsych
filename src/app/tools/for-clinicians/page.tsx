// /tools/for-clinicians: all practice software, one searchable list
// (src/domains/landscape/catalog.ts). The technology landscape (/practice)
// explains the work; this page finds a product.

import type { Metadata } from "next";
import { siteConfig } from "@/lib/config/site";
import { ClinicianHub } from "@/components/tools/clinician/hub/ClinicianHub";
import { loadClinicianHub } from "@/lib/tools/clinician-hub-data";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { catalogRows } from "@/domains/landscape/catalog";
import { catalogFilters } from "@/domains/landscape/catalog-filters";
import { formatReviewDate } from "@/domains/tools/clinician-hub/model";

const canonicalUrl = `${siteConfig.url}/tools/for-clinicians`;
const title = "All practice software for mental health practices";
const description =
  "Every EHR, AI note tool, billing service, insurance network, directory, telehealth and outcome-measurement product HeyPsych covers, with published prices, BAA status and our reviewers' notes on who each suits.";

export const metadata: Metadata = {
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

export const revalidate = 86400;

export default async function ForCliniciansPage() {
  const [{ hub, comparisons, placement }, tools] = await Promise.all([loadClinicianHub(), ClinicianToolService.loadClinicianTools()]);
  const rows = catalogRows(tools);
  const { needs, practices, kinds } = catalogFilters(rows);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: canonicalUrl,
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
        { "@type": "ListItem", position: 2, name: "All practice software", item: canonicalUrl },
      ],
    },
    hasPart: hub.jobs.map((job) => ({
      "@type": "CollectionPage",
      name: job.kind,
      url: `${siteConfig.url}/tools/for-clinicians/${job.slug}`,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <ClinicianHub rows={rows} needs={needs} practices={practices} kinds={kinds} placement={placement} headToHeads={comparisons.length} reviewed={formatReviewDate(hub.lastReviewed)} />
    </>
  );
}
