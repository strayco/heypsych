"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { siteConfig } from "@/lib/config/site";
import { Wordmark, LEAF_PATHS } from "@/components/brand/Wordmark";
import { DESTINATIONS, HELP_NOW } from "@/lib/navigation/destinations";

/**
 * The HeyPsych footer: a quiet evergreen ground for the whole product
 * family, with the crisis line first and always one tap away.
 *
 * The four destinations come from the same registry as the header and the
 * phone menu (src/lib/navigation/destinations.ts), so the footer can never
 * offer a different map of HeyPsych. On a phone the groups sit two by two
 * and HeyPsych's own pages run as one line of links: every link stays in the
 * page for people and crawlers, without a tall column of single links.
 *
 * Sitewide link grids are not prefetched (they would fetch dozens of pages on
 * every view); the crisis page keeps the default so help is instant.
 */

/** A destination's hub, when none of its routes already is the hub ("All treatments"). */
function groupsFromDestinations() {
  return DESTINATIONS.map((d) => ({
    title: d.label,
    links: d.routes.some((r) => r.href === d.href) ? d.routes : [{ label: `All ${d.label.toLowerCase()}s`, href: d.href }, ...d.routes],
  }));
}

const HEYPSYCH_LINKS = [
  { label: "About", href: "/about" },
  { label: "How we review", href: "/about/review-methodology" },
  { label: "Sponsorship policy", href: "/about/sponsorship-policy" },
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Contact", href: "mailto:hello@heypsych.com" },
];

const link = "inline-flex min-h-11 lg:min-h-8 items-center text-[15px] leading-snug text-white/80 lg:text-[14.5px] transition-colors hover:text-white focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70";

export function Footer() {
  const currentYear = new Date().getFullYear();
  const groups = groupsFromDestinations();

  return (
    <footer id="site-footer" className="relative overflow-hidden bg-evergreen-900 text-white">
      {/* The two leaves, large and faint, as a watermark. */}
      <svg aria-hidden className="pointer-events-none absolute -right-28 top-16 h-[300px] w-[300px] opacity-[0.05] sm:-right-24 sm:-top-10 sm:h-[460px] sm:w-[460px] sm:opacity-[0.07]" viewBox="0 0 64 64">
        <path fill="#FFFFFF" d={LEAF_PATHS.sage} />
        <path fill="#FFFFFF" d={LEAF_PATHS.evergreen} />
      </svg>

      {/* Crisis support comes first and never hides. */}
      <div className="relative border-b border-white/10">
        <div className="mx-auto flex max-w-[1320px] items-center gap-3 px-5 py-4 sm:justify-between sm:gap-6 sm:px-8 sm:py-5">
          <p className="flex min-w-0 items-center gap-3 text-[15px] text-white/90">
            <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-terracotta-400 text-white">
              <Phone className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="hidden sm:inline">If you&apos;re in crisis, help is available 24/7.</span>
              <a href="tel:988" className="font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white sm:hidden">
                Call or text 988
              </a>
              <span className="block text-[13px] text-white/65 sm:hidden">Free and confidential, 24/7</span>
            </span>
          </p>
          <div className="ml-auto flex shrink-0 items-center gap-5 text-[15px]">
            <a href="tel:988" className="hidden font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white sm:inline">
              Call or text 988
            </a>
            <Link href={HELP_NOW} className="inline-flex min-h-11 items-center gap-1 text-white/80 underline decoration-white/25 underline-offset-4 hover:text-white">
              <span className="sm:hidden">Other lines</span>
              <span className="hidden sm:inline">More crisis resources</span>
              <ArrowRight aria-hidden className="h-3.5 w-3.5 sm:hidden" />
            </Link>
          </div>
        </div>
      </div>

      <div className="relative mx-auto max-w-[1320px] px-5 pb-8 pt-9 sm:px-8 sm:pb-12 sm:pt-14">
        <div className="grid gap-9 lg:grid-cols-[minmax(0,1.1fr)_repeat(5,minmax(0,1fr))] lg:gap-8">
          <div>
            <Wordmark size={24} tone="reverse" />
            <p className="mt-3 max-w-[17rem] text-[14.5px] leading-relaxed text-white/70 sm:mt-4">
              Mental health, made clearer<span className="hidden sm:inline">: what is going on, the treatments, the care, and the work of practice</span>.
            </p>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-4 lg:col-span-4 lg:gap-x-8">
            {groups.map((group) => (
              <div key={group.title} className="min-w-0">
                <h2 data-heading="sans" className="text-[12px] font-semibold uppercase tracking-[0.09em] text-white/50">
                  {group.title}
                </h2>
                <ul className="mt-2 sm:mt-3 sm:space-y-1">
                  {group.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} prefetch={false} className={link}>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          {/* HeyPsych itself: a column from a laptop up, one line of links on a phone. */}
          <div className="border-t border-white/10 pt-6 lg:border-0 lg:pt-0">
            <h2 data-heading="sans" className="hidden text-[12px] font-semibold uppercase tracking-[0.09em] text-white/50 lg:block">
              HeyPsych
            </h2>
            <ul className="flex flex-wrap gap-x-5 gap-y-0.5 lg:mt-3 lg:block lg:space-y-1">
              {HEYPSYCH_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} prefetch={false} className={link}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <div className="relative border-t border-white/10">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-1 px-5 py-5 text-[12.5px] leading-relaxed text-white/55 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-8">
          <p>
            © {currentYear} {siteConfig.name}. All rights reserved.
          </p>
          <p>Educational information to support decisions, not a substitute for professional medical advice.</p>
        </div>
      </div>
    </footer>
  );
}
