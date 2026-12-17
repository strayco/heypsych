/**
 * Shared body of the need pages (/tools/anxiety-stress, …,
 * /tools/find-support): the catalog pattern, a few options from each kind of
 * help first, everything on request. Each route file is a two-line wrapper.
 */

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteConfig } from "@/lib/config/site";
import { getNeed, pickOrder, type NeedId } from "@/domains/patient-tools/finder/model";
import { careNeed } from "@/domains/patient-tools/needs";
import { formatReviewDate } from "@/domains/tools/clinician-hub/model";
import { loadPatientFinder } from "@/lib/tools/patient-finder-data";
import { loadUrgentLines } from "@/components/care/urgent";
import { CatalogPage } from "@/components/patient-tools/CatalogPage";
import { catalogBody } from "./catalog";

export async function needMetadata(id: NeedId): Promise<Metadata> {
  const need = getNeed(id);
  if (!need) return {};
  const { apps } = await loadPatientFinder(null);
  const count = apps.filter((a) => a.needs.includes(id)).length;
  const url = `${siteConfig.url}${need.href}`;
  const description = `${need.line} ${count} options compared on cost, privacy and research.`;
  return {
    title: need.title,
    description,
    alternates: { canonical: url },
    openGraph: { images: ["/images/og/heypsych.png?v=20261216"], title: need.title, description, url, type: "website" },
  };
}

export async function NeedPage({ id }: { id: NeedId }) {
  const need = getNeed(id);
  if (!need) notFound();
  const [data, urgent] = await Promise.all([loadPatientFinder(id), loadUrgentLines()]);
  const { apps, groups, comparisons, others } = catalogBody(data, (a) => a.needs.includes(id), need.href);
  const label = careNeed(id)?.label ?? need.label;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: need.title,
    url: `${siteConfig.url}${need.href}`,
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
        { "@type": "ListItem", position: 2, name: "Apps and online care", item: `${siteConfig.url}/tools` },
        { "@type": "ListItem", position: 3, name: need.label, item: `${siteConfig.url}${need.href}` },
      ],
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: apps.length,
      itemListElement: [...apps].sort(pickOrder).slice(0, 30).map((a, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: a.name,
        url: `${siteConfig.url}${a.href}`,
      })),
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <CatalogPage
        title={need.title}
        line={need.line}
        crumb={label}
        apps={apps}
        groups={groups}
        comparisons={comparisons}
        others={others}
        urgent={urgent}
        placement={data.placement}
        showNeeds={false}
        reviewed={formatReviewDate(data.lastReviewed)}
      />
    </>
  );
}
