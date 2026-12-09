"use client";

/**
 * The practice at a glance, on every perspective except Numbers (which shows
 * the full result). Four figures from the one derived model, each opening
 * the perspective that explains it, and what the last change moved.
 */

import { useEffect, useRef, useState } from "react";
import type { DerivedPracticeModel } from "@/domains/architect/services/practice-model";
import type { WorldState } from "@/domains/architect/world/world-state";
import { formatDollars, formatSessions } from "@/domains/practice-economics";

type Perspective = "blueprint" | "setups" | "numbers" | "plan";

interface Snapshot {
  software: number;
  profit: number | null;
  breakEven: number | null;
}

function snapshot(model: DerivedPracticeModel): Snapshot {
  const f = model.economics.status === "complete" ? model.economics.figures : null;
  return {
    software: model.technology.knownMonthlyCents,
    profit: f?.annual.operatingProfitCents ?? null,
    breakEven: f?.breakEven.sessionsPerWeek ?? null,
  };
}

function describe(a: Snapshot, b: Snapshot): string | null {
  const parts: string[] = [];
  if (a.software !== b.software) parts.push(`software ${b.software > a.software ? "+" : "−"}${formatDollars(Math.abs(b.software - a.software))}/mo`);
  if (a.profit !== null && b.profit !== null && Math.abs(b.profit - a.profit) >= 100) {
    parts.push(`operating profit ${b.profit > a.profit ? "+" : "−"}${formatDollars(Math.abs(b.profit - a.profit))}/yr`);
  }
  if (a.breakEven !== null && b.breakEven !== null && Math.abs(b.breakEven - a.breakEven) >= 0.05) {
    parts.push(`break-even ${b.breakEven > a.breakEven ? "+" : "−"}${formatSessions(Math.abs(b.breakEven - a.breakEven))} sessions/wk`);
  }
  return parts.length ? parts.join(" · ") : null;
}

export function PracticePulse({
  model,
  world,
  onOpen,
}: {
  model: DerivedPracticeModel;
  world: WorldState;
  onOpen: (p: Perspective) => void;
}) {
  const current = snapshot(model);
  const previous = useRef<Snapshot | null>(null);
  const [change, setChange] = useState<string | null>(null);
  useEffect(() => {
    if (previous.current) {
      const d = describe(previous.current, current);
      if (d) setChange(d);
    }
    previous.current = current;
    // Compare by value: a new model object with the same figures is no change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.software, current.profit, current.breakEven]);

  const f = model.economics.status === "complete" ? model.economics.figures : null;
  const examples = model.economics.status === "complete" && model.economics.examples.length > 0;
  const unpriced = model.technology.unpricedCount;

  const item = (label: string, value: string, target: Perspective, note?: string) => (
    <button type="button" onClick={() => onOpen(target)} className="group min-w-0 self-start text-left">
      <span className="block text-[12px] text-label-tertiary">{label}</span>
      <span className="block truncate text-[15px] font-semibold tabular-nums text-label-primary group-hover:underline">{value}</span>
      {note && <span className="block truncate text-[12px] text-label-tertiary">{note}</span>}
    </button>
  );

  return (
    <section aria-label="Your practice at a glance" className="mx-auto w-full max-w-[1600px] px-5 pt-3">
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-separator pb-3 sm:grid-cols-4">
        {item("Software", `${formatDollars(model.technology.knownMonthlyCents)}/mo`, "setups", unpriced ? `+ ${unpriced} without a published price` : `priced for ${model.headcount} ${model.headcount === 1 ? "clinician" : "clinicians"}`)}
        {item("Operating profit", f ? `${formatDollars(f.annual.operatingProfitCents)}/yr` : "—", "numbers", examples ? "uses example values" : "before owner pay and tax")}
        {item("Break-even", f?.breakEven.sessionsPerWeek != null ? `${formatSessions(f.breakEven.sessionsPerWeek)} sessions/wk` : "—", "numbers")}
        {item("Decided", `${world.resolvedCount} of ${world.applicableCount} functions`, "blueprint")}
      </div>
      <p aria-live="polite" className="min-h-[1.5rem] pt-1.5 text-[13px] text-label-secondary">
        {change && <><span className="font-medium text-label-primary">Last change:</span> {change}</>}
      </p>
    </section>
  );
}
