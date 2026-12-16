// src/app/explore/page.tsx
// Explore: the landscape of mental health practice, organized by the work it
// takes, built from HeyPsych's capability map and catalog.

import type { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/lib/config/site";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { buildLandscape } from "@/domains/landscape/landscape";
import { LandscapeView } from "./_components/LandscapeView";

const canonicalUrl = `${siteConfig.url}/explore`;
const title = "The mental health practice landscape: the work, and what does it";
const description =
  "Every part of running a mental health practice, from being found to getting paid, and the software, platforms, networks and insurers that do each part. Built from HeyPsych's reviewed catalog, priced at one clinician.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: canonicalUrl },
  openGraph: { images: ["/images/og/heypsych.png"], title, description, url: canonicalUrl, type: "website" },
};

export const revalidate = 3600;

export default async function ExplorePage() {
  // The same software Practice Architect offers, and the rest of the catalog for the other ways in.
  const [{ metadataMap, displayMap }, tools] = await Promise.all([loadArchitectCatalog(), ClinicianToolService.loadClinicianTools()]);
  const landscape = buildLandscape(
    metadataMap,
    displayMap,
    tools.map((t) => ({ slug: t.slug, name: t.name, category: t.primary_category }))
  );
  const routes = landscape.domains.flatMap((d) => d.routes);
  const routed = routes.reduce((n, r) => n + r.products.length, 0);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: canonicalUrl,
    isPartOf: { "@type": "WebSite", name: siteConfig.name, url: siteConfig.url },
    hasPart: landscape.domains.map((d) => ({ "@type": "WebPageElement", name: d.title, description: d.summary, url: `${canonicalUrl}#${d.id}` })),
    mainEntity: {
      "@type": "ItemList",
      name: "Platforms that run most of a mental health practice",
      itemListElement: landscape.platforms.map((slug, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: landscape.products[slug].name,
        url: `${siteConfig.url}${landscape.products[slug].href}`,
      })),
    },
  };

  return (
    <main className="bg-canvas">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <div className="mx-auto max-w-[1200px] px-5 pb-24 pt-12 sm:px-8 lg:pt-20">
        <p className="text-[12px] font-semibold uppercase tracking-[0.09em] text-label-tertiary">Explore</p>
        <h1 className="mt-3 max-w-[52rem] font-display text-[42px] leading-[1.04] tracking-[-0.02em] text-label-primary sm:text-[58px]">
          The work of running a mental health practice, and what does it
        </h1>
        <p className="mt-6 max-w-[44rem] text-[18px] leading-relaxed text-label-secondary">
          {landscape.counts.areas} areas of work in six parts, from being found to getting paid. Under each: the products in HeyPsych’s catalog that do it ({landscape.counts.products} mapped by what they do, and {routed} insurance networks, insurers and education providers), with the platforms that run most of a practice counted once.
        </p>
        <p className="mt-3 text-[13.5px] text-label-tertiary">
          From HeyPsych’s catalog of practice software (<Link href="/about/review-methodology" className="underline decoration-separator underline-offset-4 hover:text-label-secondary">how we review</Link>). Nothing on this page is a paid placement.
        </p>
        <LandscapeView landscape={landscape} />
      </div>
    </main>
  );
}
