// /practice: the mental health technology landscape.
//
// The work of a practice in four domains, a few needs each, one need open at
// a time (src/app/practice/_components/AtlasExplorer.tsx), built from the
// same catalog, capability map and cost engine as Practice Architect
// (src/domains/landscape/). A compact index of every need and product closes
// the page, so readers and search engines get the whole landscape as text.

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, SlidersHorizontal } from "lucide-react";
import { siteConfig } from "@/lib/config/site";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { buildLandscape } from "@/domains/landscape/landscape";
import { allAreas, buildAtlas } from "@/domains/landscape/atlas";
import { buildAtlasPage } from "@/domains/landscape/atlas-view";
import { getJob, jobSlugFor } from "@/domains/tools/clinician-hub/model";
import { ProductFinder, type FinderProduct } from "@/components/catalog/ProductFinder";
import { AtlasExplorer } from "./_components/AtlasExplorer";

const canonicalUrl = `${siteConfig.url}/practice`;
const title = "The mental health technology landscape";
const description =
  "The software a mental health practice runs on, from the first inquiry to getting paid: what each kind does, which products do it, and their published prices.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: canonicalUrl },
  openGraph: { images: ["/images/og/heypsych.png?v=20261216"], title, description, url: canonicalUrl, type: "website" },
};

export const revalidate = 3600;

export default async function PracticeLandscapePage() {
  // The same software Practice Architect offers, and the rest of the catalog for the other routes.
  const [{ metadataMap, displayMap }, tools] = await Promise.all([loadArchitectCatalog(), ClinicianToolService.loadClinicianTools()]);
  const landscape = buildLandscape(metadataMap, displayMap, tools.map((t) => ({ slug: t.slug, name: t.name, category: t.primary_category })));
  const atlas = buildAtlas(landscape);
  const model = buildAtlasPage(atlas);

  const finder: FinderProduct[] = tools
    .map((t) => {
      const job = jobSlugFor(t);
      return { slug: t.slug, name: t.name, href: `/tools/for-clinicians/${job}/${t.slug}`, kind: getJob(job)?.kind ?? "Practice software" };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  const inLandscape = Object.values(landscape.products).sort((a, b) => a.name.localeCompare(b.name));

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: canonicalUrl,
    isPartOf: { "@type": "WebSite", name: siteConfig.name, url: siteConfig.url },
    hasPart: allAreas(atlas).map((a) => ({ "@type": "WebPageElement", name: a.title, description: a.summary, url: `${canonicalUrl}#${a.id}` })),
    mainEntity: {
      "@type": "ItemList",
      name: "Practice software in the landscape",
      itemListElement: inLandscape.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, url: `${siteConfig.url}${p.href}` })),
    },
  };

  return (
    <div className="bg-canvas">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <div className="mx-auto max-w-[1320px] px-4 pb-24 pt-8 sm:px-8 sm:pt-12 lg:pt-14">
        <header className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-end">
          <div>
            <h1 className="hp-title hp-rise max-w-[20ch]">The mental health technology landscape</h1>
            <p className="hp-lede hp-rise mt-4 max-w-[44rem] [animation-delay:60ms]">{description}</p>
          </div>
          <div className="hp-rise flex flex-col gap-3 [animation-delay:120ms]">
            <Link
              href="/architect"
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full bg-evergreen-800 px-6 py-3 text-[16px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              <SlidersHorizontal aria-hidden className="h-[18px] w-[18px]" /> Design your practice
            </Link>
            <ProductFinder products={finder} />
          </div>
        </header>

        <div className="mt-10 sm:mt-12">
          <AtlasExplorer model={model} />
        </div>

        {/* Every need and product, as text --------------------------------------------------- */}
        <nav aria-labelledby="index-title" className="mt-20 border-t border-separator pt-10 sm:mt-24">
          <h2 id="index-title" className="hp-heading">
            Every need and product
          </h2>
          <div className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2 xl:grid-cols-4">
            {model.domains.map((d) => (
              <div key={d.id}>
                <h3 className="hp-subheading">{d.title}</h3>
                <ul className="mt-2 flex flex-wrap gap-x-4 sm:block sm:space-y-0.5">
                  {d.needs.map((n) => (
                    <li key={n.id}>
                      <a href={`#${n.id}`} className="inline-flex min-h-[44px] items-center text-[15px] text-label-secondary hover:text-label-primary hover:underline hover:underline-offset-4 sm:min-h-[32px]">
                        {n.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <h3 className="hp-subheading mt-9">Products in the landscape</h3>
          <ul className="mt-2 flex max-w-[72rem] flex-wrap gap-x-4 text-[15px] text-label-secondary">
            {inLandscape.map((p) => (
              <li key={p.slug}>
                <Link href={p.href} prefetch={false} className="inline-flex min-h-[44px] items-center whitespace-nowrap hover:text-label-primary hover:underline hover:underline-offset-4 sm:min-h-[32px]">
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px] text-label-tertiary">
            <span>From HeyPsych’s reviewed catalog of practice software. No vendor pays to appear or rank here.</span>
            <Link href="/tools/for-clinicians" className="inline-flex min-h-[44px] items-center gap-1 font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              All practice software <ArrowRight aria-hidden className="h-3.5 w-3.5" />
            </Link>
            <Link href="/about/review-methodology" className="inline-flex min-h-[44px] items-center underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
              How we review
            </Link>
          </p>
        </nav>
      </div>
    </div>
  );
}
