/**
 * The opening of a condition reference: where you are, what it is called
 * (the short name large, the full name in the same heading), what it is in
 * one plain sentence, and the review state the record actually shows. The
 * subject's own picture sits beside it on the subject's palette; it sets
 * recognition and never states a clinical fact.
 */

import Link from "next/link";
import { Phone } from "lucide-react";
import { Breadcrumbs, type Crumb } from "@/components/directory/DirectoryIntro";
import { Illustration } from "@/components/illustrations/Illustration";
import { ILLUSTRATIONS } from "@/lib/illustrations/registry";
import type { Subject } from "@/lib/illustrations/subjects";
import type { ReviewLine } from "@/domains/visual/condition-reference";

export function TitleBlock({
  name,
  short,
  definition,
  trail,
  subject,
  review,
  crisis,
}: {
  name: string;
  /** The short name, when the record has one ("ADHD"). */
  short: string | null;
  definition: string | null;
  trail: Crumb[];
  subject: Subject;
  review: ReviewLine;
  /** Conditions where suicide risk is part of the picture show the crisis line here, not only in the footer. */
  crisis: boolean;
}) {
  const art = ILLUSTRATIONS[subject.illustration];
  const heading = short ?? name;
  // One display line per page: short names carry the display size; long
  // names use the title size so a phone is not filled by the heading.
  const role = heading.length <= 16 ? "hp-display" : "hp-title";
  const meta = [
    review.reviewed ? `Reviewed ${review.reviewed}` : null,
    review.updated ? `updated ${review.updated}` : null,
  ].filter(Boolean);

  return (
    <header className="relative">
      {/* Phone: the picture as a band across the top. */}
      <div aria-hidden className="relative h-[124px] overflow-hidden md:hidden" style={{ background: subject.palette.ground, ["--focus" as string]: art.focus }}>
        <Illustration id={subject.illustration} priority className="h-full w-full object-cover [object-position:var(--focus)]" sizes="100vw" />
        <span className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-b from-transparent to-canvas" />
      </div>

      <div className="mx-auto max-w-[1320px] px-5 pb-8 pt-4 sm:px-8 md:pt-8 lg:pb-10">
        <div className="md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,300px)] md:items-center md:gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:gap-16">
          <div className="min-w-0">
            <Breadcrumbs trail={trail} current={heading} />
            <h1 className="mt-4 md:mt-6">
              <span className={`${role} block`}>{heading}</span>
              {short && <span className="mt-3 block font-sans text-[19px] font-normal leading-snug tracking-normal text-label-secondary sm:text-[22px]">{name}</span>}
            </h1>
            {definition && <p className="hp-lede mt-5 max-w-[44rem] text-label-primary">{definition}</p>}
            {(meta.length > 0 || review.sources > 0) && (
              <p className="mt-5 text-[14px] leading-relaxed text-label-tertiary">
                {meta.length > 0 && <span className="mr-2 block sm:inline">{meta.join(", ")}</span>}
                <span className="inline-flex flex-wrap items-center gap-x-2">
                  {review.sources > 0 && (
                    <>
                      {meta.length > 0 && (
                        <span aria-hidden className="hidden sm:inline">
                          ·
                        </span>
                      )}
                      <a href="#cd-references" className="underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
                        {review.sources} {review.sources === 1 ? "source" : "sources"}
                      </a>
                    </>
                  )}
                  {meta.length > 0 && (
                    <>
                      <span aria-hidden className={review.sources > 0 ? "" : "hidden sm:inline"}>
                        ·
                      </span>
                      <Link href="/about/review-methodology" className="underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
                        How we review
                      </Link>
                    </>
                  )}
                </span>
              </p>
            )}
            {crisis && (
              <p className="mt-5 inline-flex items-start gap-2.5 rounded-2xl bg-terracotta-50 px-4 py-2.5 text-[14.5px] leading-snug text-label-primary ring-1 ring-terracotta-100">
                <Phone aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-700" />
                <span>
                  Thinking about suicide, or worried about someone?{" "}
                  <a href="tel:988" className="font-semibold underline decoration-terracotta-300 underline-offset-4">
                    Call or text 988
                  </a>{" "}
                  (US), any time.
                </span>
              </p>
            )}
          </div>
          {/* Tablet up: the picture beside the title. */}
          <div aria-hidden className="relative hidden aspect-[4/3] overflow-hidden rounded-[28px] md:block lg:aspect-[2/1]" style={{ background: subject.palette.ground, ["--focus" as string]: art.focus }}>
            <Illustration id={subject.illustration} priority className="h-full w-full object-cover [object-position:var(--focus)]" sizes="(min-width: 1024px) 520px, 300px" />
          </div>
        </div>
      </div>
    </header>
  );
}
