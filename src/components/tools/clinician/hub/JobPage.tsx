/**
 * /tools/for-clinicians/<job>: one job, in the hub's system. What the
 * software does in one line, in the job's colour; the shortlist for the
 * visitor's kind of practice; products that also do this job inside a larger
 * system; head-to-heads; the way to the whole practice; and the other jobs.
 */

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { HubComparison, JobDefinition, JobView } from "@/domains/tools/clinician-hub/model";
import { formatReviewDate } from "@/domains/tools/clinician-hub/model";
import { Waves } from "@/components/illustrations/Waves";
import { ProductChip } from "@/components/catalog/ProductChip";
import { ArchitectBand } from "@/components/care/ArchitectBand";
import { PairList } from "@/components/care/Pairs";
import { jobVisual } from "@/components/care/job-visuals";
import { BUTTON, CONTAINER, TONES } from "@/components/care/tones";
import type { SponsoredPlacement } from "@/lib/commercial/placements";
import { ClinicianShortlist } from "./ClinicianShortlist";

export function JobPage({
  job,
  otherJobs,
  comparisons,
  placement,
}: {
  placement: SponsoredPlacement | null;
  job: JobView;
  otherJobs: Pick<JobDefinition, "slug" | "name">[];
  comparisons: HubComparison[];
}) {
  const reviewed = formatReviewDate(job.lastReviewed);
  const visual = jobVisual(job.slug);
  const tone = TONES[visual.tone];
  const Icon = visual.icon;
  const slugByName = Object.fromEntries(job.products.map((p) => [p.name, p.slug] as const));

  return (
    <div className="min-h-screen bg-canvas">
      {/* Opening ------------------------------------------------------------ */}
      <section className="relative isolate overflow-hidden">
        <Waves
          tone={tone.wave}
          seed={job.slug}
          className="absolute right-0 top-0 -z-10 h-[120px] w-full opacity-60 [mask-image:linear-gradient(to_right,transparent,black_45%)] sm:h-[240px] sm:w-[58%] sm:opacity-90"
        />
        <div className={`${CONTAINER} pb-10 pt-8 sm:pb-12 sm:pt-12 lg:pt-14`}>
          <Link
            href="/tools/for-clinicians"
            className="mb-6 inline-flex min-h-[32px] items-center gap-1.5 text-[14px] font-medium text-evergreen-700 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft aria-hidden className="h-4 w-4" /> Practice software
          </Link>
          <div className="flex items-center gap-3">
            <span className={`flex h-11 w-11 items-center justify-center rounded-[14px] ${tone.well} ${tone.icon}`}>
              <Icon aria-hidden className="h-5 w-5" />
            </span>
            <p className="text-[15px] font-medium text-label-secondary">{job.kind}</p>
          </div>
          <h1 className="hp-title mt-4 max-w-[20ch] text-[40px] sm:text-[54px] lg:text-[62px]">{job.name}</h1>
          <p className="hp-lede mt-4 max-w-[40rem]">{job.line}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/architect?plan=choose-tool" className={BUTTON.primary}>
              Compare options for my practice <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
            <Link href={`/practice#${visual.area}`} className={BUTTON.secondary}>
              See this work in the landscape
            </Link>
          </div>
          <p className="mt-5 text-[13px] leading-relaxed text-label-tertiary">
            {job.products.length} {job.products.length === 1 ? "product" : "products"}.{reviewed ? ` Most recent review ${reviewed}.` : ""}
          </p>
        </div>
      </section>

      <div className={`${CONTAINER} pb-24`}>
        <ClinicianShortlist jobs={[job]} initialJob={job.slug} showJobs={false} placement={placement} />

        {job.alsoIn.length > 0 && (
          <section aria-labelledby="also-title" className={`mt-14 rounded-[26px] px-5 py-6 sm:px-7 ${tone.ground}`}>
            <h2 id="also-title" data-heading="sans" className="text-[17px] font-semibold text-label-primary">
              Also built into
            </h2>
            <p className="mt-1 max-w-[42rem] text-[14.5px] text-label-secondary">These are filed under another job, but their records say they do this one too.</p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {job.alsoIn.map((p) => (
                <li key={p.slug} className="min-w-0">
                  <ProductChip slug={p.slug} name={p.name} href={p.href} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {comparisons.length > 0 && (
          <section id="compare" aria-labelledby="compare-title" className="mt-16 scroll-mt-28 sm:mt-20">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,2fr)] lg:gap-12">
              <div className="min-w-0">
                <h2 id="compare-title" className="hp-heading text-[28px] sm:text-[34px]">
                  Head-to-heads
                </h2>
                <p className="mt-3 max-w-[22rem] text-[16px] leading-relaxed text-label-secondary">Two or three of these side by side: plans, prices, fit and trade-offs.</p>
              </div>
              <div className="min-w-0">
                <PairList pairs={comparisons.map((c) => ({ href: c.href, label: c.label, slugs: slugByName }))} prefetch={false} />
              </div>
            </div>
          </section>
        )}

        <div className="mt-16 sm:mt-20">
          <ArchitectBand />
        </div>

        <nav aria-labelledby="other-jobs-title" className="mt-16 sm:mt-20">
          <h2 id="other-jobs-title" className="hp-heading text-[24px] sm:text-[28px]">
            Other jobs in a practice
          </h2>
          <ul className="mt-5 grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {otherJobs.map((j) => {
              const v = jobVisual(j.slug);
              const t = TONES[v.tone];
              const JobIcon = v.icon;
              return (
                <li key={j.slug}>
                  <Link
                    href={`/tools/for-clinicians/${j.slug}`}
                    prefetch={false}
                    className={`group flex min-h-[60px] items-center gap-3 rounded-[18px] px-3.5 py-3 ring-1 ring-transparent transition-shadow ${t.ground} ${t.ring} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent`}
                  >
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] ${t.well} ${t.icon}`}>
                      <JobIcon aria-hidden className="h-[18px] w-[18px]" />
                    </span>
                    <span className="text-[15px] font-medium leading-snug text-label-primary group-hover:text-evergreen-800">{j.name}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
