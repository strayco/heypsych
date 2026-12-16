/**
 * The way from one decision to the whole practice: Practice Architect, on the
 * evergreen ground it has everywhere on HeyPsych. Choosing one tool opens the
 * choose-tool plan; planning a practice opens Architect itself.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LEAF_PATHS } from "@/components/brand/Wordmark";

const DECISIONS = [
  { label: "Choose or replace one tool", href: "/architect?plan=choose-tool" },
  { label: "Start my own practice", href: "/architect?plan=start" },
  { label: "Leave a job for private practice", href: "/architect?plan=leave-job" },
  { label: "Add a clinician", href: "/architect?plan=add-clinician" },
];

export function ArchitectBand({
  title = "Choosing for a whole practice?",
  text = "Practice Architect walks through every part of a practice, from scheduling to billing, and shows where one product already covers another so you don’t pay twice.",
  decisions = DECISIONS,
  href = "/architect",
}: {
  title?: string;
  text?: string;
  decisions?: { label: string; href: string }[];
  /** Where "Open Practice Architect" goes (a page may add its own attribution). */
  href?: string;
}) {
  return (
    <aside aria-label="Practice Architect" className="relative isolate overflow-hidden rounded-[30px] bg-evergreen-800 px-6 py-8 text-white sm:px-10 sm:py-10">
      <svg aria-hidden className="absolute -bottom-24 -right-10 -z-10 h-[320px] w-[320px] opacity-[0.12]" viewBox="0 0 64 64">
        <path fill="#8AB98C" d={LEAF_PATHS.sage} />
        <path fill="#FFFFFF" d={LEAF_PATHS.evergreen} />
      </svg>
      <div className="grid items-center gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-10">
        <div>
          <h2 className="hp-title text-[28px] text-white sm:text-[36px]">{title}</h2>
          <p className="mt-3 max-w-[30rem] text-[16px] leading-relaxed text-white/80">{text}</p>
          <Link
            href={href}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface px-5 py-2.5 text-[15px] font-semibold text-evergreen-800 transition-colors hover:bg-botanical-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-evergreen-800"
          >
            Open Practice Architect <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </div>
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {decisions.map((d) => (
            <li key={d.href}>
              <Link
                href={d.href}
                className="group flex min-h-[52px] items-center justify-between gap-3 rounded-[18px] bg-white/[0.08] px-4 py-3 text-[15px] font-medium text-white ring-1 ring-white/15 transition-colors hover:bg-white/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {d.label}
                <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-white/60 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
