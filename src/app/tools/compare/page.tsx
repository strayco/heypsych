// /tools/compare — compare any two or three clinician products (?tools=a,b),
// plus the curated head-to-heads. Not indexed with a selection; the bare page is.

import type { Metadata } from "next";
import { PairList } from "@/components/care/Pairs";
import { jobVisual } from "@/components/care/job-visuals";
import { TONES } from "@/components/care/tones";
import { siteConfig } from "@/lib/config/site";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { getAllPublishableCurated } from "@/lib/tools/curated-comparisons";
import { resolveOutbound } from "@/lib/commercial/outbound";
import { buildClinicianToolExperience } from "@/domains/tools/clinician-experience/model";
import { CLINICIAN_JOBS, formatReviewDate, jobSlugFor, sameJobComparisons, toHubProduct } from "@/domains/tools/clinician-hub/model";
import { CompareBuilder, type BuilderProduct } from "@/components/tools/clinician/compare/CompareBuilder";
import { PageIntro } from "@/components/brand/PageIntro";

const canonicalUrl = `${siteConfig.url}/tools/compare`;
const title = "Compare practice software side by side";
const description =
  "Line up any two or three EHRs, AI note tools, billing services, networks or telehealth apps: price, trial, who each suits, features and compliance.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: canonicalUrl },
  openGraph: { images: ["/images/og/heypsych.png?v=20261216"], title, description, url: canonicalUrl, type: "website" },
};

export const revalidate = 86400;

const STATE = { yes: "Yes", no: "No", unknown: "Not stated", na: "Not applicable" } as const;

export default async function ComparePage() {
  const [tools, curated] = await Promise.all([ClinicianToolService.loadClinicianTools(), getAllPublishableCurated()]);
  const order = new Map(CLINICIAN_JOBS.map((j, i) => [j.slug, i]));
  const kind = new Map(CLINICIAN_JOBS.map((j) => [j.slug, j.kind]));
  const groupOrder: string[] = [];

  const products: BuilderProduct[] = tools
    .filter((t) => kind.has(jobSlugFor(t)))
    .map((t) => {
      const x = buildClinicianToolExperience(t);
      const hp = toHubProduct(t);
      // Security is covered by the compliance rows.
      const caps = x.capabilities.filter((g) => g.id !== "security");
      for (const g of caps) if (!groupOrder.includes(g.label)) groupOrder.push(g.label);
      return {
        slug: t.slug,
        name: t.name,
        job: jobSlugFor(t),
        jobKind: kind.get(jobSlugFor(t))!,
        href: hp.href,
        price: x.pricing.display ?? (x.pricing.quoteRequired ? "By quote" : "Not published"),
        trial: x.pricing.trialDays > 0 ? `${x.pricing.trialDays}-day trial` : x.pricing.freeTier ? "Free plan" : "None stated",
        suits: hp.fit.map((f) => f.label),
        groups: Object.fromEntries(caps.map((g) => [g.label, g.items])),
        compliance: Object.fromEntries(
          x.compliance.map((c) => [c.label, `${STATE[c.state]}${c.detail ? ` (${c.detail})` : ""}`])
        ),
        epcs: x.epcs ? x.epcs.headline : null,
        reviewed: formatReviewDate(t.governance?.last_reviewed ?? null),
        visit: resolveOutbound({ slug: t.slug, affiliateUrl: t.affiliate_url, websiteUrl: t.website_url, commercial: t.commercial }),
      };
    })
    .sort((a, b) => (order.get(a.job)! - order.get(b.job)!) || a.name.localeCompare(b.name));

  const heads = sameJobComparisons(curated, tools);
  const slugByName = Object.fromEntries(tools.map((t) => [t.name, t.slug] as const));

  return (
    <div className="bg-canvas min-h-screen">
      <PageIntro
        title={title}
        description="Pick two or three. Everything shown comes from each product's record, with our reviewers' notes on who it suits."
        parent={{ label: "Practice software", href: "/tools/for-clinicians" }}
        object="clinician"
      />
      <div className="mx-auto max-w-[1320px] px-5 pb-24 sm:px-8">
        <CompareBuilder products={products} groupOrder={groupOrder} />

        {heads.length > 0 && (
          <section aria-labelledby="heads-title" className="mt-20 sm:mt-24">
            <div className="grid gap-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,2fr)] lg:gap-12">
              <div className="min-w-0">
                <h2 id="heads-title" className="hp-heading text-[28px] sm:text-[34px]">
                  Our head-to-heads
                </h2>
                <p className="mt-3 max-w-[22rem] text-[16px] leading-relaxed text-label-secondary">Written comparisons with a bottom line and the details that decide it.</p>
              </div>
              <div className="min-w-0 space-y-7">
                {CLINICIAN_JOBS.map((j) => ({ j, items: heads.filter((h) => h.job === j.slug) }))
                  .filter((g) => g.items.length)
                  .map(({ j, items }) => (
                    <div key={j.slug}>
                      <h3 className="flex items-center gap-2 text-[14px] font-semibold text-label-secondary">
                        <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${TONES[jobVisual(j.slug).tone].dot}`} />
                        {j.kind}
                      </h3>
                      <div className="mt-3">
                        <PairList pairs={items.map((h) => ({ href: h.href, label: h.label, slugs: slugByName }))} />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
