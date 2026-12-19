"use client";

/**
 * What a treatment is used for, as a ladder: the uses its record flags as
 * FDA-approved, the uses it lists without an approval flag (approval
 * unknown, never assumed either way), and off-label uses, each tier with
 * its own mark and one line on what it means. Pick a use to read how the
 * record says it is used for it, then go on to that condition and its
 * other treatment options. Every use is one tap; the whole map fits a
 * screen however many uses a record lists.
 */

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

export interface IndicationUse {
  key: string;
  label: string;
  /** The condition's page, when it has one. */
  slug: string | null;
  context: string | null;
}

export interface IndicationTier {
  id: "approved" | "other" | "offlabel" | "main" | "extra";
  label: string;
  /** What being in this tier means, in one line. */
  note: string | null;
  /** How this tier's status reads beside one use. */
  status: string;
  mark: "check" | "dot" | "ring";
  uses: IndicationUse[];
}

/** "About panic disorder", but "About PTSD": a condition named inside a sentence. */
function aboutName(label: string): string {
  const name = label.replace(/\s*\([^()]*\)\s*$/, "");
  return /^[A-Z][a-z]/.test(name) && !/^[A-Z][a-z]+[–-][A-Z]/.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name;
}

function Mark({ mark, on }: { mark: IndicationTier["mark"]; on: boolean }) {
  if (mark === "check") {
    return (
      <span aria-hidden className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ${on ? "bg-white text-evergreen-800" : "bg-evergreen-700 text-white"}`}>
        <Check className="h-3 w-3" strokeWidth={3} />
      </span>
    );
  }
  if (mark === "dot") return <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${on ? "bg-white" : "bg-evergreen-500"}`} />;
  return <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ring-[1.5px] ring-inset ${on ? "ring-white" : "ring-label-tertiary"}`} />;
}

export function Indications({ tiers }: { tiers: IndicationTier[] }) {
  const base = useId();
  const all = tiers.flatMap((t) => t.uses.map((u) => ({ use: u, tier: t })));
  const start = all.find((a) => a.use.context) ?? all[0];
  const [picked, setPicked] = useState(start ? start.use.key : null);
  const current = all.find((a) => a.use.key === picked) ?? start;
  if (!current) return null;
  const { use, tier } = current;
  return (
    <div>
      <div className="grid gap-y-6">
        {tiers.map((t) => (
          <div key={t.id} role="group" aria-labelledby={`${base}-${t.id}`} className="grid gap-x-8 gap-y-3 xl:grid-cols-[11rem_minmax(0,1fr)]">
            <div>
              <p id={`${base}-${t.id}`} className="flex items-center gap-2 text-[14.5px] font-semibold text-label-primary">
                <Mark mark={t.mark} on={false} />
                {t.label} <span className="hp-figures font-normal text-label-tertiary">· {t.uses.length}</span>
              </p>
              {t.note && <p className="mt-1 text-[13.5px] leading-snug text-label-secondary xl:pr-2">{t.note}</p>}
            </div>
            <ul className="flex flex-wrap gap-2">
              {t.uses.map((u) => {
                const on = u.key === use.key;
                return (
                  <li key={u.key}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setPicked(u.key)}
                      className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-left text-[15px] font-medium leading-snug transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none ${
                        on ? "bg-evergreen-800 text-white shadow-[0_6px_16px_rgba(23,71,52,0.22)]" : "bg-canvas text-label-primary ring-1 ring-separator-opaque hover:bg-white hover:ring-evergreen-300"
                      }`}
                    >
                      <Mark mark={t.mark} on={on} />
                      {u.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <div aria-live="polite" className="mt-7 rounded-[20px] bg-canvas px-5 py-5 ring-1 ring-separator sm:px-6">
        <p className="text-[13px] font-semibold text-label-tertiary">{tier.status}</p>
        <p className="mt-1 font-display text-[22px] font-semibold leading-tight text-label-primary">{use.label}</p>
        {use.context ? (
          <p className="mt-2 text-[16px] leading-relaxed text-label-primary">{use.context}</p>
        ) : (
          <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">The record names this use without more detail about it.</p>
        )}
        {use.slug && (
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
            <Link href={`/conditions/${use.slug}`} className="group inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-evergreen-700 hover:text-evergreen-900">
              About {aboutName(use.label)} <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </Link>
            <Link href={`/conditions/${use.slug}#treatment`} className="group inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-evergreen-700 hover:text-evergreen-900">
              Its treatment options, compared <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
