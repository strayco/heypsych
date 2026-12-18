/**
 * A need page in Apps and online care (/tools/sleep, /tools/online-therapy,
 * …), the catalog pattern (docs/active/PRODUCT.md §3): a few options that fit
 * the need first, a few from each kind of help, in an order the page states;
 * then everything on request; then what to check, side-by-side comparisons
 * and other needs. Urgent help sits above the options, because no app is the
 * answer to a crisis. A sponsored unit, if one ever runs, stays apart from
 * the options and is labelled.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { Waves } from "@/components/illustrations/Waves";
import { SponsoredCard } from "@/components/commercial/SponsoredCard";
import { PairList } from "@/components/care/Pairs";
import { UrgentLine } from "@/components/care/UrgentHelp";
import { CONTAINER } from "@/components/care/tones";
import type { UrgentLines } from "@/domains/patient-support/urgent-lines";
import { pickOrderNote, type FinderApp, type PayId } from "@/domains/patient-tools/finder/model";
import type { SponsoredPlacement } from "@/lib/commercial/placements";
import { AppSearch } from "./shelves/AppSearch";
import { SavedTray } from "./shelves/SavedTray";
import { OptionGroups, type OptionGroup } from "./OptionGroups";
import { AllOptions } from "./AllOptions";

export interface CatalogLink {
  label: string;
  href: string;
}

export function CatalogPage({
  title,
  line,
  crumb,
  apps,
  groups,
  checklist,
  comparisons,
  others,
  urgent,
  placement,
  hidePay,
  showNeeds,
  forNeed = false,
  reviewed,
}: {
  title: string;
  line: string;
  /** The page's short name in the breadcrumb. */
  crumb: string;
  /** Every option in scope, in `pickOrder`. */
  apps: FinderApp[];
  /** The few to start with. */
  groups: OptionGroup[];
  checklist?: string[];
  comparisons: { href: string; label: string; slugs: Record<string, string> }[];
  /** Other needs and kinds of help, as quiet links. */
  others: CatalogLink[];
  urgent: UrgentLines;
  placement: SponsoredPlacement | null;
  hidePay?: PayId;
  showNeeds?: boolean;
  /** A need's own page: options made mainly for it come first. */
  forNeed?: boolean;
  reviewed: string | null;
}) {
  return (
    <div className="min-h-screen bg-canvas">
      <section className="relative isolate z-20">
        <Waves tone="mist" seed={title} className="absolute right-0 top-0 -z-10 h-[112px] w-full opacity-60 sm:h-[220px] sm:w-[52%] sm:opacity-90 [mask-image:linear-gradient(to_right,transparent,black_45%)]" />
        <div className={`${CONTAINER} pb-8 pt-6 sm:pb-10 sm:pt-8`}>
          <Breadcrumbs
            trail={[
              { label: "Find care", href: "/find-support" },
              { label: "Apps and online care", href: "/tools" },
            ]}
            current={crumb}
          />
          <h1 className="hp-title mt-5 max-w-[22ch] sm:mt-6">{title}</h1>
          <p className="hp-lede mt-4 max-w-[44rem]">{line}</p>
          <div className="mt-7 max-w-[44rem]">
            <AppSearch apps={apps} placeholder={`Search ${apps.length} options by name or word`} />
          </div>
        </div>
      </section>

      <div className={`${CONTAINER} pb-24`}>
        <UrgentLine lines={urgent} />

        <section aria-labelledby="start-title" className="mt-12 sm:mt-14">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
            <h2 id="start-title" className="hp-heading">
              Places to start
            </h2>
            <p className="text-[14px] text-label-tertiary">
              {apps.length} {apps.length === 1 ? "option" : "options"} in all
            </p>
          </div>
          <div className="mt-6">
            <OptionGroups groups={groups} idPrefix="start" />
          </div>
          <p className="mt-6 max-w-[48rem] text-[13.5px] leading-relaxed text-label-tertiary">
            {pickOrderNote(forNeed ? "need" : "kind")}
            {reviewed ? ` Records last reviewed ${reviewed}.` : ""}
          </p>
        </section>

        {placement && (
          <div className="mt-12">
            <SponsoredCard placement={placement} source="need-page" />
          </div>
        )}

        <div className="mt-12">
          <AllOptions apps={apps} label="Every option" hidePay={hidePay} showNeeds={showNeeds} />
        </div>

        {checklist && checklist.length > 0 && (
          <section aria-labelledby="checklist-title" className="mt-16 grid gap-6 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,1fr)] lg:gap-12">
            <h2 id="checklist-title" className="hp-heading">
              Before you choose
            </h2>
            <ul className="divide-y divide-separator border-y border-separator">
              {checklist.map((item) => (
                <li key={item} className="py-3.5 text-[16px] leading-relaxed text-label-primary">
                  {item}
                </li>
              ))}
            </ul>
          </section>
        )}

        {comparisons.length > 0 && (
          <section aria-labelledby="compare-title" className="mt-16 grid gap-6 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,1fr)] lg:gap-12">
            <div>
              <h2 id="compare-title" className="hp-heading">
                Side by side
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">Two options compared on the same facts. Or save any two with the heart and compare them.</p>
            </div>
            <PairList pairs={comparisons} />
          </section>
        )}

        {others.length > 0 && (
          <nav aria-labelledby="others-title" className="mt-16 grid gap-6 lg:grid-cols-[minmax(0,0.42fr)_minmax(0,1fr)] lg:gap-12">
            <h2 id="others-title" className="hp-heading">
              Something else
            </h2>
            <ul className="grid gap-x-10 sm:grid-cols-2">
              {others.map((o) => (
                <li key={o.href} className="border-t border-separator">
                  <Link href={o.href} className="group flex min-h-[52px] items-center justify-between gap-3 py-2 text-[16px] font-medium text-label-primary hover:text-evergreen-800 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    {o.label}
                    <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700 motion-reduce:transition-none" />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <p className="mt-16 max-w-3xl border-t border-separator pt-6 text-[13px] leading-relaxed text-label-tertiary">
          Educational information, not a diagnosis or a recommendation. Every fact here comes from each product&rsquo;s record; check prices and coverage with the service before you sign up. What you save stays on this device.
        </p>
      </div>
      <SavedTray />
    </div>
  );
}
