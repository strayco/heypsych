/**
 * One pathway of a condition reference: a heading, a short explanation, one
 * visual built from the record, one next step, and links to the depth below
 * it. Server-rendered; the tabs above only choose which panel shows.
 *
 * "split" sets the visual beside the words from a laptop up (words first on a
 * phone, so the answer comes before the diagram); "stack" puts a wide visual,
 * such as a comparison table, under them.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

export interface NextStepLink {
  label: string;
  href: string;
  /** An in-page panel (#assessment) rather than another page. */
  inPage?: boolean;
}

export interface Jump {
  href: string;
  label: string;
}

function go(s: NextStepLink, className: string, children: ReactNode) {
  return s.inPage ? (
    <a href={s.href} className={className}>
      {children}
    </a>
  ) : (
    <Link href={s.href} className={className}>
      {children}
    </Link>
  );
}

export function NextStep({ step, secondary }: { step: NextStepLink; secondary?: NextStepLink | null }) {
  const primary =
    "inline-flex min-h-12 items-center gap-2 rounded-full bg-evergreen-800 px-6 text-[15.5px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2";
  const quiet = "inline-flex min-h-12 items-center gap-1.5 px-2 text-[15.5px] font-semibold text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700";
  return (
    <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2">
      {go(
        step,
        primary,
        <>
          {step.label} <ArrowRight aria-hidden className="h-4 w-4" />
        </>,
      )}
      {secondary && go(secondary, quiet, secondary.label)}
    </div>
  );
}

export function JumpLinks({ links }: { links: Jump[] }) {
  if (links.length < 2) return null;
  return (
    <nav aria-label="In this part" className="mt-6">
      <p className="flex flex-wrap items-baseline gap-x-1 gap-y-2 text-[15px]">
        <span className="mr-2 text-label-tertiary">Jump to</span>
        {links.map((l, i) => (
          <span key={l.href} className="flex items-baseline">
            {i > 0 && (
              <span aria-hidden className="mx-2.5 text-label-quaternary">
                |
              </span>
            )}
            <a href={l.href} className="font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-[5px] hover:decoration-evergreen-700">
              {l.label}
            </a>
          </span>
        ))}
      </p>
    </nav>
  );
}

export function Panel({
  id,
  title,
  lede,
  children: words,
  visual,
  layout = "split",
  next,
  secondary,
  jumps = [],
  depth,
}: {
  /** The heading's id, for aria and links. */
  id: string;
  title: string;
  /** The short explanation, in plain words from the record. */
  lede: ReactNode;
  /** A little more beside the explanation (a fact line, a list), when it earns its place. */
  children?: ReactNode;
  visual?: ReactNode;
  layout?: "split" | "stack";
  next?: NextStepLink | null;
  secondary?: NextStepLink | null;
  jumps?: Jump[];
  /** The deeper layer, under the panel's first view. */
  depth?: ReactNode;
}) {
  const text = (
    <div className="min-w-0">
      <h2 id={id} className="hp-title scroll-mt-32">
        {title}
      </h2>
      <div className="hp-lede mt-5 max-w-[40rem] text-label-primary">{lede}</div>
      {words}
      {next && <NextStep step={next} secondary={secondary} />}
      <JumpLinks links={jumps} />
    </div>
  );
  return (
    <div>
      {layout === "split" && visual ? (
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] lg:gap-16">
          <div className="order-last min-w-0 lg:order-first">{visual}</div>
          {text}
        </div>
      ) : (
        <div>
          <div className="max-w-[46rem]">{text}</div>
          {visual && <div className="mt-10">{visual}</div>}
        </div>
      )}
      {depth && <div className="mt-16 space-y-16">{depth}</div>}
    </div>
  );
}

/** A titled part of a panel's deeper layer, with an anchor for its jump link. */
export function Depth({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} id={id} className="scroll-mt-32">
      <h3 id={`${id}-title`} className="hp-heading">
        {title}
      </h3>
      {intro && <p className="mt-2 max-w-[44rem] text-[16px] leading-relaxed text-label-secondary">{intro}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}
