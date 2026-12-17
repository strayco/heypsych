/**
 * What a record says about a need, as a small labelled mark. Every status
 * has its own word and shape, so none can be read as another: "not in our
 * records" is drawn open and neutral, never as a no; "partly" never looks
 * like "included". Colour only repeats what the word says.
 */

import { Ban, Check, CircleDashed, CircleHelp, Layers, Link2, Plus } from "lucide-react";
import type { CoverageStatus as Status } from "@/domains/landscape/compare-core";
import { STATUS_LABEL, STATUS_MEANING } from "@/domains/landscape/compare-core";

const LOOK: Record<Status, { icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean; strokeWidth?: number }>; className: string }> = {
  included: { icon: Check, className: "bg-botanical-100 text-botanical-800" },
  partly: { icon: CircleDashed, className: "bg-caution-50 text-caution-800 ring-1 ring-caution-200" },
  "add-on": { icon: Plus, className: "bg-mist-100 text-mist-700" },
  integration: { icon: Link2, className: "bg-sky-50 text-sky-700 ring-1 ring-sky-100" },
  plans: { icon: Layers, className: "bg-teal-50 text-teal-800 ring-1 ring-teal-100" },
  unavailable: { icon: Ban, className: "bg-terracotta-50 text-terracotta-700" },
  unknown: { icon: CircleHelp, className: "border border-dashed border-label-tertiary/70 text-label-secondary" },
};

export function CoverageBadge({ status, label }: { status: Status; /** Overrides the status word, e.g. "Not verified". */ label?: string }) {
  const look = LOOK[status];
  const Icon = look.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[13.5px] font-medium leading-none ${look.className}`}>
      <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />
      {label ?? STATUS_LABEL[status]}
    </span>
  );
}

/** The statuses that appear on a page, each with its meaning. */
export function CoverageLegend({ statuses }: { statuses: Status[] }) {
  const shown = (Object.keys(STATUS_LABEL) as Status[]).filter((s) => statuses.includes(s));
  if (shown.length === 0) return null;
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
      {shown.map((s) => (
        <div key={s} className="flex items-start gap-3">
          <dt className="shrink-0">
            <CoverageBadge status={s} />
          </dt>
          <dd className="pt-0.5 text-[14px] leading-snug text-label-secondary">{STATUS_MEANING[s]}</dd>
        </div>
      ))}
    </dl>
  );
}
