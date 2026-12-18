/**
 * The whole set for a need, on request: closed until asked for, then every
 * option as a row, narrowed in place. A native disclosure, so it opens
 * without JavaScript and the full list is always in the page.
 */

import { ChevronDown } from "lucide-react";
import type { FinderApp, PayId } from "@/domains/patient-tools/finder/model";
import { OptionList } from "./shelves/OptionList";

export function AllOptions({ apps, label, hidePay, showNeeds = true }: { apps: FinderApp[]; label: string; hidePay?: PayId; showNeeds?: boolean }) {
  return (
    <details className="group rounded-[24px] bg-white ring-1 ring-separator">
      <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-4 rounded-[24px] px-5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-7 [&::-webkit-details-marker]:hidden">
        <h2 data-heading="sans" className="hp-subheading">
          {label} <span className="font-normal text-label-tertiary tabular-nums">({apps.length})</span>
        </h2>
        <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-label-tertiary transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="px-5 pb-6 sm:px-7">
        <OptionList apps={apps} hidePay={hidePay} showNeeds={showNeeds} />
      </div>
    </details>
  );
}
