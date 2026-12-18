"use client";

/**
 * The starting points on /find-support as typographic rows: a few direct
 * routes in the visitor's words, search for people who already know what
 * they want, and the guided start last, for anyone not sure yet. Analytics
 * record only which route was chosen (an id), never anything typed.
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
        className="group flex min-h-[88px] items-start justify-between gap-5 py-5 focus-visible:rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-canvas sm:py-6"
      >
        <span className="min-w-0">
          <span className="hp-heading block transition-colors group-hover:text-evergreen-800">{route.title}</span>
          <span className="mt-1.5 block max-w-[34rem] text-[15.5px] leading-relaxed text-label-secondary">{route.line}</span>
        </span>
        <span
          aria-hidden
          className={`mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors motion-reduce:transition-none ${
            emphasis ? "bg-evergreen-800 text-white group-hover:bg-evergreen-900" : "bg-evergreen-50 text-evergreen-800 group-hover:bg-evergreen-800 group-hover:text-white"
          }`}
        >
          <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      </Link>
    </li>
  );
}

export function CareRoutes({ routes, guided }: { routes: CareRoute[]; guided: CareRoute | null }) {
  return (
    <ul role="list" className="grid gap-x-14 lg:grid-cols-2">
      {routes.map((r) => (
        <Row key={r.id} route={r} />
      ))}
      <li className="border-t border-separator py-5 sm:py-6">
        <p className="hp-heading">
          I know what I&rsquo;m looking for
        </p>
        <div className="mt-3 max-w-[34rem]">
          <SearchBox placeholder="A service, an app or a condition" label="Search HeyPsych" />
        </div>
      </li>
      {guided && <Row route={guided} emphasis />}
    </ul>
  );
}
