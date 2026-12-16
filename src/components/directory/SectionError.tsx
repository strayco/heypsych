"use client";

/**
 * The error state for a reference section (conditions, treatments,
 * resources): what happened in plain words, a way to try again, ways onward
 * and the crisis line, with the same signpost as the not-found page.
 */

import Link from "next/link";
import { Phone, RotateCcw } from "lucide-react";
import { Illustration } from "@/components/illustrations/Illustration";

export function SectionError({ what, hubHref, hubLabel, reset }: { what: string; hubHref: string; hubLabel: string; reset: () => void }) {
  return (
    <div className="bg-canvas">
      <div className="mx-auto grid max-w-[1320px] items-center gap-8 px-5 pb-20 pt-8 sm:px-8 sm:pt-14 lg:grid-cols-12 lg:gap-14">
        <div className="overflow-hidden rounded-[30px] bg-sky-50 lg:order-last lg:col-span-5">
          <Illustration id="not-found" className="h-[160px] w-full object-cover object-[50%_60%] sm:h-[240px] lg:h-[360px]" sizes="(min-width: 1024px) 34vw, 100vw" />
        </div>
        <div className="lg:col-span-7">
          <h1 className="hp-title text-[36px] sm:text-[48px]">We couldn&apos;t load {what}.</h1>
          <p className="hp-lede mt-4 max-w-[34rem]">Something went wrong on our side, not yours. Trying again usually works.</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-evergreen-800 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <RotateCcw aria-hidden className="h-4 w-4" /> Try again
            </button>
            <Link href={hubHref} className="inline-flex min-h-12 items-center rounded-full bg-surface px-6 text-[15px] font-semibold text-label-primary ring-1 ring-separator-opaque hover:ring-evergreen-300">
              {hubLabel}
            </Link>
            <Link href="/" className="inline-flex min-h-12 items-center px-3 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              Home
            </Link>
          </div>
          <a href="tel:988" className="mt-8 inline-flex min-h-12 items-center gap-3 rounded-full bg-terracotta-50 py-2 pl-2 pr-5 text-[14.5px] text-label-primary ring-1 ring-terracotta-100">
            <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-terracotta-400 text-white">
              <Phone className="h-4 w-4" />
            </span>
            <span>
              Need help right now? <span className="font-semibold underline decoration-terracotta-300 underline-offset-4">Call or text 988</span>, any time.
            </span>
          </a>
        </div>
      </div>
    </div>
  );
}
