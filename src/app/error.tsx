"use client";

/**
 * Route error boundary.
 *
 * Calm, specific, and recoverable: say what happened in plain words, offer to
 * try again, a search and the main paths onward, and keep crisis help close.
 * No alarm iconography.
 */

import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight, Phone, RotateCcw } from "lucide-react";
import { Illustration } from "@/components/illustrations/Illustration";
import { SearchBox } from "@/components/search/SearchBox";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Error boundary caught:", error);
  }, [error]);

  return (
    <div className="bg-canvas">
      <div className="mx-auto grid max-w-[1320px] items-center gap-8 px-5 pb-20 pt-8 sm:px-8 sm:pt-14 lg:grid-cols-12 lg:gap-14 lg:pb-28 lg:pt-20">
        <div className="relative isolate order-first overflow-hidden rounded-[30px] bg-sky-50 lg:order-last lg:col-span-5">
          <Illustration id="not-found" priority className="h-[180px] w-full object-cover object-[50%_60%] sm:h-[260px] lg:h-[420px]" sizes="(min-width: 1024px) 34vw, 100vw" />
        </div>

        <div className="lg:col-span-7">
          <h1 className="hp-title text-[38px] sm:text-[52px]">This page didn&apos;t load properly.</h1>
          <p className="hp-lede mt-4 max-w-[36rem]">
            Something went wrong on our side, not yours. Trying again usually works. If it doesn&apos;t, the rest of HeyPsych is still here.
          </p>

          {process.env.NODE_ENV === "development" && (
            <div className="mt-6 max-w-xl rounded-[18px] bg-surface p-4 ring-1 ring-separator">
              <p className="break-all font-mono text-[13px] text-label-secondary">{error.message}</p>
              {error.digest && <p className="mt-2 text-[12px] text-label-tertiary">Error ID: {error.digest}</p>}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-evergreen-800 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <RotateCcw aria-hidden className="h-4 w-4" /> Try again
            </button>
            <Link href="/" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-surface px-6 text-[15px] font-semibold text-label-primary ring-1 ring-separator-opaque transition-shadow hover:shadow-elevated">
              Go home
            </Link>
            <Link href="/conditions" className="inline-flex min-h-12 items-center gap-1.5 px-3 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              Understand <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 max-w-[44rem]">
            <SearchBox variant="hero" placeholder="Search conditions, treatments, apps, tools" />
          </div>

          <a href="tel:988" className="mt-8 inline-flex min-h-12 items-center gap-3 rounded-full bg-terracotta-50 py-2 pl-2 pr-5 text-[14.5px] text-label-primary ring-1 ring-terracotta-100 hover:ring-terracotta-200">
            <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-terracotta-400 text-white">
              <Phone className="h-4 w-4" />
            </span>
            <span>
              Need help right now? <span className="font-semibold underline decoration-terracotta-300 underline-offset-4">Call or text 988</span> in the US, any time.
            </span>
          </a>
        </div>
      </div>
    </div>
  );
}
