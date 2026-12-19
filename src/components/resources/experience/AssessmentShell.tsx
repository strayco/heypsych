/**
 * An assessment page (PHQ-9, GAD-7, ASRS, ASSIST): before, during, after.
 *
 * Before: where you are, what the questionnaire is and measures, how long
 * it takes and who it is for; what it asks, what it cannot do, and that it
 * is private; where a question asks about self-harm, that help is there
 * before you reach it. During and after: the questionnaire and its result
 * (AssessmentQuestionnaire), scored exactly as before. Then, for anyone who
 * wants them, how it is scored, its evidence and its copyright, and every
 * question to read before starting.
 *
 * HeyPsych gives information, not care: no one sees the answers, and the
 * page says so where it matters.
 */

import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import type { AssessmentShellView } from "@/domains/resources/experience/assessment";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { AssessmentQuestionnaire } from "./AssessmentQuestionnaire";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function AssessmentShell({ shell: x, entity }: { shell: AssessmentShellView; entity: any }) {
  const takes = x.duration ? x.duration.replace(/(\d)-(\d)/g, "$1–$2") : null;
  const facts = [
    takes ? { label: "Takes", value: takes } : null,
    { label: "Questions", value: `${x.questions}${x.selfReport ? ", answered by you" : ""}` },
    x.ageRange ? { label: "For", value: x.ageRange } : null,
  ].filter((g): g is { label: string; value: string } => Boolean(g));
  const qualities = [x.validated ? "Validated questionnaire" : null, x.free ? "Free" : null].filter(Boolean);
  const condition = x.screensFor[0] ?? null;

  return (
    <div className="bg-canvas">
      <header>
        <div className="mx-auto max-w-[1320px] px-5 pb-8 pt-6 sm:px-8 sm:pt-8 lg:pb-10">
          <Breadcrumbs
            trail={[
              { label: "Understand", href: "/conditions" },
              { label: "Assessments", href: "/resources/assessments-screeners" },
            ]}
            current={x.name}
          />
          <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
            <div className="min-w-0">
              <h1>
                <span className={`${x.name.length <= 16 ? "hp-display" : "hp-title"} block`}>{x.name}</span>
                {x.fullName && <span className="mt-2 block font-sans text-[19px] font-normal leading-snug tracking-normal text-label-secondary sm:text-[21px]">{x.fullName}</span>}
              </h1>
              {x.summary && <p className="hp-lede mt-5 max-w-[42rem] text-label-primary">{x.summary}</p>}
              {(condition || qualities.length > 0) && (
                <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14.5px] text-label-tertiary">
                  {condition && (
                    <span>
                      Used to screen for{" "}
                      <Link href={condition.href} className="font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                        {condition.name}
                      </Link>
                    </span>
                  )}
                  {condition && qualities.length > 0 && <span aria-hidden>·</span>}
                  {qualities.length > 0 && <span>{qualities.join(" · ")}</span>}
                </p>
              )}
            </div>
            <dl className="border-t border-separator">
              {facts.map((g) => (
                <div key={g.label} className="flex items-baseline justify-between gap-4 border-b border-separator py-3.5">
                  <dt className="text-[14px] text-label-tertiary">{g.label}</dt>
                  <dd className="text-right text-[16px] font-medium leading-snug text-label-primary">{g.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        <div className="mx-auto max-w-[760px]">
          {/* Before you start --------------------------------------------- */}
          <section aria-labelledby="before-title" className="border-t border-separator pt-8">
            <h2 id="before-title" className="sr-only">
              Before you start
            </h2>
            <dl className="grid gap-5 sm:grid-cols-3 sm:gap-6">
              {x.instructions && (
                <div>
                  <dt className="text-[13.5px] font-semibold text-label-primary">What it asks</dt>
                  <dd className="mt-1 text-[15px] leading-relaxed text-label-secondary">{x.instructions}</dd>
                </div>
              )}
              <div>
                <dt className="text-[13.5px] font-semibold text-label-primary">What it can’t do</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-label-secondary">It does not diagnose. A score is something specific to bring to a conversation with a clinician.</dd>
              </div>
              <div>
                <dt className="text-[13.5px] font-semibold text-label-primary">Private</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-label-secondary">Your answers stay in this browser and disappear when you leave. Nothing is saved or sent, and no one sees them.</dd>
              </div>
            </dl>
            {x.safetyItems.length > 0 && (
              <p className="mt-6 flex items-start gap-3 rounded-2xl bg-terracotta-50 px-5 py-4 text-[15px] leading-relaxed text-label-primary ring-1 ring-terracotta-100">
                <Phone aria-hidden className="mt-1 h-4 w-4 shrink-0 text-terracotta-700" />
                <span>
                  One question asks about thoughts of self-harm. If you’re having them now, help is available any time:{" "}
                  <a href="tel:988" className="font-semibold underline decoration-terracotta-300 underline-offset-4">
                    call or text 988
                  </a>
                  .
                </span>
              </p>
            )}
          </section>

          {/* During and after ------------------------------------------------ */}
          <section id="questionnaire" aria-label={`${x.name} questionnaire`} className="mt-9 scroll-mt-24">
            <AssessmentQuestionnaire entity={entity} view={x} />
          </section>

          {/* For anyone who wants the detail ----------------------------------- */}
          <section aria-labelledby="about-title" className="mt-16 border-t border-separator pt-8">
            <h2 id="about-title" className="hp-heading">
              About the {x.name}
            </h2>
            <div className="mt-5 divide-y divide-[var(--color-separator)] border-y border-separator">
              <details className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16.5px] font-medium text-label-primary hover:text-evergreen-800 [&::-webkit-details-marker]:hidden">
                  Every question, before you start
                  <span aria-hidden className="text-[20px] leading-none text-label-tertiary transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none">
                    +
                  </span>
                </summary>
                <ol className="space-y-2 pb-5 pl-6 text-[15.5px] leading-relaxed text-label-secondary [list-style:decimal]">
                  {x.items.map((q) => (
                    <li key={q.key}>{q.text}</li>
                  ))}
                </ol>
              </details>
              {(x.scoring || x.psychometrics.length > 0) && (
                <details className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16.5px] font-medium text-label-primary hover:text-evergreen-800 [&::-webkit-details-marker]:hidden">
                    How it is scored, and its evidence
                    <span aria-hidden className="text-[20px] leading-none text-label-tertiary transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none">
                      +
                    </span>
                  </summary>
                  <div className="space-y-5 pb-6">
                    {x.scoring && <p className="text-[15.5px] leading-relaxed text-label-secondary">{x.scoring}</p>}
                    {x.psychometrics.length > 0 && (
                      <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
                        {x.psychometrics.map((p) => (
                          <div key={p.label} className="flex items-baseline justify-between gap-4 border-b border-separator py-2">
                            <dt className="text-[14.5px] text-label-tertiary">{p.label}</dt>
                            <dd className="text-right text-[15px] text-label-primary">{p.value}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {x.forWhom.length > 0 && <p className="text-[14.5px] text-label-tertiary">Used with: {x.forWhom.join(", ")}.</p>}
                  </div>
                </details>
              )}
              {x.references.length > 0 && (
                <details className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16.5px] font-medium text-label-primary hover:text-evergreen-800 [&::-webkit-details-marker]:hidden">
                    References
                    <span aria-hidden className="text-[20px] leading-none text-label-tertiary transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none">
                      +
                    </span>
                  </summary>
                  <ol className="space-y-3 pb-5">
                    {x.references.map((r) => (
                      <li key={r.text} className="text-[14.5px] leading-relaxed text-label-secondary">
                        {r.text}{" "}
                        {r.href && (
                          <a href={r.href} target="_blank" rel="noopener noreferrer" className="hp-link break-all">
                            {r.href.replace(/^https?:\/\//, "")}
                          </a>
                        )}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </div>
            {x.copyright && <p className="mt-5 text-[13.5px] leading-relaxed text-label-tertiary">{x.copyright}</p>}
            <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14.5px]">
              <span className="text-label-tertiary">Educational information from HeyPsych, which does not provide care.</span>
              <Link href="/resources/assessments-screeners" className="inline-flex min-h-10 items-center gap-1.5 font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                All assessments <ArrowRight aria-hidden className="h-3.5 w-3.5" />
              </Link>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
