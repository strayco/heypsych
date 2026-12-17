/**
 * A product's place in the work of a practice: the four stages from /explore,
 * each area marked as done fully, in part, or not listed in the product's
 * record. What it does fully is what a practice would not need another tool
 * for; what is not listed is where it would. Every area opens on /explore.
 */

import Link from "next/link";
import { ArrowRight, Check, Minus } from "lucide-react";
import type { StageId } from "@/domains/landscape/atlas";
import type { ProductCoverage } from "./coverage";

const STAGE_TONE: Record<StageId, { ground: string; ink: string; icon: string }> = {
  access: { ground: "bg-botanical-50", ink: "text-botanical-800", icon: "text-botanical-700" },
  care: { ground: "bg-mist-50", ink: "text-mist-700", icon: "text-mist-600" },
  paid: { ground: "bg-terracotta-50", ink: "text-terracotta-700", icon: "text-terracotta-600" },
  run: { ground: "bg-teal-50", ink: "text-teal-800", icon: "text-teal-700" },
};

const STATE = { full: "does it fully", part: "in part or as an add-on", none: "not listed in its record" } as const;

export function CoverageMap({ coverage, name }: { coverage: ProductCoverage; name: string }) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-label-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-white shadow-subtle ring-1 ring-separator">
            <Check className="h-3 w-3 text-evergreen-700" strokeWidth={3} />
          </span>
          Does it fully
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-5 w-5 rounded-md border border-dashed border-label-tertiary" />
          In part, or as an add-on
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Minus aria-hidden className="h-4 w-4 text-label-tertiary" />
          Not listed
        </span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {coverage.stages.map((stage) => {
          const tone = STAGE_TONE[stage.id];
          return (
            <section key={stage.id} aria-label={`${stage.title}: what ${name} does`} className={`rounded-[22px] p-3 sm:p-5 ${tone.ground}`}>
              <h3 data-heading="sans" className={`px-1 text-[13.5px] font-semibold leading-snug sm:px-0 sm:text-[14.5px] ${tone.ink}`}>
                {stage.title}
              </h3>
              <ul className="mt-3 space-y-1.5">
                {stage.areas.map((a) => (
                  <li key={a.id}>
                    <Link
                      href={`/practice#${a.id}`}
                      prefetch={false}
                      className={`group flex min-h-[36px] items-center gap-2 rounded-[12px] px-2 py-1.5 text-[13px] leading-snug transition-colors sm:px-2.5 sm:text-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        a.level === "full"
                          ? "bg-white font-medium text-label-primary shadow-subtle ring-1 ring-black/[0.04] hover:ring-separator-opaque"
                          : a.level === "part"
                            ? "border border-dashed border-label-tertiary/70 text-label-primary hover:bg-white/60"
                            : "text-label-secondary hover:bg-white/50"
                      }`}
                    >
                      {a.level === "full" ? (
                        <Check aria-hidden className={`h-3.5 w-3.5 shrink-0 ${tone.icon}`} strokeWidth={3} />
                      ) : a.level === "part" ? (
                        <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-full border-[1.5px] border-dashed border-label-tertiary" />
                      ) : (
                        <Minus aria-hidden className="h-3.5 w-3.5 shrink-0 text-label-tertiary" />
                      )}
                      <span>{a.title}</span>
                      <span className="sr-only">: {STATE[a.level]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[13px] text-label-tertiary">
        <span>From the capabilities in HeyPsych&rsquo;s catalog record for {name}; not listed means the record doesn&rsquo;t say, not that it can&rsquo;t.</span>
        <Link href="/practice" className="inline-flex min-h-[36px] items-center gap-1.5 text-[14px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
          See it in the landscape <ArrowRight aria-hidden className="h-4 w-4" />
        </Link>
      </p>
    </div>
  );
}
