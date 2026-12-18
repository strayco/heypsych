/**
 * /tools/for-clinicians/<job>: one kind of practice software, in the
 * catalog's pattern. What the software does in one line, the list (by kind
 * of practice and price model), the platforms that also do this work, the
 * written head-to-heads, and the other kinds, as links.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { HubComparison, JobDefinition, JobView } from "@/domains/tools/clinician-hub/model";
import type { CatalogRow } from "@/domains/landscape/catalog";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { CatalogList } from "@/components/catalog/CatalogList";
import { SponsoredCard } from "@/components/commercial/SponsoredCard";
import type { SponsoredPlacement } from "@/lib/commercial/placements";

const quiet =
  "inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700";

export function JobPage({
  job,
  rows,
  practices,
  otherJobs,
  comparisons,
  placement,
  needHref,
  architectHref,
  reviewed,
}: {
  job: JobView;
  rows: CatalogRow[];
  practices: { id: string; label: string }[];
  otherJobs: Pick<JobDefinition, "slug" | "name" | "kind">[];
  comparisons: HubComparison[];
  placement: SponsoredPlacement | null;
  /** The need in the technology landscape this kind of software serves. */
  needHref: string | null;
  /** Practice Architect, choosing a tool for this job. */
  architectHref: string;
  reviewed: string | null;
}) {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1320px] px-4 pb-24 pt-8 sm:px-8 sm:pt-12">
        <Breadcrumbs trail={[{ label: "Practice", href: "/practice" }, { label: "All practice software", href: "/tools/for-clinicians" }]} current={job.kind} />
        <div className="mt-5 grid gap-x-12 gap-y-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div>
            <h1 className="hp-title">{job.kind}</h1>
            <p className="hp-lede mt-3 max-w-[44rem]">{job.line}</p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {needHref && (
              <Link href={needHref} className={quiet}>
                See this work in the landscape
              </Link>
            )}
            <Link href={architectHref} className={quiet}>
              Plan it in Practice Architect
            </Link>
          </div>
        </div>

        <div className="mt-8">
          <CatalogList rows={rows} needs={[]} practices={practices} kinds={[{ slug: job.slug, kind: job.kind }]} fixedKind={job.slug} firstRows={6} />
        </div>

        {job.alsoIn.length > 0 && (
          <section aria-labelledby="also-title" className="mt-14">
            <h2 id="also-title" className="hp-heading">
              Also built into
            </h2>
            <p className="mt-2 max-w-[44rem] text-[15.5px] leading-relaxed text-label-secondary">Filed under another kind of software, but their records say they do this work too.</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {job.alsoIn.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={p.href}
                    prefetch={false}
                    className="inline-flex min-h-[44px] items-center rounded-full bg-white px-4 font-display text-[17px] font-semibold text-label-primary ring-1 ring-separator transition-shadow hover:shadow-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {p.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {comparisons.length > 0 && (
          <section aria-labelledby="compare-title" id="compare" className="mt-14 scroll-mt-24">
            <h2 id="compare-title" className="hp-heading">
              Written head-to-heads
            </h2>
            <ul className="mt-3 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
              {comparisons.map((c) => (
                <li key={c.slug}>
                  <Link href={c.href} prefetch={false} className="inline-flex min-h-[44px] items-center text-[15px] text-label-secondary hover:text-label-primary hover:underline hover:underline-offset-4">
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {placement && (
          <div className="mt-14">
            <SponsoredCard placement={placement} source={`clinician-${job.slug}`} />
          </div>
        )}

        <nav aria-labelledby="other-title" className="mt-16 border-t border-separator pt-8">
          <h2 id="other-title" data-heading="sans" className="hp-subheading">
            Other kinds of practice software
          </h2>
          <ul className="mt-2 flex flex-wrap gap-x-6">
            {otherJobs.map((j) => (
              <li key={j.slug}>
                <Link href={`/tools/for-clinicians/${j.slug}`} prefetch={false} className="inline-flex min-h-[44px] items-center text-[15px] text-label-secondary hover:text-label-primary hover:underline hover:underline-offset-4">
                  {j.kind}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/tools/for-clinicians" className={quiet}>
                All practice software <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </li>
          </ul>
          <p className="mt-6 max-w-3xl text-[13.5px] leading-relaxed text-label-tertiary">
            Products our reviewers positioned for more kinds of practice come first, then A–Z. Who each product suits comes from our reviewers’ notes; prices are what each vendor publishes, priced by the same engine as Practice Architect.{reviewed ? ` Most recent review ${reviewed}.` : ""} Commercial relationships don’t affect what is listed or in what order.
          </p>
        </nav>
      </div>
    </div>
  );
}
