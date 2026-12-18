/**
 * One part of a condition reference: a heading, a short explanation, one
 * visual built from the record, one next step out of the page, and links to
 * its depth. Then the questions people ask about this part, and the next
 * part of the guide. Server-rendered; the parts above only choose which
 * panel shows.
 *
 * "split" sets the visual beside the words from a laptop up (words first on a
 * phone, so the answer comes before the diagram); "stack" puts a wide visual,
 * such as a comparison table, under them.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import type { Question } from "@/domains/visual/condition-reference";
import { PanelQuestions } from "./PanelQuestions";

export interface NextStepLink {
  label: string;
  href: string;
  /** An in-page part (#assessment) rather than another page. */
  inPage?: boolean;
}

export interface Jump {
  href: string;
  label: string;
}

/** The part that follows this one in the guide. */
export interface NextPart {
  id: string;
  label: string;
  teaser?: string | null;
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
  if (links.length === 0) return null;
  return (
    <nav aria-label="In this part" className="mt-7">
      <p className="flex flex-wrap items-baseline gap-x-5 gap-y-2 text-[15px]">
        <span className="text-label-tertiary">Jump to</span>
        {links.map((l) => (
          <a key={l.href} href={l.href} className="font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-[5px] hover:decoration-evergreen-700">
            {l.label}
          </a>
        ))}
      </p>
    </nav>
  );
}

/** The next part of the guide, at the foot of this one: a link to its tab (#treatment). */
function NextPartLink({ next }: { next: NextPart }) {
  return (
    <a
      href={`#${next.id}`}
      className="group mt-16 flex items-center justify-between gap-6 border-t border-separator pt-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 sm:mt-20"
    >
      <span className="min-w-0">
        <span className="block text-[14px] font-medium text-label-tertiary">Next</span>
        <span className="hp-heading mt-1 block group-hover:text-evergreen-800">{next.label}</span>
        {next.teaser && <span className="mt-1.5 block text-[15.5px] leading-snug text-label-secondary">{next.teaser}</span>}
      </span>
      <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface text-evergreen-800 shadow-soft ring-1 ring-separator transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none">
        <ArrowRight className="h-5 w-5" />
      </span>
    </a>
  );
}

export function Panel({
  id,
  title,
  lede,
  children: words,
  after,
  visual,
  layout = "split",
  next,
  secondary,
  jumps = [],
  depth,
  part,
  questions = [],
  subject,
  nextPart,
}: {
  /** The heading's id, for aria and links. */
  id: string;
  title: string;
  /** The short explanation, in plain words from the record. */
  lede: ReactNode;
  /** A fact that belongs with the explanation (a natural-frequency figure), before the next step. */
  children?: ReactNode;
  /** Supporting detail after the next step (warning signs, a screener's facts). */
  after?: ReactNode;
  visual?: ReactNode;
  layout?: "split" | "stack";
  next?: NextStepLink | null;
  secondary?: NextStepLink | null;
  jumps?: Jump[];
  /** The deeper layer, under the panel's first view. */
  depth?: ReactNode;
  /** Where this part sits in the guide: "Part 2 of 5". */
  part?: { index: number; total: number };
  /** The record's questions that belong to this part. */
  questions?: Question[];
  /** What the questions are about, for "4 more questions about ADHD". */
  subject?: string;
  nextPart?: NextPart | null;
}) {
  const text = (
    <div className="min-w-0">
      {part && (
        <p className="mb-3 text-[14px] font-medium text-label-tertiary">
          Part {part.index} of {part.total}
        </p>
      )}
      <h2 id={id} className="hp-title scroll-mt-32">
        {title}
      </h2>
      <div className="hp-lede mt-5 max-w-[40rem] text-label-primary">{lede}</div>
      {words}
      {next && <NextStep step={next} secondary={secondary} />}
      {after}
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
      {questions.length > 0 && (
        <div className="mt-16">
          <PanelQuestions id={`${id}-questions`} questions={questions} subject={subject ?? "it"} />
        </div>
      )}
      {nextPart && <NextPartLink next={nextPart} />}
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
