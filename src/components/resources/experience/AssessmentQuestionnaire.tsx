"use client";

/**
 * Taking a questionnaire, one question at a time, and its result.
 *
 * Scoring is exactly as before: the record goes through `runEngine` with the
 * same answer keys (the item's id, or q<number>) and the same response
 * options. Answers live in this component's state only: nothing is saved,
 * sent, logged or put in the address, and they disappear when the page is
 * left. No one sees them; HeyPsych gives information, not care.
 *
 * During: the question, its options as real radio buttons (arrow keys move
 * between them), Back and Next; a tap on an option moves on by itself, a
 * keyboard choice never does. When an answer raises the record's crisis
 * alert (PHQ-9 item 9), crisis resources appear right there, before
 * anything else, and stay first on the result.
 *
 * After: crisis resources first when indicated; then the score, the
 * questionnaire's own range for it, and the record's neutral explanation
 * (or a neutral line when the record's text is not); what a screening score
 * cannot tell you; and where to go next (the condition it screens for,
 * finding care). No diagnosis, advice, treatment recommendation or risk
 * judgement of HeyPsych's own.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, MessageSquare, Phone, Printer, RotateCcw } from "lucide-react";
import { runEngine } from "@/components/resource-renderers";
import { normalizeResource } from "@/components/resources/normalize-resource";
import type { AssessmentShellView } from "@/domains/resources/experience/assessment";
import type { AssessmentAlert } from "@/lib/assessments/engines";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Option = { value: number; label: string };
type Item = { key: string; text: string; set: string; note: string | null };

/** The questions and their options, read exactly as the previous renderer read them. */
function readItems(data: any): Item[] {
  const raw: any[] = Array.isArray(data.questions) ? data.questions : Array.isArray(data.items) ? data.items : [];
  return raw.map((q, i) => ({ key: q?.id || `q${i + 1}`, text: String(q?.text ?? ""), set: q?.response_set || "default", note: typeof q?.alert === "string" ? q.alert : null }));
}
function optionsFor(data: any, item: Item): Option[] {
  const ro = data.response_options || {};
  return Array.isArray(ro) ? ro : ro[item.set] || [];
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** The record's explanation when it is neutral (no diagnosis, advice or determination); otherwise a neutral line. */
const NOT_NEUTRAL = /recommend|medication|treatment|therapy|indicates|requires|intervention|likelihood|clinically significant|diagnostic threshold/i;
function explanation(text: unknown, band: string, total: number, name: string): string {
  if (typeof text === "string" && /not a diagnosis/.test(text) && !NOT_NEUTRAL.test(text)) return text;
  return `A score of ${total} is in the ${band.toLowerCase()} range on the ${name}. A screening score is not a diagnosis; a clinician can talk through what your answers mean for you.`;
}

/** The questionnaire's published bands ("0-4": "Minimal"), for the scale. */
function bandsOf(scoring: unknown): { min: number; max: number; label: string }[] {
  const bands = (scoring as { rules?: { severity?: { bands?: Record<string, string> } } } | undefined)?.rules?.severity?.bands;
  if (!bands || typeof bands !== "object") return [];
  return Object.entries(bands)
    .map(([range, label]) => {
      const [min, max] = range.split("-").map(Number);
      return { min, max, label: String(label) };
    })
    .filter((b) => Number.isFinite(b.min) && Number.isFinite(b.max) && b.max >= b.min)
    .sort((a, b) => a.min - b.min);
}

const crisisIn = (alerts: AssessmentAlert[] | undefined) => (alerts ?? []).some((a) => a.action === "show_crisis_resources");

/** Crisis resources. The heading names thoughts of self-harm only on a questionnaire that asks about them. */
function CrisisResources({ selfHarm, compact = false }: { selfHarm: boolean; compact?: boolean }) {
  return (
    <div role="alert" className={`rounded-[22px] bg-terracotta-50 ring-1 ring-terracotta-200 ${compact ? "p-5" : "p-6 sm:p-7"}`}>
      <p className={`font-semibold leading-snug text-terracotta-900 ${compact ? "text-[16.5px]" : "text-[18px] sm:text-[19px]"}`}>
        {selfHarm ? "If you’re having thoughts of harming yourself, help is available now" : "If you need support now, help is available any time"}
      </p>
      <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
        <li>
          <a href="tel:988" className="flex min-h-12 items-center gap-3 rounded-2xl bg-terracotta-600 px-4 text-[15.5px] font-semibold text-white hover:bg-terracotta-700">
            <Phone aria-hidden className="h-4 w-4 shrink-0" /> Call 988
          </a>
        </li>
        <li>
          <a href="sms:988" className="flex min-h-12 items-center gap-3 rounded-2xl bg-surface px-4 text-[15.5px] font-semibold text-label-primary ring-1 ring-terracotta-200 hover:ring-terracotta-300">
            <MessageSquare aria-hidden className="h-4 w-4 shrink-0 text-terracotta-700" /> Text 988
          </a>
        </li>
      </ul>
      <p className="mt-3 text-[15px] leading-relaxed text-label-primary">
        988 Suicide &amp; Crisis Lifeline, free and confidential, 24/7 (US). Or{" "}
        <a href="sms:741741&body=HOME" className="font-semibold underline decoration-terracotta-300 underline-offset-4">
          text HOME to 741741
        </a>{" "}
        for the Crisis Text Line, 24/7.
      </p>
      <p className="mt-2 text-[15px] font-semibold text-terracotta-900">In immediate danger, call 911.</p>
    </div>
  );
}

/** Where a total sits among the questionnaire's own bands. Drawn only from the record's bands. */
function ScoreScale({ bands, score }: { bands: { min: number; max: number; label: string }[]; score: number }) {
  if (bands.length < 2) return null;
  const lo = bands[0].min;
  const hi = bands[bands.length - 1].max;
  const span = Math.max(1, hi - lo + 1);
  const at = Math.min(Math.max(score, lo), hi);
  const pct = ((at - lo + 0.5) / span) * 100;
  return (
    <figure className="mt-6">
      <div aria-hidden className="relative">
        <div className="flex h-2.5 gap-[3px] overflow-hidden rounded-full">
          {bands.map((b) => {
            const on = score >= b.min && score <= b.max;
            return <div key={b.label} style={{ width: `${((b.max - b.min + 1) / span) * 100}%` }} className={on ? "bg-evergreen-700" : "bg-fill-tertiary"} />;
          })}
        </div>
        <span className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-evergreen-700 bg-surface shadow-soft" style={{ left: `${pct}%` }} />
      </div>
      <figcaption>
        {/* A phone: the bands as a list, the score's own marked; wider: each band's name under its segment. */}
        <ol className="mt-4 grid grid-cols-2 gap-x-5 gap-y-1.5 sm:hidden">
          {bands.map((b) => {
            const on = score >= b.min && score <= b.max;
            return (
              <li key={b.label} className={`flex items-baseline justify-between gap-2 text-[13.5px] leading-snug ${on ? "font-semibold text-label-primary" : "text-label-tertiary"}`}>
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${on ? "bg-evergreen-700" : "bg-fill-secondary"}`} />
                  {b.label}
                </span>
                <span className="hp-figures shrink-0">
                  {b.min}–{b.max}
                </span>
              </li>
            );
          })}
        </ol>
        <ol className="mt-3 hidden gap-[3px] sm:flex">
          {bands.map((b) => {
            const on = score >= b.min && score <= b.max;
            return (
              <li key={b.label} style={{ width: `${((b.max - b.min + 1) / span) * 100}%` }} className={`min-w-0 text-[12.5px] leading-tight sm:text-[13px] ${on ? "font-semibold text-label-primary" : "text-label-tertiary"}`}>
                <span className="block">{b.label}</span>
                <span className="hp-figures mt-0.5 block">
                  {b.min}–{b.max}
                </span>
              </li>
            );
          })}
        </ol>
      </figcaption>
    </figure>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function AssessmentQuestionnaire({ entity, view }: { entity: any; view: AssessmentShellView }) {
  const data = useMemo(() => normalizeResource(entity), [entity]);
  const items = useMemo(() => readItems(data), [data]);
  const [phase, setPhase] = useState<"before" | "during" | "after">("before");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [crisisAt, setCrisisAt] = useState<string | null>(null);
  const viaPointer = useRef(false);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const regionRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  // Answers are health data: never logged, never stored. The same engine call as before.
  const result = useMemo(() => runEngine(data, answers), [data, answers]);
  const crisis = crisisIn(result.alerts);
  const selfHarm = view.safetyItems.length > 0;
  const total = items.length;
  const item = items[index];
  const options = item ? optionsFor(data, item) : [];
  const answered = item ? answers[item.key] !== undefined : false;
  const done = total > 0 && items.every((q) => answers[q.key] !== undefined);

  // A new question or the result takes focus, so it is announced; the first view does not move.
  useEffect(() => {
    if (!moved.current) return;
    (phase === "after" ? resultRef.current : headingRef.current)?.focus({ preventScroll: true });
    const target = regionRef.current;
    if (target && target.getBoundingClientRect().top < 64) target.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [index, phase]);
  useEffect(() => () => {
    if (advance.current) clearTimeout(advance.current);
  }, []);

  const go = (to: number) => {
    if (advance.current) clearTimeout(advance.current);
    moved.current = true;
    setIndex(to);
  };
  const start = () => {
    moved.current = true;
    setPhase("during");
    setIndex(0);
  };
  const finish = () => {
    if (advance.current) clearTimeout(advance.current);
    moved.current = true;
    setPhase("after");
  };
  const restart = () => {
    moved.current = true;
    setAnswers({});
    setCrisisAt(null);
    setIndex(0);
    setPhase("during");
  };

  const choose = (value: number) => {
    if (!item) return;
    const next = { ...answers, [item.key]: value };
    setAnswers(next);
    // The engine decides whether this answer calls for crisis resources; they then show on this question.
    const raises = crisisIn(runEngine(data, next).alerts) && !crisisIn(runEngine(data, answers).alerts);
    if (raises) setCrisisAt(item.key);
    else if (crisisAt === item.key && !crisisIn(runEngine(data, next).alerts)) setCrisisAt(null);
    // A tap moves on by itself after a moment; a keyboard choice (arrow keys) never does; nor does an answer that brings up crisis resources.
    if (viaPointer.current && !raises && index < total - 1) {
      if (advance.current) clearTimeout(advance.current);
      advance.current = setTimeout(() => go(index + 1), 320);
    }
    viaPointer.current = false;
  };

  if (total === 0) return null;
  const progress = phase === "after" ? 100 : Math.round((Object.keys(answers).filter((k) => items.some((q) => q.key === k)).length / total) * 100);

  return (
    <div ref={regionRef} className="scroll-mt-24">
      {phase === "before" && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="button" onClick={start} className="inline-flex min-h-[3.25rem] items-center gap-2 rounded-full bg-evergreen-800 px-7 text-[16px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
            Start the {total} questions <ArrowRight aria-hidden className="h-4 w-4" />
          </button>
          <p className="text-[14.5px] text-label-secondary">{view.duration ? `About ${view.duration.replace(/(\d)-(\d)/g, "$1–$2")}. ` : ""}Nothing is saved or sent.</p>
        </div>
      )}

      {phase === "during" && item && (
        <form
          aria-label={`${view.name} questionnaire`}
          onSubmit={(e) => {
            e.preventDefault();
            if (!answered) return;
            if (index < total - 1) go(index + 1);
            else finish();
          }}
          className="rounded-[28px] bg-surface p-6 shadow-soft ring-1 ring-separator sm:p-9"
        >
          <div className="flex items-center justify-between gap-4">
            <p aria-live="polite" className="text-[14.5px] font-medium text-label-secondary">
              Question {index + 1} of {total}
            </p>
            {index > 0 && (
              <button type="button" onClick={() => go(index - 1)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[14.5px] font-medium text-label-secondary hover:bg-fill-quaternary hover:text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                <ArrowLeft aria-hidden className="h-4 w-4" /> Back
              </button>
            )}
          </div>
          <div aria-hidden className="mt-3 h-1.5 overflow-hidden rounded-full bg-fill-tertiary">
            <div className="h-full rounded-full bg-evergreen-700 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${progress}%` }} />
          </div>

          {view.instructions && <p className="mt-7 text-[15.5px] leading-relaxed text-label-secondary">{view.instructions}</p>}
          <h2 ref={headingRef} id={`q-${item.key}`} tabIndex={-1} className="mt-3 font-display text-[25px] font-semibold leading-[1.22] text-label-primary focus:outline-none sm:text-[30px]">
            {item.text}
          </h2>
          {item.note && <p className="mt-2.5 text-[15px] text-label-secondary">{item.note}</p>}

          <div role="radiogroup" aria-labelledby={`q-${item.key}`} className="mt-6 grid gap-2.5">
            {options.map((o) => {
              const on = answers[item.key] === o.value;
              return (
                <label
                  key={`${item.key}-${o.value}`}
                  onPointerDown={() => {
                    viaPointer.current = true;
                  }}
                  onClick={() => {
                    // Re-tapping the chosen option changes nothing: forget the tap so a later keyboard choice never moves on.
                    setTimeout(() => {
                      viaPointer.current = false;
                    }, 0);
                  }}
                  className={`flex min-h-14 cursor-pointer items-center gap-4 rounded-[18px] px-5 py-3 text-[16.5px] font-medium ring-1 transition-[background-color,box-shadow] duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent motion-reduce:transition-none ${
                    on ? "bg-evergreen-50 text-evergreen-900 ring-evergreen-600" : "bg-canvas text-label-primary ring-separator hover:ring-evergreen-300"
                  }`}
                >
                  <input type="radio" name={`answer-${item.key}`} value={o.value} checked={on} onChange={() => choose(o.value)} className="peer sr-only" />
                  <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-evergreen-700" : "border-separator-opaque"}`}>
                    {on && <span className="h-2.5 w-2.5 rounded-full bg-evergreen-700" />}
                  </span>
                  {o.label}
                </label>
              );
            })}
          </div>

          {crisisAt === item.key && crisis && (
            <div className="mt-6">
              <CrisisResources selfHarm={selfHarm} compact />
              <p className="mt-3 text-[14.5px] leading-relaxed text-label-secondary">You can carry on with the questions, or stop here. No one sees your answers.</p>
            </div>
          )}

          <div className="mt-8 flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={!answered}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-evergreen-800 px-6 text-[15.5px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-fill-secondary disabled:text-label-tertiary"
            >
              {index < total - 1 ? "Next" : "See your result"} <ArrowRight aria-hidden className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}

      {phase === "after" && done && (
        <Result view={view} data={data} result={result} crisis={crisis} selfHarm={selfHarm} headingRef={resultRef} onRestart={restart} onReview={() => go(0)} setPhase={setPhase} />
      )}
    </div>
  );
}

function Result({
  view,
  data,
  result,
  crisis,
  selfHarm,
  headingRef,
  onRestart,
  onReview,
  setPhase,
}: {
  view: AssessmentShellView;
  data: Record<string, unknown>;
  result: ReturnType<typeof runEngine>;
  crisis: boolean;
  selfHarm: boolean;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onRestart: () => void;
  onReview: () => void;
  setPhase: (p: "before" | "during" | "after") => void;
}) {
  const details = (result.details ?? {}) as Record<string, unknown>;
  const band = typeof details.band === "string" && details.band && details.band !== "Unknown" ? details.band : null;
  const interpretations = (data.clinical_interpretations ?? {}) as Record<string, unknown>;
  const bands = bandsOf(data.scoring);
  // Part totals the record's result panels name (ASRS: Part A, Part B, symptom domains): numbers only, no labels of judgement.
  const panels = Array.isArray((data.ui as { result_panels?: unknown } | undefined)?.result_panels) ? ((data.ui as { result_panels: unknown[] }).result_panels as { title?: string; rows?: { key: string; label: string; suffix?: string; format?: unknown }[] }[]) : [];
  const parts = panels.length > 1 ? panels.flatMap((p) => (p.rows ?? []).filter((r) => !r.format && /\/\d+$/.test(r.suffix ?? "") && typeof details[r.key] === "number" && r.key !== "total").map((r) => ({ label: r.label.replace(/\s+Total$/i, ""), value: details[r.key] as number, of: (r.suffix ?? "").replace("/", "") }))) : [];
  const condition = view.screensFor[0] ?? null;

  return (
    <section aria-labelledby="result-title" className="rounded-[28px] bg-surface p-6 shadow-soft ring-1 ring-separator sm:p-9">
      {crisis && (
        <div className="mb-8">
          <CrisisResources selfHarm={selfHarm} />
        </div>
      )}
      <h2 ref={headingRef} id="result-title" tabIndex={-1} className="hp-heading focus:outline-none">
        Your result
      </h2>
      <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="hp-figures font-display text-[52px] font-semibold leading-none text-label-primary sm:text-[64px]">{result.score}</span>
        <span className="text-[17px] text-label-secondary">of {result.max}</span>
        {band && <span className="ml-1 rounded-full bg-evergreen-50 px-3 py-1 text-[15px] font-semibold text-evergreen-900 ring-1 ring-evergreen-100">{band}</span>}
      </p>
      <ScoreScale bands={bands} score={result.score} />
      {band && <p className="mt-6 max-w-[40rem] text-[17px] leading-relaxed text-label-primary">{explanation(interpretations[band], band, result.score, view.name)}</p>}

      {parts.length > 0 && (
        <div className="mt-7">
          <h3 className="hp-subheading">How the total is made up</h3>
          <dl className="mt-3 grid gap-x-8 divide-y divide-[var(--color-separator)] border-y border-separator sm:grid-cols-2 sm:divide-y-0">
            {parts.map((p) => (
              <div key={p.label} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-[15px] text-label-secondary">{p.label}</dt>
                <dd className="hp-figures text-[15.5px] font-semibold text-label-primary">
                  {p.value} <span className="font-normal text-label-tertiary">of {p.of}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {view.limitations.length > 0 && (
        <div className="mt-8 border-t border-separator pt-6">
          <h3 className="hp-subheading">What a screening score cannot tell you</h3>
          <ul className="mt-3 space-y-2">
            {view.limitations.map((l) => (
              <li key={l} className="flex gap-3 text-[15.5px] leading-relaxed text-label-primary">
                <span aria-hidden className="mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full bg-label-tertiary" />
                {l}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-8 border-t border-separator pt-6">
        <h3 className="hp-subheading">Where to go from here</h3>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {condition && (
            <li>
              <Link href={condition.href} className="group flex h-full items-start justify-between gap-4 rounded-[20px] bg-canvas p-5 ring-1 ring-separator transition-shadow hover:shadow-elevated">
                <span>
                  <span className="block text-[16.5px] font-semibold text-label-primary group-hover:text-evergreen-800">About {condition.name}</span>
                  <span className="mt-1 block text-[14.5px] leading-snug text-label-secondary">What it can look like, how it is assessed and the treatment options.</span>
                </span>
                <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-evergreen-700" />
              </Link>
            </li>
          )}
          <li>
            <Link href="/find-support" className="group flex h-full items-start justify-between gap-4 rounded-[20px] bg-canvas p-5 ring-1 ring-separator transition-shadow hover:shadow-elevated">
              <span>
                <span className="block text-[16.5px] font-semibold text-label-primary group-hover:text-evergreen-800">Find care</span>
                <span className="mt-1 block text-[14.5px] leading-snug text-label-secondary">Psychiatrists, therapists, online care and support lines, and how to choose.</span>
              </span>
              <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-evergreen-700" />
            </Link>
          </li>
        </ul>
        <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-2">
          <button type="button" onClick={() => window.print()} className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-semibold text-evergreen-800 ring-1 ring-evergreen-200 hover:bg-evergreen-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <Printer aria-hidden className="h-4 w-4" /> Print or save for an appointment
          </button>
          <button
            type="button"
            onClick={() => {
              setPhase("during");
              onReview();
            }}
            className="inline-flex min-h-11 items-center px-4 text-[15px] font-medium text-label-secondary underline decoration-separator-opaque underline-offset-4 hover:text-label-primary"
          >
            Review your answers
          </button>
          <button type="button" onClick={onRestart} className="inline-flex min-h-11 items-center gap-1.5 px-4 text-[15px] font-medium text-label-secondary underline decoration-separator-opaque underline-offset-4 hover:text-label-primary">
            <RotateCcw aria-hidden className="h-3.5 w-3.5" /> Start again
          </button>
        </div>
        <p className="mt-5 text-[14px] leading-relaxed text-label-tertiary">This result is only on this page. Nothing was saved or sent, no one sees it, and it disappears when you leave.</p>
      </div>
    </section>
  );
}
