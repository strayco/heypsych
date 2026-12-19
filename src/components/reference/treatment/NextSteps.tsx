/**
 * The natural next stages after reading about a treatment, at the end of
 * its page: comparing it with another, the condition it is used for and the
 * other options there, and finding the person who provides it. Worded for
 * the treatment; a stage the record cannot point to is left out.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";

export interface NextStep {
  id: string;
  /** What kind of step this is: "Compare", "The condition", "Find care". */
  kicker: string;
  title: string;
  text: string;
  href: string;
}

export function NextSteps({ steps, heading }: { steps: NextStep[]; heading: string }) {
  if (steps.length === 0) return null;
  return (
    <section aria-labelledby="next-steps-title" className="mx-auto max-w-[1320px] px-5 pb-16 sm:px-8 sm:pb-20">
      <div className="border-t border-separator pt-10 sm:pt-12">
        <h2 id="next-steps-title" className="hp-heading">
          {heading}
        </h2>
        <ul className={`mt-6 grid gap-x-10 gap-y-2 ${steps.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          {steps.map((s) => (
            <li key={s.id} className="border-t border-separator md:border-t-0">
              <Link href={s.href} className="group flex h-full flex-col py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:py-0">
                <span className="text-[13px] font-semibold text-label-tertiary">{s.kicker}</span>
                <span className="mt-1 flex items-start justify-between gap-3">
                  <span className="font-display text-[22px] font-semibold leading-snug text-label-primary group-hover:text-evergreen-800">{s.title}</span>
                  <ArrowRight aria-hidden className="mt-1.5 h-5 w-5 shrink-0 text-evergreen-700 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </span>
                <span className="mt-1.5 text-[15px] leading-relaxed text-label-secondary">{s.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
