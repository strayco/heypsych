"use client";

/**
 * Assessments & screeners (/resources/assessments-screeners).
 *
 * Each screener as a thing you can take: what it is called, what it is for,
 * how many questions, how long, who it is for, then a way in. Every fact is
 * the record's own; anything the record doesn't state is left out rather
 * than guessed. The tinted ground is the topic of what it screens for.
 * A condition filter and paging appear once the catalog is large enough to
 * need them.
 */

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Info, X } from "lucide-react";
import type { Entity } from "@/lib/types/database";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { TONE_STYLE } from "@/components/directory/tone";
import { Waves, toneFor } from "@/components/illustrations/Waves";

interface ScreensFor {
  name: string;
  href: string;
  topic: string | null;
}

interface AssessmentsClientProps {
  assessments: Entity[];
  /** Condition (or topic) slug → its name, page and topic. */
  screensFor?: Record<string, ScreensFor>;
}

/** Show the condition filter only when there are enough screeners to filter. */
const FILTER_FROM = 7;
const PAGE = 20;

const humanize = (slug: string) => slug.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

export function AssessmentsClient({ assessments, screensFor = {} }: AssessmentsClientProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE);
  const [selectedCondition, setSelectedCondition] = useState<string>("all");

  // Unique conditions across items - only from conditions field
  const conditions = useMemo(() => {
    const set = new Set<string>();
    for (const a of assessments) {
      const d = (a?.data ?? {}) as Record<string, unknown>;
      const list = Array.isArray(d.conditions) ? (d.conditions as unknown[]) : [];
      list.forEach((v) => typeof v === "string" && set.add(v));
    }
    return Array.from(set).sort();
  }, [assessments]);

  // Filter + sort visible list
  const filteredAssessments = useMemo(() => {
    const out = assessments.filter((a) => {
      if (selectedCondition === "all") return true;
      const d = (a?.data ?? {}) as Record<string, unknown>;
      const list = Array.isArray(d.conditions) ? (d.conditions as unknown[]) : [];
      return list.includes(selectedCondition);
    });
    const orderOf = (a: Entity) => {
      const meta = (a?.metadata ?? {}) as Record<string, unknown>;
      const data = (a?.data ?? {}) as Record<string, unknown>;
      return Number(meta.order ?? data.order ?? 999999);
    };
    return [...out].sort((a, b) => orderOf(a) - orderOf(b));
  }, [assessments, selectedCondition]);

  const nameFor = (slug: string) => screensFor[slug]?.name ?? humanize(slug);

  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title="Assessments & screeners"
        tone="sky"
        seed="assessments"
        trail={[{ label: "Understand", href: "/conditions" }]}
        current="Assessments"
        description="Short, validated questionnaires for common conditions, explained. A screener can't diagnose anything, but it can help you put words to what you're experiencing before an appointment."
        compact
      />

      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        {conditions.length > 1 && assessments.length >= FILTER_FROM && (
          <div className="mb-8">
            <p className="text-[14px] font-medium text-label-secondary">Screens for</p>
            <div role="group" aria-label="Filter by condition" className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
              {["all", ...conditions].map((c) => {
                const on = selectedCondition === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      setSelectedCondition(c);
                      setVisibleCount(PAGE);
                    }}
                    aria-pressed={on}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-medium transition-colors ${
                      on ? "bg-evergreen-800 text-white" : "bg-surface text-label-primary ring-1 ring-separator hover:ring-evergreen-300"
                    }`}
                  >
                    {on && c !== "all" && <Check aria-hidden className="h-3.5 w-3.5" />}
                    {c === "all" ? "All conditions" : nameFor(c)}
                  </button>
                );
              })}
              {selectedCondition !== "all" && (
                <button type="button" onClick={() => setSelectedCondition("all")} className="inline-flex min-h-10 items-center gap-1.5 px-3 text-[14px] font-medium text-evergreen-700">
                  <X aria-hidden className="h-4 w-4" /> Clear
                </button>
              )}
            </div>
            <p aria-live="polite" className="mt-3 text-[13.5px] text-label-tertiary">
              Showing {filteredAssessments.length} of {assessments.length}
            </p>
          </div>
        )}

        {filteredAssessments.length > 0 ? (
          <ul className="grid gap-3 sm:gap-4 lg:grid-cols-2">
            {filteredAssessments.slice(0, visibleCount).map((a, index) => {
              const d = (a?.data ?? {}) as Record<string, unknown>;
              const name = text(a?.name) ?? text(d.name) ?? "Untitled assessment";
              const fullName = text(d.full_name) ?? text(d.fullName);
              const description = text(d.summary) ?? (typeof d.description === "string" ? text(d.description) : null) ?? text(a?.description);
              const duration = text(d.duration);
              const ageRange = text(d.age_range) ?? text(d.ageRange);
              const questions = Array.isArray(d.items) && d.items.length > 0 ? d.items.length : null;
              const conditionSlugs = (Array.isArray(d.conditions) ? (d.conditions as unknown[]) : []).filter((v): v is string => typeof v === "string");
              const topic = conditionSlugs.map((c) => screensFor[c]?.topic).find(Boolean) ?? null;
              const tone = toneFor(topic);
              const t = TONE_STYLE[tone];
              const slug = a?.slug ?? `assessment-${index}`;
              const facts = [
                questions !== null ? { label: "Questions", value: String(questions) } : null,
                duration ? { label: "Time", value: duration.replace(/(\d)-(\d)/g, "$1–$2") } : null,
                ageRange ? { label: "For", value: ageRange } : null,
              ].filter((f): f is { label: string; value: string } => Boolean(f));
              const qualities = [d.validated === true ? "Validated" : null, d.free === true ? "Free to use" : null].filter(Boolean);

              return (
                <li key={slug} className={`relative isolate flex flex-col overflow-hidden rounded-[28px] p-6 ring-1 ring-black/[0.04] sm:p-8 ${t.ground}`}>
                  <Waves tone={tone} seed={slug} className="pointer-events-none absolute right-0 top-0 -z-10 h-[38%] w-[70%] opacity-80 [mask-image:linear-gradient(to_right,transparent,black_60%)]" />
                  <h2 className="hp-title text-[36px] sm:text-[46px]">
                    <Link href={`/resources/${slug}`} className="after:absolute after:inset-0 after:-z-10 after:content-[''] focus-visible:outline-none">
                      {name}
                    </Link>
                  </h2>
                  {fullName && fullName !== name && <p className="mt-1 max-w-[30rem] text-[15.5px] text-label-secondary">{fullName}</p>}
                  {description && <p className="mt-5 line-clamp-3 max-w-[36rem] text-[15.5px] leading-relaxed text-label-primary">{description}</p>}

                  {facts.length > 0 && (
                    <dl className="mt-6 grid max-w-[32rem] grid-cols-3 gap-3">
                      {facts.map((f) => (
                        <div key={f.label} className="rounded-[18px] bg-surface/75 px-4 py-3">
                          <dt className="text-[12px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">{f.label}</dt>
                          <dd className={`mt-1 leading-tight text-label-primary ${f.label === "Questions" ? "hp-heading text-[28px]" : "text-[15px] font-medium"}`}>{f.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  <div className="relative z-10 mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 sm:mt-auto sm:pt-6">
                    <Link href={`/resources/${slug}`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-evergreen-800 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-evergreen-900">
                      Take the {name} <ArrowRight aria-hidden className="h-4 w-4" />
                    </Link>
                    {conditionSlugs.length > 0 && (
                      <p className="text-[14px] text-label-secondary">
                        For{" "}
                        {conditionSlugs.map((c, i) => (
                          <React.Fragment key={c}>
                            {i > 0 && ", "}
                            {screensFor[c] ? (
                              <Link href={screensFor[c].href} className={`font-medium underline decoration-black/15 underline-offset-4 hover:decoration-current ${t.ink}`}>
                                {screensFor[c].name}
                              </Link>
                            ) : (
                              humanize(c)
                            )}
                          </React.Fragment>
                        ))}
                      </p>
                    )}
                  </div>
                  {qualities.length > 0 && <p className="relative z-10 mt-4 text-[13px] text-label-tertiary">{qualities.join(" · ")}</p>}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="rounded-[28px] bg-ivory px-6 py-12 text-center">
            <h2 className="hp-heading text-[26px]">No screeners for that condition yet</h2>
            <p className="mt-2 text-[15px] text-label-secondary">Clear the filter to see them all.</p>
            <button type="button" onClick={() => setSelectedCondition("all")} className="mt-5 inline-flex min-h-11 items-center rounded-full bg-evergreen-800 px-5 text-[15px] font-semibold text-white">
              Show all screeners
            </button>
          </div>
        )}

        {filteredAssessments.length > visibleCount && (
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => setVisibleCount((n) => n + PAGE)} className="inline-flex min-h-11 items-center rounded-full bg-surface px-5 text-[15px] font-medium text-label-primary ring-1 ring-separator-opaque">
              Load more ({filteredAssessments.length - visibleCount} remaining)
            </button>
            <button type="button" onClick={() => setVisibleCount(filteredAssessments.length)} className="inline-flex min-h-11 items-center px-4 text-[15px] font-medium text-evergreen-700">
              Show all {filteredAssessments.length}
            </button>
          </div>
        )}
        {filteredAssessments.length > PAGE && visibleCount >= filteredAssessments.length && (
          <div className="mt-8 text-center">
            <button type="button" onClick={() => setVisibleCount(PAGE)} className="inline-flex min-h-11 items-center px-4 text-[15px] font-medium text-evergreen-700">
              Show fewer
            </button>
          </div>
        )}

        {/* Before you start ------------------------------------------------------- */}
        <aside aria-label="Before you start" className="mt-10 grid gap-4 rounded-[26px] bg-ivory p-6 sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center lg:gap-8">
          <Info aria-hidden className="hidden h-6 w-6 text-label-secondary lg:block" />
          <p className="max-w-3xl text-[15px] leading-relaxed text-label-secondary">
            <span className="font-semibold text-label-primary">For education, not diagnosis.</span> These screening tools do not provide a diagnosis and should not replace consultation with a qualified healthcare professional. If you&apos;re experiencing mental health concerns, please consult with a licensed clinician.
          </p>
          <a href="tel:988" className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full bg-terracotta-50 px-5 text-[14.5px] font-semibold text-terracotta-800 ring-1 ring-terracotta-200 hover:ring-terracotta-300 lg:self-center">
            Thoughts of harming yourself? Call or text 988
          </a>
        </aside>
      </div>
    </div>
  );
}
