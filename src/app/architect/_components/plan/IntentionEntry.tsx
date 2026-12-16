"use client";

/**
 * Where a plan begins: what the clinician is deciding, in their own words.
 * One choice opens that practice already worked out; nothing is asked
 * first that the plan cannot show the consequence of later.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import type { ClinicalRole } from "@/domains/architect/schemas/fingerprint";
import type { PlanIntention } from "@/domains/architect/schemas/practice-project";
import { INTENTIONS, ROLE_CHOICES } from "@/domains/architect/plan";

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
    <section className="mx-auto grid w-full max-w-[1200px] gap-x-20 gap-y-8 px-5 pb-24 pt-10 [grid-template-areas:'head'_'list'_'role'] sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pt-20 lg:[grid-template-areas:'head_list'_'role_list'] lg:[grid-template-rows:auto_1fr]">
      <div className="[grid-area:head]">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">Practice Architect</p>
        <h1 className="mt-3 font-display text-[44px] leading-[1.02] tracking-[-0.02em] text-label-primary sm:text-[58px]">What are you planning?</h1>
        <p className="mt-5 max-w-[30rem] text-[17px] leading-relaxed text-label-secondary">
          Choose the decision in front of you. Practice Architect opens that practice already worked out (what it would earn, what it takes, what runs it) and shows what every change would do before you make it.
        </p>
      </div>
      <div className="[grid-area:role]">
        <fieldset>
          <legend className="text-[13px] font-medium text-label-secondary">You are a</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {ROLE_CHOICES.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={role === r.id}
                onClick={() => setRole(r.id)}
                className={`rounded-full border px-3.5 py-1.5 text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  role === r.id ? "border-label-primary bg-label-primary text-white" : "border-separator bg-surface text-label-primary hover:border-label-tertiary"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </fieldset>
        {failed && (
          <p role="alert" className="mt-6 max-w-[30rem] rounded-2xl border border-caution-border bg-caution-tint px-4 py-3 text-[14px] text-label-primary">
            The product catalog did not load, so a plan cannot be worked out yet. Reload the page to try again.
          </p>
        )}
        <p className="mt-9 max-w-[30rem] text-[13px] leading-relaxed text-label-tertiary">
          Every plan starts from example figures, marked as examples until you set your own. What you enter stays in this browser.
        </p>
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

      <ul className="self-start border-t border-label-primary/80 [grid-area:list]">
        {INTENTIONS.map((intention) => (
          <li key={intention.id} className="border-b border-separator">
            <button
              type="button"
              onClick={() => choose(intention.id)}
              disabled={waiting || failed}
              className="group grid w-full grid-cols-[1fr_auto] items-center gap-x-6 py-6 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-canvas sm:py-7"
            >
              <span>
                <span className="block font-display text-[27px] leading-tight tracking-[-0.01em] text-label-primary transition-colors group-hover:text-accent-700 sm:text-[32px]">
                  {intention.title}
                </span>
                <span className="mt-1.5 block text-[15px] leading-snug text-label-secondary">{intention.promise}</span>
              </span>
              {waiting && chosen === intention.id ? (
                <Loader2 aria-label="Opening" className="h-5 w-5 animate-spin text-label-tertiary" />
              ) : (
                <ArrowRight aria-hidden className="h-5 w-5 text-label-quaternary transition-transform group-hover:translate-x-1 group-hover:text-accent-700" />
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
