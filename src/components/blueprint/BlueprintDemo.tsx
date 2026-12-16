"use client";

/**
 * Interactive demonstration on the fictional sample practice.
 *
 * The same engine as Practice Architect and the paid report. Software cost
 * per headcount was computed on the server from the real catalog, so adding
 * a clinician here reprices per-seat tools exactly as it would for a real
 * practice. Nothing here is saved or sent.
 */

import { useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import {
  computeEconomics,
  formatDollars,
  formatPercent,
  formatSessions,
  type EconomicsAssumptions,
  type EconomicsFigures,
} from "@/domains/practice-economics";
import { technologyFromSummary } from "@/domains/practice-economics/bridge";
import { explainCostChange } from "@/domains/architect/services/cost-explanation";
import type { ProjectCostSummary } from "@/domains/architect/services/project-summary-service";

function Slider({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[14px] text-label-secondary">
          {label}
        </label>
        <output htmlFor={id} className="text-[15px] font-semibold tabular-nums text-label-primary">
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 h-8 w-full accent-[var(--color-accent)]"
      />
    </div>
  );
}

export function BlueprintDemo({
  base,
  costByHeadcount,
}: {
  base: EconomicsAssumptions;
  /** Software cost summaries priced on the server for 1–10 clinicians. */
  costByHeadcount: Record<number, ProjectCostSummary>;
}) {
  const ownerSessions = base.clinicians[0].sessionsPerWeek;
  const [associates, setAssociates] = useState(base.clinicians[1]?.count ?? 0);
  const [sessions, setSessions] = useState(base.clinicians[1]?.sessionsPerWeek ?? 24);
  const [fee, setFee] = useState(base.payers.find((p) => p.kind === "private-pay")?.ratePerSessionCents ?? 16_500);
  const [insuranceShare, setInsuranceShare] = useState(base.payers.find((p) => p.kind === "insurance")?.share ?? 0.5);
  const [split, setSplit] = useState(base.clinicians[1]?.pay.kind === "percent-of-collections" ? base.clinicians[1].pay.rate : 0.6);

  const assumptions: EconomicsAssumptions = useMemo(
    () => ({
      ...base,
      clinicians: [
        { ...base.clinicians[0], sessionsPerWeek: Math.min(ownerSessions, sessions) },
        ...(associates > 0
          ? [{ ...(base.clinicians[1] ?? base.clinicians[0]), id: "associates", label: "Associate therapists", count: associates, sessionsPerWeek: sessions, pay: { kind: "percent-of-collections" as const, rate: split } }]
          : []),
      ],
      payers: base.payers.map((p) =>
        p.kind === "insurance" ? { ...p, share: insuranceShare } : { ...p, share: 1 - insuranceShare, ratePerSessionCents: fee }
      ),
    }),
    [base, associates, sessions, fee, insuranceShare, split, ownerSessions]
  );
  const headcount = 1 + associates;
  const costSummary = costByHeadcount[headcount] ?? costByHeadcount[1];
  const tech = technologyFromSummary(costSummary);
  const result = computeEconomics(assumptions, tech);

  // The figures just before the last control moved, and which control it was.
  const [last, setLast] = useState<{ figures: EconomicsFigures; label: string; headcount: number } | null>(null);

  const record = (label: string, apply: () => void) => {
    // Keep the baseline from before the first tick of a drag, so the line
    // reports the whole move rather than the last pixel of it.
    if (result.status === "complete" && last?.label !== label) setLast({ figures: result.figures, label, headcount });
    apply();
  };

  // Describe the effect of the last control moved, against the figures
  // before it moved.
  const describe = (now: EconomicsFigures) => {
    const before = last;
    if (!before) return null;
    const profit = now.annual.operatingProfitCents - before.figures.annual.operatingProfitCents;
    const software = now.technology.knownMonthlyCents - before.figures.technology.knownMonthlyCents;
    const be0 = before.figures.breakEven.sessionsPerWeek;
    const be1 = now.breakEven.sessionsPerWeek;
    const parts = [`operating profit ${profit >= 0 ? "+" : "−"}${formatDollars(Math.abs(profit))}`];
    if (software !== 0) parts.push(`software ${software > 0 ? "+" : "−"}${formatDollars(Math.abs(software))}/month`);
    if (be0 !== null && be1 !== null && Math.abs(be1 - be0) >= 0.05) parts.push(`break-even ${be1 > be0 ? "+" : "−"}${formatSessions(Math.abs(be1 - be0))} sessions/week`);
    const why =
      software !== 0
        ? ` ${explainCostChange(costByHeadcount[before.headcount] ?? costSummary, costSummary, { headcountBefore: before.headcount, headcountAfter: headcount }).summary}`
        : "";
    return `${before.label}: ${parts.join(" · ")}.${why}`;
  };
  const changeText = result.status === "complete" ? describe(result.figures) : null;

  return (
    <div className="grid gap-6 rounded-[30px] bg-surface p-5 shadow-elevated ring-1 ring-separator sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="space-y-5">
        <div>
          <p className="hp-eyebrow">Try it · fictional practice</p>
          <p className="mt-1 text-[15px] text-label-secondary">
            Maple Street Counseling: an owner and associates, hybrid, private pay and insurance. Move anything.
          </p>
        </div>
        <div>
          <span id="demo-associates-label" className="text-[14px] text-label-secondary">Associate therapists</span>
          <div className="mt-2 flex items-center gap-2" role="group" aria-labelledby="demo-associates-label">
            <button type="button" aria-label="Remove an associate" disabled={associates <= 0} onClick={() => record("One fewer associate", () => setAssociates(associates - 1))} className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface ring-1 ring-separator-opaque hover:ring-label-tertiary disabled:opacity-40">
              <Minus className="h-4 w-4" />
            </button>
            <output aria-live="polite" className="w-10 text-center text-[20px] font-semibold tabular-nums text-label-primary">{associates}</output>
            <button type="button" aria-label="Add an associate" disabled={associates >= 9} onClick={() => record("One more associate", () => setAssociates(associates + 1))} className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-surface ring-1 ring-separator-opaque hover:ring-label-tertiary disabled:opacity-40">
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
        <Slider id="demo-sessions" label="Sessions a week per clinician" min={10} max={35} step={1} value={sessions} display={String(sessions)} onChange={(v) => record("Sessions per week", () => setSessions(v))} />
        <Slider id="demo-fee" label="Private-pay fee" min={8_000} max={30_000} step={500} value={fee} display={formatDollars(fee)} onChange={(v) => record("Private-pay fee", () => setFee(v))} />
        <Slider id="demo-insurance" label="Sessions paid by insurance" min={0} max={1} step={0.05} value={insuranceShare} display={formatPercent(insuranceShare)} onChange={(v) => record("Insurance share", () => setInsuranceShare(Math.round(v * 100) / 100))} />
        {associates > 0 && (
          <Slider id="demo-split" label="Associates' share of what they collect" min={0.4} max={0.8} step={0.05} value={split} display={formatPercent(split)} onChange={(v) => record("Associate split", () => setSplit(Math.round(v * 100) / 100))} />
        )}
      </div>

      {result.status === "complete" ? (
        <div className="flex flex-col">
          <p className="text-[13px] text-label-tertiary">Operating profit, a year at full caseload</p>
          <p className={`mt-1 text-[44px] font-semibold leading-none tracking-tight tabular-nums ${result.figures.annual.operatingProfitCents < 0 ? "text-negative-700" : "text-label-primary"}`}>
            {formatDollars(result.figures.annual.operatingProfitCents)}
          </p>
          <p className="mt-1 text-[14px] text-label-secondary">before owner pay and tax{result.figures.annual.operatingMargin !== null && ` · ${formatPercent(result.figures.annual.operatingMargin)} margin`}</p>
          <dl className="mt-6 grid grid-cols-2 gap-4 text-[14px]">
            {[
              ["Revenue", formatDollars(result.figures.annual.revenueCents)],
              ["Software", `${formatDollars(result.figures.technology.knownMonthlyCents)}/mo for ${headcount}`],
              ["Break-even", result.figures.breakEven.sessionsPerWeek === null ? "Not reached" : `${formatSessions(result.figures.breakEven.sessionsPerWeek)} sessions/wk`],
              ["Startup capital", formatDollars(result.figures.startup.totalCents)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-label-tertiary">{k}</dt>
                <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-label-primary">{v}</dd>
              </div>
            ))}
          </dl>
          <p aria-live="polite" className="mt-6 min-h-[3rem] rounded-xl bg-surface-secondary px-4 py-3 text-[14px] text-label-secondary">
            {changeText ?? "Each change re-runs the full model: revenue, pay, software seats, break-even and startup cash."}
          </p>
          <p className="mt-3 text-[12px] text-label-tertiary">Illustrative numbers for a fictional practice. Real tools and prices from the HeyPsych catalog.</p>
        </div>
      ) : (
        <p role="alert" className="text-[14px] text-negative-700">{result.issues[0]?.message}</p>
      )}
    </div>
  );
}
