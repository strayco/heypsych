"use client";

/**
 * The Blueprint page's actions. A visitor without a practice of their own is
 * asked to design one, with the complete example beside it; a visitor whose
 * own practice is saved in this browser opens its Blueprint directly
 * (Practice Architect's Blueprint view). The server renders the first; the
 * browser switches once it has read local storage. Nothing is sent anywhere.
 */

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ArrowRight } from "lucide-react";
import { readSavedPractice } from "./saved-practice";

const PRIMARY =
  "inline-flex min-h-12 items-center gap-2 rounded-full bg-evergreen-800 px-6 text-[15.5px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50";
const SECONDARY =
  "inline-flex min-h-12 items-center rounded-full bg-white px-6 text-[15.5px] font-semibold text-label-primary ring-1 ring-separator transition-shadow hover:ring-evergreen-300 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50";

/** Practice Architect, opened on the saved practice's Blueprint. */
export const OWN_BLUEPRINT_HREF = "/architect?view=blueprint";

function subscribe(onChange: () => void) {
  // Another tab saving a practice updates this one.
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

export function BlueprintActions({ exampleHref }: { exampleHref: string }) {
  const own = useSyncExternalStore(subscribe, () => Boolean(readSavedPractice()?.own), () => false);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {own ? (
          <Link href={OWN_BLUEPRINT_HREF} className={PRIMARY}>
            Open your Blueprint <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        ) : (
          <Link href="/architect" className={PRIMARY}>
            Design your practice <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        )}
        <Link href={exampleHref} className={SECONDARY}>
          See a complete example
        </Link>
      </div>
      <p className="mt-5 text-[14.5px] leading-relaxed text-label-secondary">
        {own ? (
          <>
            Your practice is saved in this browser.{" "}
            <Link href="/architect" className="hp-link font-medium">
              Change it in Practice Architect
            </Link>
            .
          </>
        ) : (
          <>
            Designed one already?{" "}
            <Link href={OWN_BLUEPRINT_HREF} className="hp-link font-medium">
              Open your Blueprint
            </Link>
            . Free, no account, kept in your browser.
          </>
        )}
      </p>
    </div>
  );
}
