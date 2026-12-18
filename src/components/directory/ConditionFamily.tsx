/**
 * A condition topic page (/conditions/mood-depression): the hub pattern in
 * the topic's own identity. Where you are, the topic's name and what is in
 * it, its picture on its palette; every condition with its one-sentence
 * definition, whole; then two ways in for anyone unsure which condition they
 * are looking for, and the other topics. Server-rendered, every link in the
 * HTML.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Breadcrumbs } from "./DirectoryIntro";
import { SubjectArt } from "./SubjectArt";
import type { ConditionTopic } from "./condition-topics";

export interface FamilyCondition {
  href: string;
  title: string;
  definition: string | null;
}

export function ConditionFamily({
  topic,
  conditions,
  siblings,
  screener,
}: {
  topic: ConditionTopic;
  conditions: FamilyCondition[];
  siblings: ConditionTopic[];
  /** A screener whose record names this topic or one of its conditions. */
  screener?: { name: string; href: string } | null;
}) {
  const { ground, accent } = topic.subject.palette;
  return (
    <div className="bg-canvas">
      <header>
        <div className="relative md:hidden">
          <SubjectArt id={topic.subject.illustration} ground={ground} priority className="h-[112px]" sizes="100vw" />
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-b from-transparent to-canvas" />
        </div>
        <div className="mx-auto max-w-[1320px] px-5 pb-10 pt-4 sm:px-8 md:pt-8 lg:pb-14">
          <div className="md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,300px)] md:items-center md:gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-16">
            <div className="min-w-0">
              <Breadcrumbs trail={[{ label: "Understand", href: "/conditions" }]} current={topic.short} />
              <h1 className="hp-title mt-4 md:mt-6">{topic.title}</h1>
              <p className="hp-lede mt-4 max-w-[42rem]">{topic.line}</p>
              <p className="mt-4 text-[14px] text-label-tertiary">
                {conditions.length} {conditions.length === 1 ? "condition" : "conditions"} · Educational information, not a diagnosis.
              </p>
            </div>
            <SubjectArt id={topic.subject.illustration} ground={ground} priority className="hidden aspect-[4/3] rounded-[28px] md:block lg:aspect-[16/10]" sizes="(min-width: 1024px) 480px, 300px" />
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1320px] gap-14 px-5 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
        <section aria-labelledby="family-conditions" className="min-w-0">
          <h2 id="family-conditions" className="sr-only">
            Conditions in {topic.short}
          </h2>
          {conditions.length > 0 ? (
            <ul className="grid border-t border-separator md:grid-cols-2 md:gap-x-10">
              {conditions.map((c) => (
                <li key={c.href} className="border-b border-separator">
                  <Link href={c.href} className="group flex items-start gap-4 py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:py-6">
                    <span aria-hidden className="mt-[11px] h-2 w-2 shrink-0 rounded-full" style={{ background: accent }} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-[21px] font-semibold leading-snug tracking-[-0.012em] text-label-primary group-hover:text-evergreen-800 sm:text-[23px]">{c.title}</span>
                      {c.definition && <span className="mt-1.5 block text-[15.5px] leading-relaxed text-label-secondary">{c.definition}</span>}
                    </span>
                    <ArrowRight aria-hidden className="mt-2 h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700 motion-reduce:transition-none" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-[16px] text-label-secondary">There are no conditions in this topic yet.</p>
          )}
        </section>

        <aside aria-label="More ways in" className="lg:pt-1">
          <div className="space-y-10 lg:sticky lg:top-24">
            <ul className="border-t border-separator">
              <li className="border-b border-separator">
                <Link href="/symptoms" className="group flex items-start justify-between gap-4 py-4">
                  <span>
                    <span className="hp-subheading block group-hover:text-evergreen-800">Not sure which one?</span>
                    <span className="mt-1 block text-[14.5px] leading-snug text-label-secondary">Start from what you’re noticing, in your own words.</span>
                  </span>
                  <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-evergreen-700" />
                </Link>
              </li>
              <li className="border-b border-separator">
                <Link href={screener?.href ?? "/resources/assessments-screeners"} className="group flex items-start justify-between gap-4 py-4">
                  <span>
                    <span className="hp-subheading block group-hover:text-evergreen-800">{screener ? `Take the ${screener.name}` : "Assessments and screeners"}</span>
                    <span className="mt-1 block text-[14.5px] leading-snug text-label-secondary">A validated questionnaire to bring to an appointment. It does not diagnose.</span>
                  </span>
                  <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-evergreen-700" />
                </Link>
              </li>
            </ul>

            <nav aria-labelledby="other-topics">
              <h2 id="other-topics" className="hp-subheading">
                Other topics
              </h2>
              <ul className="mt-3 grid grid-cols-2 gap-x-4 sm:grid-cols-3 lg:grid-cols-1">
                {siblings.map((s) => (
                  <li key={s.category}>
                    <Link href={s.href} className="group flex min-h-10 items-center gap-2.5 py-1 text-[15px] text-label-primary">
                      <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.subject.palette.accent }} />
                      <span className="underline decoration-transparent underline-offset-4 group-hover:text-evergreen-800 group-hover:decoration-evergreen-300">{s.short}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href="/conditions" className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-[14.5px] font-medium text-evergreen-700 hover:text-evergreen-900">
                All conditions, A–Z <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </nav>
          </div>
        </aside>
      </div>
    </div>
  );
}
