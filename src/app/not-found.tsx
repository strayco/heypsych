/**
 * Not found
 *
 * A wrong turn should still feel like HeyPsych: the signpost, a plain
 * explanation, a search that works as you type (and without JavaScript),
 * and the main paths onward. Crisis help stays one tap away here too,
 * because someone may arrive on a broken link while looking for it.
 */

import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { Illustration } from "@/components/illustrations/Illustration";
import { SearchBox } from "@/components/search/SearchBox";

// The four destinations (docs/active/PRODUCT.md §2).
const WAYS_ON = [
  { href: "/conditions", label: "Understand", note: "Conditions, symptoms and assessment" },
  { href: "/treatments", label: "Treatment", note: "Medication, therapy and comparisons" },
  { href: "/find-support", label: "Find care", note: "Kinds of help, professionals and support" },
  { href: "/practice", label: "Practice", note: "Technology and practice design" },
];

export default function NotFound() {
  return (
    <div className="bg-canvas">
      <div className="mx-auto grid max-w-[1320px] items-center gap-8 px-5 pb-20 pt-8 sm:px-8 sm:pt-14 lg:grid-cols-12 lg:gap-14 lg:pb-28 lg:pt-20">
        <div className="relative isolate order-first overflow-hidden rounded-[30px] bg-sky-50 lg:order-last lg:col-span-5">
          <Illustration id="not-found" priority className="h-[180px] w-full object-cover object-[50%_60%] sm:h-[260px] lg:h-[420px]" sizes="(min-width: 1024px) 34vw, 100vw" />
        </div>

        <div className="lg:col-span-7">
          <p className="text-[15px] font-semibold text-label-tertiary">Page not found</p>
          <h1 className="hp-title mt-3">This path doesn&apos;t lead anywhere.</h1>
          <p className="hp-lede mt-4 max-w-[36rem]">
            The page may have moved, or the link may be mistyped. Search for it, or start from one of the four ways in.
          </p>

          <div className="mt-8 max-w-[44rem]">
            <SearchBox variant="hero" placeholder="Search conditions, treatments, apps, tools" />
          </div>

          <ul className="mt-8 grid max-w-[44rem] gap-x-8 sm:grid-cols-2">
            {WAYS_ON.map((way) => (
              <li key={way.href} className="border-t border-separator">
                <Link href={way.href} className="group flex min-h-[64px] items-center justify-between gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                  <span>
                    <span className="hp-heading block text-[20px] group-hover:text-evergreen-800">{way.label}</span>
                    <span className="mt-0.5 block text-[14px] text-label-secondary">{way.note}</span>
                  </span>
                  <ArrowRight aria-hidden className="h-5 w-5 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                </Link>
              </li>
            ))}
          </ul>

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
