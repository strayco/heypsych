"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { logger } from "@/lib/utils/logger";

export default function ProvidersError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("Providers page error", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1320px] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
        <div className="max-w-xl rounded-[26px] bg-surface p-6 ring-1 ring-separator sm:p-8">
          <h1 className="hp-heading text-[28px]">The directory didn&apos;t load</h1>
          <p className="mt-2 text-[15.5px] leading-relaxed text-label-secondary">Something went wrong while loading psychiatrists. Please try again.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-evergreen-700 px-5 text-[15px] font-semibold text-white hover:bg-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <RefreshCw aria-hidden className="h-4 w-4" />
              Try again
            </button>
            <Link href="/find-support" className="inline-flex min-h-[44px] items-center text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
              Find support another way
            </Link>
          </div>
          <p className="mt-6 text-[14px] text-label-secondary">
            In crisis? Call or text{" "}
            <a href="tel:988" className="font-semibold text-terracotta-800 underline decoration-terracotta-300 underline-offset-4">
              988
            </a>
            , any time.
          </p>
        </div>
      </div>
    </div>
  );
}
