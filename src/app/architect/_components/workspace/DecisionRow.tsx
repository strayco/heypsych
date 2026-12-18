"use client";

/**
 * The decisions a clinician brings, inside the workspace rather than before
 * it: each one turns the practice towards that question (what opening
 * takes, the month it draws level with a job, what it costs to run) or
 * previews the change across the practice (taking insurance, video
 * sessions, another clinician, other software, less admin work). The
 * practice stays as it is until a change is applied.
 */

import { Calculator, ClipboardCheck, DoorOpen, Repeat, ShieldCheck, Sprout, UserPlus, Video } from "lucide-react";
import type { EntryId } from "@/domains/architect/plan";
import type { IconType } from "./stage-ui";

export const DECISIONS: { id: EntryId; label: string; icon: IconType }[] = [
  { id: "start", label: "Start a practice", icon: Sprout },
  { id: "leave-job", label: "Leave a job", icon: DoorOpen },
  { id: "insurance", label: "Accept insurance", icon: ShieldCheck },
  { id: "telehealth", label: "Offer telehealth", icon: Video },
  { id: "add-clinician", label: "Add a clinician", icon: UserPlus },
  { id: "choose-tool", label: "Replace software", icon: Repeat },
  { id: "admin", label: "Reduce admin work", icon: ClipboardCheck },
  { id: "costs", label: "See what it costs", icon: Calculator },
];

export function DecisionRow({ active, done, onDecide }: { active: EntryId; /** Decisions the practice has already made (it takes insurance, it sees clients online). */ done: Partial<Record<EntryId, string>>; onDecide: (id: EntryId) => void }) {
  return (
    <nav aria-labelledby="decisions-title" className="print:hidden">
      <h2 id="decisions-title" data-heading="sans" className="text-[13px] font-semibold text-label-tertiary">
        What are you deciding?
      </h2>
      {/* relative: the visually hidden notes inside the buttons are absolutely positioned and must stay inside
          the scrolling row, or they widen the page on a phone. */}
      <ul className="relative -mx-5 mt-2.5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
        {DECISIONS.map((d) => {
          const on = d.id === active;
          return (
            <li key={d.id} className="shrink-0">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onDecide(d.id)}
                title={done[d.id]}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-[14.5px] font-medium ring-1 transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50 ${
                  on ? "bg-evergreen-800 text-white ring-evergreen-800" : "bg-white text-label-primary ring-separator hover:ring-evergreen-300"
                }`}
              >
                <d.icon aria-hidden className={`h-4 w-4 ${on ? "text-white" : "text-evergreen-700"}`} />
                {d.label}
                {done[d.id] && <span className="sr-only"> ({done[d.id]})</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
