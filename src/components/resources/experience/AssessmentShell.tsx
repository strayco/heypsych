/**
 * Assessment page shell (PHQ-9, GAD-7, ASRS, ASSIST)
 *
 * In the reference language: where you are, what the questionnaire is and
 * how long it takes, then the questionnaire itself, exactly as before, with
 * who it is used with, what it can't do and the privacy note beside it.
 */

import Link from "next/link";
import { Lock, Phone } from "lucide-react";
import type { AssessmentShellView } from "@/domains/resources/experience/assessment";
import { Waves } from "@/components/illustrations/Waves";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { AssessmentQuestionnaire } from "./AssessmentQuestionnaire";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function AssessmentShell({ shell: x, entity }: { shell: AssessmentShellView; entity: any }) {
  const glance = [
    x.duration ? { label: "Takes", value: x.duration.replace(/(\d)-(\d)/g, "$1–$2") } : null,
    { label: "Questions", value: `${x.questions}${x.selfReport ? ", answered by you" : ""}` },
    x.ageRange ? { label: "For", value: x.ageRange } : null,
  ].filter((g): g is { label: string; value: string } => Boolean(g));
  const qualities = ["Self-check", x.validated ? "Validated questionnaire" : null, x.free ? "Free" : null].filter(Boolean);

  return (
    <div className="bg-canvas">
      <header className="relative isolate overflow-hidden">
        <Waves tone="sky" seed={x.name} className="absolute right-0 top-0 -z-10 h-[130px] w-full opacity-70 sm:h-[280px] sm:w-[62%] sm:opacity-95 [mask-image:linear-gradient(to_right,transparent,black_40%)]" />
        <div className="mx-auto max-w-[1320px] px-5 pb-10 pt-6 sm:px-8 sm:pt-8">
          <Breadcrumbs
            trail={[
              { label: "Understand", href: "/conditions" },
              { label: "Assessments", href: "/resources/assessments-screeners" },
            ]}
            current={x.name}
          />
          <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-sky-800">{qualities.join(" · ")}</p>
              <h1 className="hp-display mt-3 text-[52px] sm:text-[76px] lg:text-[88px]">{x.name}</h1>
              {x.fullName && <p className="mt-2 text-[18px] text-label-secondary sm:text-[20px]">{x.fullName}</p>}
              {x.summary && <p className="mt-5 max-w-[42rem] text-[18px] leading-relaxed text-label-primary sm:text-[19px]">{x.summary}</p>}
              <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-3">
                <a href="#questionnaire" className="inline-flex min-h-12 items-center rounded-full bg-evergreen-800 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-evergreen-900">
                  Start the questions
                </a>
                <p className="text-[14px] text-label-secondary">Your answers stay on this page. Nothing is saved or sent.</p>
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-2 sm:gap-2.5 lg:grid-cols-1">
              {glance.map((g) => (
                <div key={g.label} className="rounded-[18px] bg-surface/90 p-3 ring-1 ring-separator sm:rounded-[20px] sm:p-5">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-sky-800 sm:text-[12px]">{g.label}</dt>
                  <dd className="mt-1.5 text-[14px] leading-snug text-label-primary sm:text-[16px]">{g.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14">
          <section id="questionnaire" aria-label={`${x.name} questionnaire`} className="min-w-0 scroll-mt-24 space-y-6">
            <AssessmentQuestionnaire entity={entity} />
          </section>

          <aside aria-label="About this questionnaire" className="mt-10 lg:mt-0">
            <div className="space-y-3 lg:sticky lg:top-24">
              <div className="rounded-[22px] bg-evergreen-50 p-5 ring-1 ring-evergreen-100">
                <p className="flex items-center gap-2 text-[15.5px] font-semibold text-label-primary">
                  <Lock aria-hidden className="h-4 w-4 text-evergreen-700" /> Private by design
                </p>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-label-secondary">
                  Your answers and score are worked out in your browser and disappear when you leave the page. There is no account and nothing is stored. A score is a starting point for a conversation with a clinician, not a diagnosis.
                </p>
              </div>
              {x.forWhom.length > 0 && (
                <div className="rounded-[22px] bg-surface p-5 ring-1 ring-separator">
                  <h2 data-heading="sans" className="text-[12px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">
                    Used with
                  </h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-label-primary">{x.forWhom.join(" · ")}</p>
                </div>
              )}
              {x.limitations.length > 0 && (
                <div className="rounded-[22px] bg-surface p-5 ring-1 ring-separator">
                  <h2 data-heading="sans" className="text-[12px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">
                    What it can&apos;t do
                  </h2>
                  <ul className="mt-2.5 space-y-2">
                    {x.limitations.map((l) => (
                      <li key={l} className="flex gap-2.5 text-[14.5px] leading-snug text-label-primary">
                        <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta-400" />
                        {l}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <a href="tel:988" className="flex items-center gap-3 rounded-[22px] bg-terracotta-50 p-4 text-[14.5px] text-label-primary ring-1 ring-terracotta-100 hover:ring-terracotta-200">
                <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-terracotta-400 text-white">
                  <Phone className="h-4 w-4" />
                </span>
                <span>
                  Thoughts of harming yourself? <span className="font-semibold underline decoration-terracotta-300 underline-offset-4">Call or text 988</span>, any time.
                </span>
              </a>
              <Link href="/resources/assessments-screeners" className="inline-flex min-h-10 items-center px-1 text-[14.5px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                All assessments
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
