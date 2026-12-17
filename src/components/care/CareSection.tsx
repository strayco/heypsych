/**
 * A section of a Find care route page: the heading (and one line) on the
 * left from a laptop up, the content on the right; stacked on a phone.
 * Hairlines and space separate sections, never boxes inside boxes.
 */

import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

export function CareSection({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 border-t border-separator py-10 sm:py-14">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.36fr)_minmax(0,1fr)] lg:gap-14">
        <div>
          <h2 id={`${id}-title`} className="hp-heading">
            {title}
          </h2>
          {intro && <p className="mt-2.5 max-w-[26rem] text-[15.5px] leading-relaxed text-label-secondary">{intro}</p>}
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}

/** A route as a typographic row: what it is, one line, and where to go. */
export function RouteItem({ title, line, link }: { title: string; line: string; link?: { label: string; href: string; external?: boolean } }) {
  return (
    <li className="py-4">
      <h3 className="hp-subheading">{title}</h3>
      <p className="mt-1 max-w-[46rem] text-[16px] leading-relaxed text-label-secondary">{line}</p>
      {link &&
        (link.external ? (
          <a href={link.href} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-flex min-h-[44px] items-center gap-1 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
            {link.label} <ArrowUpRight aria-hidden className="h-4 w-4" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : (
          <Link href={link.href} className="mt-1.5 inline-flex min-h-[44px] items-center gap-1 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
            {link.label} <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        ))}
    </li>
  );
}
