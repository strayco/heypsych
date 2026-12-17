// /tools/compare: compare two to four practice products on request
// (?tools=a,b,c&need=records), leading with where their records differ, plus
// the written head-to-heads. The bare page is indexed; a selection is not
// (the canonical stays the bare page).

import type { Metadata } from "next";
import Link from "next/link";
import { siteConfig } from "@/lib/config/site";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { getAllPublishableCurated } from "@/lib/tools/curated-comparisons";
import { CLINICIAN_JOBS, jobSlugFor, sameJobComparisons } from "@/domains/tools/clinician-hub/model";
import { COMPARE_MAX_CLINICIANS, compareFacts, needDefs } from "@/domains/landscape/compare";
import { CompareView } from "@/components/catalog/CompareView";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";

const canonicalUrl = `${siteConfig.url}/tools/compare`;
const title = "Compare practice software";
const description =
  "Put two to four EHRs, AI note tools, billing services or telehealth products side by side: what each costs at your headcount, who it suits, and the work each one's record lists.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: canonicalUrl },
  openGraph: { images: ["/images/og/heypsych.png?v=20261216"], title, description, url: canonicalUrl, type: "website" },
};

export const revalidate = 86400;

export default async function ComparePage() {
  const [tools, curated] = await Promise.all([ClinicianToolService.loadClinicianTools(), getAllPublishableCurated()]);
  const kinds = new Set(CLINICIAN_JOBS.map((j) => j.slug));
  const facts = tools
    .filter((t) => kinds.has(jobSlugFor(t)))
    .map(compareFacts)
    .sort((a, b) => a.name.localeCompare(b.name));
  const heads = sameJobComparisons(curated, tools);

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1320px] px-4 pb-24 pt-8 sm:px-8 sm:pt-12">
        <Breadcrumbs trail={[{ label: "Practice", href: "/practice" }, { label: "All practice software", href: "/tools/for-clinicians" }]} current="Compare" />
        <h1 className="hp-title mt-5">Compare practice software</h1>
        <p className="hp-lede mt-3 max-w-[44rem]">{description}</p>

        <div className="mt-8">
          <CompareView facts={facts} needs={needDefs()} maxClinicians={COMPARE_MAX_CLINICIANS} />
        </div>

        {heads.length > 0 && (
          <section aria-labelledby="heads-title" className="mt-20 border-t border-separator pt-10">
            <h2 id="heads-title" className="hp-heading">
              Written head-to-heads
            </h2>
            <p className="mt-2 max-w-[44rem] text-[15.5px] leading-relaxed text-label-secondary">Our reviewers’ bottom line on products that do the same job, with the details that decide it.</p>
            <div className="mt-6 space-y-7">
              {CLINICIAN_JOBS.map((j) => ({ j, items: heads.filter((h) => h.job === j.slug) }))
                .filter((g) => g.items.length > 0)
                .map(({ j, items }) => (
                  <div key={j.slug}>
                    <h3 className="hp-subheading">{j.kind}</h3>
                    <ul className="mt-1.5 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((h) => (
                        <li key={h.slug}>
                          <Link href={h.href} prefetch={false} className="inline-flex min-h-[44px] items-center text-[15px] text-label-secondary hover:text-label-primary hover:underline hover:underline-offset-4">
                            {h.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
