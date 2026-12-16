/**
 * A page meant to be read through: policies, methodology, terms. The same
 * opening as the rest of the reference, then one comfortable column of
 * text, with a rail of its sections (and related pages) beside it on wide
 * screens. Sections carry ids, so links to a part (#privacy) keep working.
 *
 * Server-safe.
 */

import Link from "next/link";
import type { ReactNode } from "react";
import type { WaveTone } from "@/components/illustrations/Waves";
import { DirectoryIntro, type Crumb } from "./DirectoryIntro";

export interface ReadingSectionRef {
  id: string;
  label: string;
}

export function ReadingPage({
  title,
  description,
  tone = "sage",
  seed,
  trail = [],
  current,
  updated,
  sections = [],
  related = [],
  children,
}: {
  title: string;
  description?: ReactNode;
  tone?: WaveTone;
  seed?: string;
  trail?: Crumb[];
  current?: string;
  /** e.g. "Last updated: August 2026", as the page states it. */
  updated?: string;
  sections?: ReadingSectionRef[];
  related?: { label: string; href: string }[];
  children: ReactNode;
}) {
  return (
    <div className="bg-canvas">
      <DirectoryIntro title={title} tone={tone} seed={seed} trail={trail} current={current} description={description} footnote={updated} compact />
      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-20">
          <article className="min-w-0 max-w-[46rem]">{children}</article>
          {(sections.length > 0 || related.length > 0) && (
            <aside aria-label="On this page" className="mt-14 border-t border-separator pt-8 lg:mt-0 lg:border-t-0 lg:pt-0">
              <div className="lg:sticky lg:top-24">
                {sections.length > 0 && (
                  <nav aria-label="Sections">
                    <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">On this page</p>
                    <ul className="mt-3 space-y-0.5 border-l border-separator">
                      {sections.map((s) => (
                        <li key={s.id}>
                          <a href={`#${s.id}`} className="-ml-px flex min-h-9 items-center border-l-2 border-transparent pl-4 text-[14.5px] text-label-secondary transition-colors hover:border-evergreen-600 hover:text-label-primary">
                            {s.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </nav>
                )}
                {related.length > 0 && (
                  <div className={sections.length > 0 ? "mt-8" : ""}>
                    <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">Related</p>
                    <ul className="mt-3 space-y-1">
                      {related.map((r) => (
                        <li key={r.href}>
                          <Link href={r.href} className="inline-flex min-h-9 items-center text-[14.5px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                            {r.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}

/** One titled part of a reading page. */
export function ReadingSection({ id, title, children, className = "" }: { id: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`scroll-mt-28 [&+section]:mt-12 ${className}`}>
      <h2 id={`${id}-title`} className="hp-heading text-[26px] sm:text-[30px]">
        {title}
      </h2>
      <div className="mt-4 space-y-4 text-[16.5px] leading-relaxed text-label-secondary [&_strong]:font-semibold [&_strong]:text-label-primary">{children}</div>
    </section>
  );
}

/** A plain list in a reading page, with quiet markers. */
export function ReadingList({ items, tone = "evergreen" }: { items: ReactNode[]; tone?: "evergreen" | "terracotta" }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3">
          <span aria-hidden className={`mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full ${tone === "terracotta" ? "bg-terracotta-400" : "bg-evergreen-600"}`} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
