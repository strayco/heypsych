"use client";

/**
 * The numbers that matter most for this practice: the sensitivity engine
 * ranks every assumption by how far it moves a year's operating profit, and
 * the top ones are offered here to set, one step at a time. Setting one
 * makes it the clinician's own; everything else stays an example until
 * they change it in the full model.
 */

import { Minus, Plus } from "lucide-react";
import {
  computeEconomics,
  confirmAssumption,
  formatDollars,
  formatPercent,
  sensitivity,
  type AssumptionKey,
  type EconomicsAssumptions,
  type FixedMonthly,
} from "@/domains/practice-economics";
import type { DerivedPracticeModel } from "@/domains/architect/services/practice-model";

interface Control {
  id: string;
  label: string;
  value: string;
  key: AssumptionKey;
  swingCents: number;
  /** One press, in words ("$5", "1 session", "1 point"). */
  stepText: string;
  step: (a: EconomicsAssumptions, d: -1 | 1) => EconomicsAssumptions;
  atMin?: boolean;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function controlsFor(model: DerivedPracticeModel): Control[] {
  const a = model.assumptions;
  const out: Control[] = [];
  for (const driver of sensitivity(a, model.technology)) {
    if (driver.id === "sessions") {
      const g = a.clinicians[0];
      out.push({
        id: "sessions",
        label: a.clinicians.length > 1 || g.count > 1 ? "Sessions booked a week, each" : "Sessions booked a week",
        value: String(Math.round(g.sessionsPerWeek * 10) / 10),
        key: "clinicians",
        swingCents: driver.swingCents,
        stepText: "1 session",
        atMin: g.sessionsPerWeek <= 1,
        step: (x, d) => ({ ...x, clinicians: x.clinicians.map((c) => ({ ...c, sessionsPerWeek: clamp(Math.round(c.sessionsPerWeek) + d, 1, 60) })) }),
      });
    } else if (driver.id === "rate") {
      const p = [...a.payers].sort((x, y) => y.share - x.share)[0];
      out.push({
        id: "rate",
        label: p.kind === "insurance" ? "Insurance pays per session" : "Your fee per session",
        value: formatDollars(p.ratePerSessionCents),
        key: "payers",
        swingCents: driver.swingCents,
        stepText: "$5",
        atMin: p.ratePerSessionCents <= 500,
        step: (x, d) => ({ ...x, payers: x.payers.map((q) => (q.id === p.id ? { ...q, ratePerSessionCents: clamp(q.ratePerSessionCents + d * 500, 0, 10_000_000) } : q)) }),
      });
    } else if (driver.id === "no-show") {
      out.push({
        id: "no-show",
        label: "Sessions missed",
        value: formatPercent(a.noShowRate),
        key: "attendance",
        swingCents: driver.swingCents,
        stepText: "1 point",
        atMin: a.noShowRate <= 0,
        step: (x, d) => ({ ...x, noShowRate: clamp(Math.round((x.noShowRate + d * 0.01) * 100) / 100, 0, 0.9) }),
      });
    } else if (driver.id === "pay") {
      const g = a.clinicians.find((c) => c.pay.kind === "percent-of-collections");
      if (g && g.pay.kind === "percent-of-collections") {
        const rate = g.pay.rate;
        out.push({
          id: "pay",
          label: "Associates keep",
          value: formatPercent(rate),
          key: "clinicians",
          swingCents: driver.swingCents,
          stepText: "5 points",
          atMin: rate <= 0,
          step: (x, d) => ({
            ...x,
            clinicians: x.clinicians.map((c) => (c.id === g.id && c.pay.kind === "percent-of-collections" ? { ...c, pay: { ...c.pay, rate: clamp(Math.round((c.pay.rate + d * 0.05) * 100) / 100, 0, 1) } } : c)),
          }),
        });
      }
    } else if (driver.id === "fixed") {
      const entries = (Object.entries(a.fixedMonthly) as [keyof FixedMonthly, number | null][]).filter(([, v]) => v !== null && v > 0);
      const [key, cents] = entries.sort((x, y) => (y[1] ?? 0) - (x[1] ?? 0))[0] ?? [];
      if (key && cents) {
        const labels: Record<keyof FixedMonthly, string> = { rent: "Office rent a month", staff: "Staff a month", malpractice: "Malpractice a month", marketing: "Marketing a month", other: "Other costs a month" };
        out.push({
          id: `fixed-${key}`,
          label: labels[key],
          value: formatDollars(cents),
          key,
          swingCents: driver.swingCents,
          stepText: "$100 a month",
          atMin: cents <= 0,
          step: (x, d) => ({ ...x, fixedMonthly: { ...x.fixedMonthly, [key]: clamp((x.fixedMonthly[key] ?? 0) + d * 10_000, 0, 1_000_000_00) } }),
        });
      }
    }
    if (out.length >= 3) break;
  }
  // What one press does, from the engine itself (not the ranking's ±10%).
  const profit = (x: EconomicsAssumptions) => {
    const r = computeEconomics(x, model.technology);
    return r.status === "complete" ? r.figures.annual.operatingProfitCents : null;
  };
  const base = profit(a);
  return out.map((c) => {
    const up = profit(c.step(a, 1));
    return { ...c, swingCents: base !== null && up !== null ? Math.abs(up - base) : c.swingCents };
  });
}

export function KeyNumbers({
  model,
  onChange,
  onOpenModel,
  disabled = false,
  stacked = false,
}: {
  model: DerivedPracticeModel;
  onChange: (next: EconomicsAssumptions) => void;
  onOpenModel: () => void;
  disabled?: boolean;
  /** One column, for a narrow panel. */
  stacked?: boolean;
}) {
  const controls = controlsFor(model);
  if (controls.length === 0) return null;
  const confirmed = new Set(model.assumptions.confirmed);
  return (
    <section aria-labelledby="key-numbers-title">
      <h3 id="key-numbers-title" className="text-[13.5px] font-medium text-label-primary">
        The numbers that move this most{" "}
        <span className="font-normal text-label-tertiary">· ranked by how far each one moves a year</span>
      </h3>
      <ul className={`mt-4 grid gap-x-8 gap-y-5 ${stacked ? "" : "sm:grid-cols-3"} ${disabled ? "opacity-50" : ""}`}>
        {controls.map((c) => (
          <li key={c.id}>
            <span className="block text-[14px] text-label-primary">{c.label}</span>
            <span className="mt-1.5 flex items-center gap-2">
              <button
                type="button"
                aria-label={`Lower ${c.label.toLowerCase()}`}
                disabled={c.atMin || disabled}
                onClick={() => onChange(confirmAssumption(c.step(model.assumptions, -1), c.key))}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-separator bg-surface text-label-secondary hover:border-label-tertiary hover:text-label-primary disabled:opacity-40 sm:h-9 sm:w-9"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[4.5rem] text-center text-[17px] font-semibold tabular-nums text-label-primary" aria-live="polite">
                {c.value}
              </span>
              <button
                type="button"
                aria-label={`Raise ${c.label.toLowerCase()}`}
                disabled={disabled}
                onClick={() => onChange(confirmAssumption(c.step(model.assumptions, 1), c.key))}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-separator bg-surface text-label-secondary hover:border-label-tertiary hover:text-label-primary disabled:opacity-40 sm:h-9 sm:w-9"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </span>
            <span className="mt-1 block text-[12px] text-label-tertiary">
              {confirmed.has(c.key) ? "Yours" : "Example"} · each {c.stepText} is {formatDollars(c.swingCents)} a year
            </span>
          </li>
        ))}
      </ul>
      {disabled && <p className="mt-2 text-[12.5px] text-label-tertiary">Apply or cancel the change first; these set your practice’s own numbers.</p>}
      <button type="button" onClick={onOpenModel} className="mt-3 text-[13.5px] font-medium text-accent-700 hover:underline">
        Every number in the model
      </button>
    </section>
  );
}
