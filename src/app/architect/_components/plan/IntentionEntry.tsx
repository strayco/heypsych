"use client";

/**
 * Where a plan begins: what the clinician is deciding, in their own words.
 * One choice opens that practice already worked out; nothing is asked
 * first that the plan cannot show the consequence of later.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, DoorOpen, Layers, Loader2, Puzzle, Sprout, UserPlus } from "lucide-react";
import type { ClinicalRole } from "@/domains/architect/schemas/fingerprint";
import type { PlanIntention } from "@/domains/architect/schemas/practice-project";
import { INTENTIONS, ROLE_CHOICES } from "@/domains/architect/plan";

/** Each decision's tile: a tint from the palette and an icon for the move it makes. */
const TILE: Record<PlanIntention, { icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>; tile: string; badge: string }> = {
  start: { icon: Sprout, tile: "bg-botanical-50 ring-botanical-200 hover:ring-botanical-400", badge: "bg-botanical-100 text-botanical-800" },
  "leave-job": { icon: DoorOpen, tile: "bg-terracotta-50 ring-terracotta-200 hover:ring-terracotta-400", badge: "bg-terracotta-100 text-terracotta-800" },
  "add-clinician": { icon: UserPlus, tile: "bg-sky-50 ring-sky-200 hover:ring-sky-400", badge: "bg-sky-100 text-sky-800" },
  software: { icon: Layers, tile: "bg-mist-50 ring-mist-200 hover:ring-mist-400", badge: "bg-mist-100 text-mist-800" },
  "choose-tool": { icon: Puzzle, tile: "bg-ivory ring-ivory-deep hover:ring-evergreen-300", badge: "bg-white text-evergreen-800" },
};

export function IntentionEntry({ ready, failed = false, onChoose }: { ready: boolean; failed?: boolean; onChoose: (intention: PlanIntention, role: ClinicalRole) => void }) {
  const [role, setRole] = useState<ClinicalRole>("therapist");
  const [chosen, setChosen] = useState<PlanIntention | null>(null);
  const waiting = chosen !== null && !ready;

  const fired = useRef(false);
  const choose = (id: PlanIntention) => setChosen(id);
  // Open the plan once the catalog is in (at once, unless it is still loading).
  useEffect(() => {
    if (!chosen || !ready || fired.current) return;
    fired.current = true;
    onChoose(chosen, role);
  }, [chosen, ready, role, onChoose]);

  return (
    <section className="mx-auto grid w-full max-w-[1240px] gap-x-16 gap-y-8 px-5 pb-24 pt-10 [grid-template-areas:'head'_'role'_'list'_'notes'] sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pt-16 lg:[grid-template-areas:'head_list'_'role_list'_'notes_list'] lg:[grid-template-rows:auto_auto_1fr]">
      <div className="[grid-area:head]">
        <p className="hp-eyebrow">Practice Architect</p>
        <h1 className="hp-display mt-3 text-[44px] sm:text-[58px]">What are you planning?</h1>
        <p className="hp-lede mt-5 max-w-[30rem]">
          Choose the decision in front of you. Practice Architect opens that practice already worked out (what it would earn, what it takes, what runs it) and shows what every change would do before you make it.
        </p>
      </div>
      <fieldset className="[grid-area:role]">
        <legend className="text-[13px] font-medium text-label-secondary">You are a</legend>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {ROLE_CHOICES.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={role === r.id}
              onClick={() => setRole(r.id)}
              className={`rounded-full px-3.5 py-1.5 text-[14px] ring-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                role === r.id ? "bg-evergreen-800 font-medium text-white ring-evergreen-800" : "bg-white text-label-primary ring-separator hover:ring-evergreen-300"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        {failed && (
          <p role="alert" className="mt-6 max-w-[30rem] rounded-2xl border border-caution-border bg-caution-tint px-4 py-3 text-[14px] text-label-primary">
            The product catalog did not load, so a plan cannot be worked out yet. Reload the page to try again.
          </p>
        )}
      </fieldset>
      <div className="[grid-area:notes]">
        <p className="max-w-[30rem] text-[13px] leading-relaxed text-label-tertiary">Every plan starts from example figures, marked as examples until you set your own. What you enter stays in this browser.</p>
        <p className="mt-4 max-w-[30rem] text-[13px] leading-relaxed text-label-tertiary">
          Want to see the whole field first?{" "}
          <Link href="/explore" className="font-medium text-label-secondary underline decoration-separator underline-offset-4 hover:text-label-primary">
            Explore the work of a practice and what does it
          </Link>
          . Looking for care rather than running a practice?{" "}
          <Link href="/browse" className="font-medium text-label-secondary underline decoration-separator underline-offset-4 hover:text-label-primary">
            Start with conditions and treatments
          </Link>
          .
        </p>
      </div>

      <ul className="grid gap-3 self-start [grid-area:list] sm:grid-cols-2">
        {INTENTIONS.map((intention, i) => {
          const t = TILE[intention.id];
          return (
            <li key={intention.id} className={i === 0 ? "sm:col-span-2" : undefined}>
              <button
                type="button"
                onClick={() => choose(intention.id)}
                disabled={waiting || failed}
                className={`group flex h-full w-full items-start gap-4 rounded-[24px] p-5 text-left ring-1 transition-[box-shadow,transform] duration-200 hover:-translate-y-px hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default disabled:hover:translate-y-0 sm:flex-col sm:gap-0 sm:p-6 ${t.tile}`}
              >
                <span className="flex shrink-0 items-start justify-between gap-3 sm:w-full">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${t.badge}`}>
                    <t.icon aria-hidden className="h-5 w-5" />
                  </span>
                  {waiting && chosen === intention.id ? (
                    <Loader2 aria-label="Opening" className="hidden h-5 w-5 animate-spin text-label-tertiary sm:block" />
                  ) : (
                    <ArrowRight aria-hidden className="hidden h-5 w-5 text-label-tertiary transition-transform group-hover:translate-x-1 group-hover:text-evergreen-800 sm:block" />
                  )}
                </span>
                <span className="min-w-0 flex-1 sm:mt-5">
                  <span className={`block font-display leading-tight tracking-[-0.01em] text-label-primary ${i === 0 ? "text-[25px] sm:text-[30px]" : "text-[22px] sm:text-[25px]"}`}>{intention.title}</span>
                  <span className="mt-1.5 block text-[14.5px] leading-snug text-label-secondary">{intention.promise}</span>
                </span>
                {waiting && chosen === intention.id ? (
                  <Loader2 aria-label="Opening" className="mt-1 h-5 w-5 shrink-0 animate-spin text-label-tertiary sm:hidden" />
                ) : (
                  <ArrowRight aria-hidden className="mt-1 h-5 w-5 shrink-0 text-label-tertiary sm:hidden" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
