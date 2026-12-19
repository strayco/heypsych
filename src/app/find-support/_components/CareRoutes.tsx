"use client";

/**
 * The starting points on /find-support as typographic rows: the routes people
 * come for, in their words, near the top of the hub, then (apart) search for
 * people who already know what they want and the guided start for anyone not
 * sure yet. On a phone each route keeps to a few words so all four sit under
 * urgent help without a long scroll. Analytics record only which route was
 * chosen (an id), never anything typed.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { trackIntentSelect } from "@/lib/analytics/product-events";
import { SearchBox } from "@/components/search/SearchBox";
import type { CareRoute } from "../_lib/routes";

function Row({ route, emphasis = false }: { route: CareRoute; emphasis?: boolean }) {
  return (
    <li id={route.anchor} className="scroll-mt-28 border-t border-separator">
      <Link
        href={route.href}
        onClick={() => trackIntentSelect(`find_support:${route.id}`)}
        className="group flex min-h-[68px] items-center justify-between gap-4 py-3.5 focus-visible:rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-canvas sm:min-h-[84px] sm:items-start sm:gap-5 sm:py-5"
      >
        <span className="min-w-0">
          <span className="block font-display text-[21px] font-semibold leading-tight tracking-[-0.012em] text-label-primary transition-colors group-hover:text-evergreen-800 sm:text-[25px]">{route.title}</span>
          <span className="mt-0.5 block text-[14.5px] leading-snug text-label-secondary sm:hidden">{route.short}</span>
          <span className="mt-1.5 hidden max-w-[34rem] text-[15.5px] leading-relaxed text-label-secondary sm:block">{route.line}</span>
        </span>
        <span
          aria-hidden
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors motion-reduce:transition-none sm:mt-0.5 sm:h-11 sm:w-11 ${
            emphasis ? "bg-evergreen-800 text-white group-hover:bg-evergreen-900" : "bg-evergreen-50 text-evergreen-800 group-hover:bg-evergreen-800 group-hover:text-white"
          }`}
        >
          <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      </Link>
    </li>
  );
}

/** The routes people come for, in one column (beside urgent help from a laptop up). */
export function CareRoutes({ routes }: { routes: CareRoute[] }) {
  return (
    <ul role="list" className="border-b border-separator">
      {routes.map((r) => (
        <Row key={r.id} route={r} />
      ))}
    </ul>
  );
}

/** Search for anyone who knows what they want, and the guided start for anyone who does not, side by side from a tablet up. */
export function OtherWays({ guided }: { guided: CareRoute | null }) {
  return (
    <ul role="list" className="grid gap-x-14 md:grid-cols-2">
      <li className="border-t border-separator py-4 sm:py-5">
        <p className="font-display text-[21px] font-semibold leading-tight tracking-[-0.012em] text-label-primary sm:text-[25px]">I know what I&rsquo;m looking for</p>
        <div className="mt-3 max-w-[34rem]">
          <SearchBox placeholder="A service, an app or a condition" label="Search HeyPsych" />
        </div>
      </li>
      {guided && <Row route={guided} emphasis />}
    </ul>
  );
}
