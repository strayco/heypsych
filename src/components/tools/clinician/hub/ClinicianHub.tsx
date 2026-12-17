/**
 * /tools/for-clinicians: practice software organised by the job it does.
 *
 * An opening that says what this is and where else to go (the landscape,
 * Practice Architect), the instrument (job, then kind of practice, then the
 * reviewers' picks with published prices and BAA status), head-to-heads,
 * the way to the whole practice, and every product in the server HTML as an
 * index so nothing depends on the island to be found.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ClinicianHub as HubModel, HubComparison } from "@/domains/tools/clinician-hub/model";
import { formatReviewDate } from "@/domains/tools/clinician-hub/model";
import { Illustration } from "@/components/illustrations/Illustration";
import { Waves } from "@/components/illustrations/Waves";
import { ArchitectBand } from "@/components/care/ArchitectBand";
import { PairList } from "@/components/care/Pairs";
import { jobVisual } from "@/components/care/job-visuals";
import { BUTTON, CONTAINER, TONES } from "@/components/care/tones";
import type { SponsoredPlacement } from "@/lib/commercial/placements";
import { ClinicianShortlist } from "./ClinicianShortlist";

export function ClinicianHub({
  hub,
  comparisons,
  placement,
}: {
  hub: HubModel;
  comparisons: HubComparison[];
  placement: SponsoredPlacement | null;
}) {
  const reviewed = formatReviewDate(hub.lastReviewed);
  const slugByName = Object.fromEntries(hub.jobs.flatMap((j) => j.products.map((p) => [p.name, p.slug] as const)));
  const comparisonGroups = hub.jobs
    .map((job) => ({ job, items: comparisons.filter((c) => c.job === job.slug) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="min-h-screen bg-canvas">
      {/* Opening ----------------------------------------------------------- */}
      <section className="relative isolate overflow-hidden">
        <Waves tone="sage" seed="practice-software" className="absolute right-0 top-0 -z-10 h-[120px] w-full opacity-60 [mask-image:linear-gradient(to_right,transparent,black_45%)] lg:hidden" />
        <div className={`${CONTAINER} pb-10 pt-8 sm:pt-12 lg:pb-14 lg:pt-14`}>
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14">
            <div>
              <h1 className="hp-title hp-rise max-w-[15ch] text-[40px] sm:text-[54px] lg:text-[64px]">Practice software, by the job it does</h1>
              <p className="hp-lede hp-rise mt-5 max-w-[36rem] [animation-delay:60ms]">
                Choose the job and the kind of practice you run. See which products our reviewers point to and why, with each vendor&rsquo;s published price and BAA status.
              </p>
              <div className="hp-rise mt-7 flex flex-wrap gap-3 [animation-delay:120ms]">
                <Link href="/architect?plan=choose-tool" className={BUTTON.primary}>
                  Choose a tool for my practice <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
                <Link href="/practice" className={BUTTON.secondary}>
                  See the whole landscape
                </Link>
              </div>
              <p className="mt-5 text-[13px] leading-relaxed text-label-tertiary">
                {hub.productCount} products across {hub.jobs.length} jobs.{reviewed ? ` Most recent review ${reviewed}.` : ""}
              </p>
            </div>
            <div className="relative hidden aspect-[4/3] overflow-hidden rounded-[30px] bg-teal-50 lg:block">
              <Illustration id="professional-tools" priority className="h-full w-full object-cover" sizes="(min-width: 1024px) 560px, 0px" />
            </div>
          </div>
        </div>
      </section>

      <div className={`${CONTAINER} pb-24`}>
        <ClinicianShortlist jobs={hub.jobs} initialJob={hub.jobs[0]?.slug ?? ""} showJobs placement={placement} />

        {/* Head-to-heads --------------------------------------------------- */}
        {comparisonGroups.length > 0 && (
          <section id="compare" aria-labelledby="compare-title" className="mt-20 scroll-mt-28 sm:mt-24">
            <div className="grid gap-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,2fr)] lg:gap-12">
              <div className="min-w-0">
                <h2 id="compare-title" className="hp-heading text-[28px] sm:text-[34px]">
                  Head-to-heads
                </h2>
                <p className="mt-3 max-w-[22rem] text-[16px] leading-relaxed text-label-secondary">Products that do the same job, side by side: plans, prices, fit and trade-offs.</p>
                <Link href="/tools/compare" className={`${BUTTON.quiet} mt-4`}>
                  Build your own comparison
                </Link>
              </div>
              <div className="min-w-0 space-y-7">
                {comparisonGroups.map(({ job, items }) => {
                  const tone = TONES[jobVisual(job.slug).tone];
                  return (
                    <div key={job.slug}>
                      <h3 className="flex items-center gap-2 text-[14px] font-semibold text-label-secondary">
                        <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${tone.dot}`} />
                        {job.kind}
                      </h3>
                      <div className="mt-3">
                        <PairList pairs={items.map((c) => ({ href: c.href, label: c.label, slugs: slugByName }))} prefetch={false} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        <div className="mt-20 sm:mt-24">
          <ArchitectBand />
        </div>

        {/* Every product, as text ----------------------------------------------- */}
        <section aria-labelledby="index-title" className="mt-20 sm:mt-24">
          <h2 id="index-title" className="hp-heading text-[28px] sm:text-[34px]">
            Everything we cover
          </h2>
          <div className="mt-7 grid grid-cols-1 gap-x-8 gap-y-9 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {hub.jobs.map((job) => {
              const tone = TONES[jobVisual(job.slug).tone];
              return (
                <div key={job.slug}>
                  <h3 className="border-b border-separator pb-2.5 text-[15px] font-semibold">
                    <Link href={`/tools/for-clinicians/${job.slug}`} className="group inline-flex items-center gap-2 text-label-primary hover:text-evergreen-800">
                      <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${tone.dot}`} />
                      {job.kind}
                    </Link>
                  </h3>
                  <ul className="mt-2.5 space-y-1">
                    {[...job.products]
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((p) => (
                        <li key={p.slug}>
                          <Link href={p.href} className="inline-flex min-h-[32px] items-center text-[15px] text-label-secondary hover:text-label-primary hover:underline hover:decoration-separator-opaque hover:underline-offset-4">
                            {p.name}
                          </Link>
                        </li>
                      ))}
                  </ul>
                </div>
              );
            })}
          </div>
          <p className="mt-12 max-w-3xl text-[13px] leading-relaxed text-label-tertiary">
            How this works: who each product suits comes from our reviewers&rsquo; notes on its record; prices and compliance are what the vendor states, with the date we last checked on each profile. Commercial relationships don&rsquo;t affect what is listed or in what order.{" "}
            <Link href="/about/review-methodology" className="underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
              How we review
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
