/**
 * Intent pages: /tools/online-therapy, /online-psychiatry, /self-guided,
 * /free-apps, /takes-insurance, /peer-support. The same catalog pattern as
 * the need pages, plus what to check before choosing this kind of help. Each
 * route file is a wrapper.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteConfig } from "@/lib/config/site";
import { getIntent, matchesIntent, type IntentId } from "@/domains/patient-tools/shelves/model";
import { careNeed } from "@/domains/patient-tools/needs";
import { formatReviewDate } from "@/domains/tools/clinician-hub/model";
import { loadPatientFinder } from "@/lib/tools/patient-finder-data";
import { loadUrgentLines } from "@/components/care/urgent";
import { CatalogPage } from "@/components/patient-tools/CatalogPage";
import { catalogBody } from "./catalog";

export async function intentMetadata(id: IntentId): Promise<Metadata> {
  const intent = getIntent(id);
  if (!intent) return {};
  const { apps } = await loadPatientFinder(null);
  const count = apps.filter((a) => matchesIntent(a, intent)).length;
  const url = `${siteConfig.url}${intent.href}`;
  const description = `${intent.description} ${count} options.`;
  return {
    title: intent.title,
    description,
    alternates: { canonical: url },
    openGraph: { images: ["/images/og/heypsych.png?v=20261216"], title: intent.title, description, url, type: "website" },
  };
}

export async function IntentPage({ id }: { id: IntentId }) {
  const intent = getIntent(id);
  if (!intent) notFound();
  const [data, urgent] = await Promise.all([loadPatientFinder(null), loadUrgentLines()]);
  const { apps, groups, comparisons, others } = catalogBody(data, (a) => matchesIntent(a, intent), intent.href);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: intent.title,
    url: `${siteConfig.url}${intent.href}`,
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
        { "@type": "ListItem", position: 2, name: "Apps and online care", item: `${siteConfig.url}/tools` },
        { "@type": "ListItem", position: 3, name: intent.label, item: `${siteConfig.url}${intent.href}` },
      ],
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: apps.length,
      itemListElement: apps.slice(0, 30).map((a, i) => ({ "@type": "ListItem", position: i + 1, name: a.name, url: `${siteConfig.url}${a.href}` })),
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <CatalogPage
        title={intent.title}
        line={intent.description}
        crumb={careNeed(id)?.label ?? intent.label}
        apps={apps}
        groups={groups}
        checklist={intent.checklist}
        comparisons={comparisons}
        others={others}
        urgent={urgent}
        placement={data.placement}
        hidePay={intent.pay}
        reviewed={formatReviewDate(data.lastReviewed)}
      />
    </>
  );
}
