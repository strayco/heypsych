/**
 * /tools/for-clinicians: all practice software, as one searchable list.
 *
 * A title and one line, then the list (by need, kind of practice and price
 * model), every product in the server HTML. The landscape explains the work
 * and Practice Architect designs a practice; this page is for finding a
 * product. A sponsored unit, when there is one, sits apart from the list.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { CatalogRow } from "@/domains/landscape/catalog";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { CatalogList, type NeedGroup } from "@/components/catalog/CatalogList";
import { SponsoredCard } from "@/components/commercial/SponsoredCard";
import type { SponsoredPlacement } from "@/lib/commercial/placements";

export function ClinicianHub({
  rows,
  needs,
  practices,
  kinds,
  placement,
  headToHeads,
  reviewed,
}: {
  rows: CatalogRow[];
  needs: NeedGroup[];
  practices: { id: string; label: string }[];
  kinds: { slug: string; kind: string }[];
  placement: SponsoredPlacement | null;
  /** How many written head-to-heads there are. */
  headToHeads: number;
  /** Most recent review date, formatted. */
  reviewed: string | null;
}) {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1320px] px-4 pb-24 pt-8 sm:px-8 sm:pt-12">
        <Breadcrumbs trail={[{ label: "Practice", href: "/practice" }]} current="All practice software" />
        <div className="mt-5 grid gap-x-12 gap-y-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div>
            <h1 className="hp-title">All practice software</h1>
            <p className="hp-lede mt-3 max-w-[44rem]">
              Every product in HeyPsych’s catalog, with its published price and our reviewers’ note on who it suits. Narrow it by the work you need done, your kind of practice or how it is priced.
            </p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <Link href="/practice" className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              The technology landscape
            </Link>
            <Link href="/tools/compare" className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              Compare products{headToHeads > 0 ? ` and ${headToHeads} head-to-heads` : ""}
            </Link>
          </div>
        </div>

        <div className="mt-8">
          <CatalogList rows={rows} needs={needs} practices={practices} kinds={kinds} />
        </div>

        {placement && (
          <div className="mt-14">
            <SponsoredCard placement={placement} source="clinician-hub" />
          </div>
        )}

        <div className="mt-14 flex flex-col gap-4 rounded-[26px] bg-evergreen-800 px-6 py-7 text-white sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="max-w-[40rem] text-[16.5px] leading-relaxed text-white/85">Choosing for a whole practice? Practice Architect shows what each product covers and replaces, and what the setup costs at your headcount.</p>
          <Link
            href="/architect"
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 text-[15.5px] font-semibold text-evergreen-800 hover:bg-botanical-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-evergreen-800"
          >
            Design your practice <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </div>

        <p className="mt-10 max-w-3xl text-[13.5px] leading-relaxed text-label-tertiary">
          Within each kind, products our reviewers positioned for more kinds of practice come first, then A–Z; the first few show until you open the rest or narrow the list. Who each product suits comes from our reviewers’ notes on its record; prices and compliance are what the vendor states, priced by the same engine as Practice Architect.{reviewed ? ` Most recent review ${reviewed}.` : ""} Commercial relationships don’t affect what is listed or in what order.{" "}
          <Link href="/about/review-methodology" className="underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
            How we review
          </Link>
        </p>
      </div>
    </div>
  );
}
