"use client";

/**
 * Treatment options by condition: pick a condition, see its usual first
 * choices as its guidelines name them (medicines and psychological
 * treatments, in the guideline's order, never a ranking), the basis with
 * its sources, and the way on: compare the first two, the condition's own
 * page of options, the condition itself. Every condition is a visible button
 * (no hidden overflow); the panel says what changed, politely.
 */

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ConditionOption } from "@/domains/hubs/condition-options";

const KIND: Record<string, string> = { medication: "Medicines", therapy: "Psychological treatments", interventional: "Procedures", alternative: "Complementary approaches", supplement: "Supplements" };

const inSentence = (label: string) => (/^[A-Z]{2,}/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1));

export function ConditionOptions({ options, title, lede, id = "options" }: { options: ConditionOption[]; title: string; lede: string; id?: string }) {
  const base = useId();
  const [picked, setPicked] = useState(options[0]?.slug ?? null);
  const current = options.find((o) => o.slug === picked) ?? options[0];
  if (!current) return null;
  // Groups in the order the guideline puts them: a psychological treatment first where it says so.
  const groups = [...new Set(current.choices.map((c) => c.modality))].map((m) => ({ modality: m, choices: current.choices.filter((c) => c.modality === m) }));
  const [a, b] = current.choices;
  return (
    <section aria-labelledby={`${id}-title`} className="mx-auto max-w-[1320px] px-5 pt-12 sm:px-8 sm:pt-16">
      <h2 id={`${id}-title`} className="hp-heading">
        {title}
      </h2>
      <p className="mt-2 max-w-[44rem] text-[16.5px] leading-relaxed text-label-secondary">{lede}</p>
      <div role="group" aria-label="Conditions" className="mt-6 flex flex-wrap gap-2">
        {options.map((o) => {
          const on = o.slug === current.slug;
          return (
            <button
              key={o.slug}
              type="button"
              aria-pressed={on}
              aria-controls={`${base}-panel`}
              onClick={() => setPicked(o.slug)}
              className={`inline-flex min-h-11 items-center rounded-full px-4 text-[15px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none ${
                on ? "bg-evergreen-800 text-white shadow-[0_6px_16px_rgba(23,71,52,0.22)]" : "bg-white text-label-primary ring-1 ring-separator-opaque hover:ring-evergreen-300"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>

      <div id={`${base}-panel`} aria-live="polite" className="mt-6 rounded-[26px] bg-white p-6 ring-1 ring-separator shadow-[0_1px_2px_rgba(74,67,54,0.05),0_12px_32px_rgba(74,67,54,0.06)] sm:p-8 lg:p-10">
        <div className="grid gap-x-14 gap-y-9 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-label-tertiary">Usual first choices</p>
            <h3 className="mt-1 font-display text-[28px] font-semibold leading-tight text-label-primary sm:text-[32px]">{current.label}</h3>
            <div className={`mt-6 grid gap-x-10 gap-y-7 ${groups.length > 1 ? "md:grid-cols-2" : ""}`}>
              {groups.map((g) => (
                <div key={g.modality}>
                  <p className="text-[14px] font-semibold text-label-primary">{KIND[g.modality] ?? "Treatments"}</p>
                  <ul className="mt-2 border-t border-separator">
                    {g.choices.map((c) => (
                      <li key={c.slug} className="border-b border-separator">
                        <Link href={`/treatments/${c.slug}`} className="group block py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent">
                          <span className="flex items-center justify-between gap-3">
                            <span className="text-[16.5px] font-semibold text-label-primary group-hover:text-evergreen-800">{c.name}</span>
                            <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700 motion-reduce:transition-none" />
                          </span>
                          {/* A medicine's names and class fit a line; a therapy's definition is for wider screens (its page has it). */}
                          {c.summary && <span className={`mt-0.5 text-[14.5px] leading-snug text-label-secondary ${c.modality === "medication" ? "block" : "hidden md:block"}`}>{c.summary}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-7 flex flex-wrap gap-x-7 gap-y-1">
              {a && b && current.compareHref && (
                <Link href={current.compareHref} className="group inline-flex min-h-11 items-center gap-1.5 text-[15.5px] font-semibold text-evergreen-700 hover:text-evergreen-900">
                  Compare {inSentence(a.name)} and {inSentence(b.name)} <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </Link>
              )}
              <Link href={`/conditions/${current.slug}#treatment`} className="group inline-flex min-h-11 items-center gap-1.5 text-[15.5px] font-semibold text-evergreen-700 hover:text-evergreen-900">
                Every option for {inSentence(current.label)} <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
              </Link>
            </div>
          </div>
          <aside aria-label="The guideline basis" className="self-start rounded-[20px] bg-canvas p-5 ring-1 ring-separator sm:p-6">
            <p className="text-[13px] font-semibold text-label-tertiary">Why these, and in this order</p>
            <p className="mt-2 text-[15px] leading-relaxed text-label-primary">{current.basis}</p>
            <p className="mt-3 text-[14px] leading-relaxed text-label-secondary">
              {current.sources.map((s, i) => (
                <span key={s.url}>
                  <a href={s.url} rel="noopener noreferrer" target="_blank" className="hp-link">
                    {s.label}
                  </a>
                  {i < current.sources.length - 1 ? "; " : ""}
                </span>
              ))}
            </p>
            <p className="mt-4 border-t border-separator pt-3 text-[13.5px] leading-relaxed text-label-secondary">Which one fits depends on the person and is worked out with a clinician.</p>
          </aside>
        </div>
      </div>
    </section>
  );
}
