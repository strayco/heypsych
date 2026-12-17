// src/app/explore/page.tsx
// Explore: the atlas of mental health practice work, built from HeyPsych's
// capability map and catalog. The board is interactive; everything it
// shows is also in the page as text (the platforms and the full index), so
// people and search engines can read it without the board.

import type { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/lib/config/site";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { buildLandscape, LANDSCAPE_DOMAINS } from "@/domains/landscape/landscape";
import { buildAtlas } from "@/domains/landscape/atlas";
import { formatDollars } from "@/domains/practice-economics";
import { AtlasView } from "./_components/AtlasView";

const canonicalUrl = `${siteConfig.url}/practice`;
const title = "The mental health practice landscape";
const description =
  "A living atlas of the work of a mental health practice, from the first inquiry to getting paid, and the software, platforms, networks and insurers that do each part, with published prices.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: canonicalUrl },
  openGraph: { images: ["/images/og/heypsych.png?v=20261216"], title, description, url: canonicalUrl, type: "website" },
};

export const revalidate = 3600;

export default async function ExplorePage() {
  // The same software Practice Architect offers, and the rest of the catalog for the other routes.
  const [{ metadataMap, displayMap }, tools] = await Promise.all([loadArchitectCatalog(), ClinicianToolService.loadClinicianTools()]);
  const landscape = buildLandscape(metadataMap, displayMap, tools.map((t) => ({ slug: t.slug, name: t.name, category: t.primary_category })));
  const atlas = buildAtlas(landscape);
  const areas = atlas.stages.flatMap((s) => s.areas);

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    url: canonicalUrl,
    isPartOf: { "@type": "WebSite", name: siteConfig.name, url: siteConfig.url },
    hasPart: areas.map((a) => ({ "@type": "WebPageElement", name: a.title, description: a.summary, url: `${canonicalUrl}#${a.id}` })),
    mainEntity: {
      "@type": "ItemList",
      name: "Platforms that run most of a mental health practice",
      itemListElement: landscape.platforms.map((slug, i) => ({ "@type": "ListItem", position: i + 1, name: landscape.products[slug].name, url: `${siteConfig.url}${landscape.products[slug].href}` })),
    },
  };

  return (
    <div className="bg-canvas">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <div className="mx-auto max-w-[1320px] px-5 pb-24 pt-10 sm:px-8 lg:pt-14">
        <h1 className="hp-title max-w-[22ch] text-[40px] sm:text-[56px]">The mental health practice landscape</h1>
        <p className="hp-lede mt-4 max-w-[46rem]">
          The work of a practice, from the first inquiry to getting paid, and the {landscape.counts.products} products in HeyPsych’s catalog that do each part. Choose any area to see who does it, what it costs and what to check first.
        </p>

        <AtlasView atlas={atlas} />

        {/* The platforms ------------------------------------------------------------ */}
        <section aria-labelledby="platforms-title" className="mt-20">
          <h2 id="platforms-title" className="hp-title text-[30px] sm:text-[36px]">
            The platforms that run most of a practice
          </h2>
          <p className="mt-3 max-w-[46rem] text-[15.5px] leading-relaxed text-label-secondary">
            Each does some of the work fully in at least three of the four parts a client passes through (starting care, staying in touch, delivering care, getting paid). The bars show how much of each part’s work it does fully, by HeyPsych’s records: a short or empty bar means the records do not list it as done fully, not that the product cannot do it. Prices are the lowest published plan for one clinician, a month; a free plan may still carry payment-processing or other fees.
          </p>
          <p className="mt-4 text-[13px] text-label-tertiary md:hidden">Scroll the table sideways to see every part of the work and the price.</p>
          <div className="mt-2 overflow-x-auto rounded-[24px] border border-separator bg-white md:mt-6">
            <table className="w-full min-w-[640px] text-[14.5px]">
              <thead>
                <tr className="text-left text-[11.5px] uppercase tracking-[0.07em] text-label-tertiary">
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Platform
                  </th>
                  {LANDSCAPE_DOMAINS.map((d) => (
                    <th key={d.id} scope="col" className="w-[6.5rem] px-1 py-3 text-center align-bottom font-semibold leading-tight">
                      {d.title}
                    </th>
                  ))}
                  <th scope="col" className="px-5 py-3 text-right font-semibold">
                    From
                  </th>
                </tr>
              </thead>
              <tbody>
                {landscape.platforms.map((slug) => {
                  const p = landscape.products[slug];
                  return (
                    <tr key={slug} className="border-t border-separator">
                      <th scope="row" className="px-5 py-3 text-left font-medium">
                        <Link href={p.href} className="text-label-primary hover:underline">
                          {p.name}
                        </Link>
                      </th>
                      {LANDSCAPE_DOMAINS.map((d) => {
                        const share = p.share[d.id] ?? 0;
                        const done = Math.round(share * d.capabilities.length);
                        return (
                          <td key={d.id} className="px-1 py-3 text-center">
                            <span role="img" aria-label={`${d.title}: ${done} of ${d.capabilities.length} parts listed as done fully`} className="relative inline-block h-2 w-12 overflow-hidden rounded-full bg-fill-tertiary align-middle">
                              <span className="absolute inset-y-0 left-0 rounded-full bg-evergreen-600" style={{ width: `${Math.round(share * 100)}%` }} />
                            </span>
                          </td>
                        );
                      })}
                      <td className="px-5 py-3 text-right tabular-nums text-label-secondary">{p.monthlyCents !== null ? (p.monthlyCents === 0 ? "Free plan" : `${formatDollars(p.monthlyCents)}/mo`) : p.priceNote === "quote" ? "Quote" : "Not published"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Every area, as text ---------------------------------------------------------- */}
        <section aria-labelledby="index-title" className="mt-20">
          <h2 id="index-title" className="hp-title text-[30px] sm:text-[36px]">
            Every area of the work
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {atlas.stages.map((s) => (
              <details key={s.id} className="group rounded-[22px] border border-separator bg-white px-5 py-4 open:pb-5">
                <summary className="flex cursor-pointer list-none items-center justify-between text-[17px] font-semibold text-label-primary [&::-webkit-details-marker]:hidden">
                  {s.title}
                  <span className="text-[13px] font-normal text-label-tertiary">{s.areas.length} areas</span>
                </summary>
                <dl className="mt-4 space-y-4">
                  {s.areas.map((a) => (
                    <div key={a.id}>
                      <dt className="text-[15px] font-medium text-label-primary">
                        <a href={`#${a.id}`} className="hover:underline">
                          {a.title}
                        </a>
                      </dt>
                      <dd className="mt-0.5 text-[13.5px] leading-relaxed text-label-secondary">
                        {a.summary}{" "}
                        {a.specialists.length > 0 && <>Specialists: {a.specialists.map((slug) => landscape.products[slug].name).join(", ")}. </>}
                        {a.platforms.length > 0 && <>Inside {a.platforms.length} platform{a.platforms.length === 1 ? "" : "s"}. </>}
                        {a.routesResolved.map((r) => `Another way: ${r.name.toLowerCase()}.`).join(" ")}
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
            ))}
          </div>
          <p className="mt-6 text-[13.5px] text-label-tertiary">
            From HeyPsych’s reviewed catalog of practice software (
            <Link href="/about/review-methodology" className="underline decoration-separator underline-offset-4 hover:text-label-secondary">
              how we review
            </Link>
            ). Nothing on this page is a paid placement, and no vendor logos are used without permission.
          </p>
        </section>
      </div>
    </div>
  );
}
