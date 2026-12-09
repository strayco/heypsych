"use client";

/**
 * The practice over its first two years.
 *
 * One line: cumulative cash, month by month, from the economics engine's own
 * 24-month projection. The few inputs that move it most are directly in
 * reach; each change is drawn against where the line was before, and the
 * consequence is stated in one sentence. Every figure comes from
 * `computeEconomics` (through the derived practice model). Example values
 * are labelled as examples, and nothing here is a forecast.
 */

import { useEffect, useId, useState } from "react";
import { confirmAssumption, formatDollars, formatPercent, formatSessions, type EconomicsAssumptions, type EconomicsFigures } from "@/domains/practice-economics";
import type { DerivedPracticeModel } from "@/domains/architect/services/practice-model";

export function PracticeFuture({
  model,
  baseline,
  onChange,
  onHeadcount,
  onClearBaseline,
  onOpenModel,
}: {
  model: DerivedPracticeModel;
  /** Figures before the most recent change, drawn as a ghost line. */
  baseline: { figures: EconomicsFigures; cause: string } | null;
  onChange: (next: EconomicsAssumptions, cause: string) => void;
  onHeadcount: (count: number) => void;
  onClearBaseline: () => void;
  onOpenModel: () => void;
}) {
  if (model.economics.status !== "complete") {
    return (
      <p className="text-[15px] text-label-secondary">
        The numbers cannot run with the current assumptions.{" "}
        <button type="button" onClick={onOpenModel} className="font-medium text-label-primary underline underline-offset-2">
          Open the full model
        </button>{" "}
        to fix them.
      </p>
    );
  }
  const f = model.economics.figures;
  const a = model.assumptions;
  const examples = model.economics.examples.length > 0;
  const sessions = a.clinicians[0]?.sessionsPerWeek ?? 25;
  const privatePay = a.payers.find((p) => p.kind === "private-pay");
  const insurance = a.payers.find((p) => p.kind === "insurance");

  const set = (next: EconomicsAssumptions, key: Parameters<typeof confirmAssumption>[1], cause: string) => onChange(confirmAssumption(next, key), cause);
  const profitDelta = baseline ? f.annual.operatingProfitCents - baseline.figures.annual.operatingProfitCents : 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div>
        <p className="max-w-3xl text-[17px] leading-relaxed text-label-primary sm:text-[19px]">
          {f.startup.oneTimeCents > 0 || f.startup.rampShortfallCents > 0 ? (
            <>
              Starting this practice takes about <strong className="font-semibold">{formatDollars(f.startup.totalCents)}</strong> including a reserve.
              {f.startup.firstPositiveMonth !== null ? (
                <> Month {f.startup.firstPositiveMonth} is the first month in the black</>
              ) : (
                <> No month in the first two years covers its costs</>
              )}
              {f.startup.paybackMonth !== null ? <>, and the startup costs are back by month {f.startup.paybackMonth}.</> : <>, and the startup costs are not recovered within two years.</>}
            </>
          ) : (
            <>
              At full caseload this practice adds about <strong className="font-semibold">{formatDollars(Math.round(f.annual.operatingProfitCents / 12))}</strong> a month before your own pay.
            </>
          )}{" "}
          Break-even is <strong className="font-semibold">{f.breakEven.sessionsPerWeek === null ? "out of reach" : `${formatSessions(f.breakEven.sessionsPerWeek)} sessions a week`}</strong>
          {f.breakEven.shareOfCapacity !== null && <> ({formatPercent(f.breakEven.shareOfCapacity)} of a full caseload)</>}.
        </p>
        {baseline && profitDelta !== 0 && (
          <p role="status" className="mt-2 text-[15px] text-label-secondary">
            {baseline.cause}: operating profit{" "}
            <strong className={`font-semibold tabular-nums ${profitDelta > 0 ? "text-positive-700" : "text-negative-700"}`}>
              {profitDelta > 0 ? "+" : "−"}
              {formatDollars(Math.abs(profitDelta))} a year
            </strong>
            .{" "}
            <button type="button" onClick={onClearBaseline} className="text-[13px] underline underline-offset-2">
              Hide comparison
            </button>
          </p>
        )}
        <CashChart months={f.monthly} before={baseline?.figures.monthly ?? null} firstPositive={f.startup.firstPositiveMonth} payback={f.startup.paybackMonth} />
        <p className="mt-2 text-[12px] text-label-tertiary">
          Cumulative cash from opening, from the practice economics model. {examples ? "Uses example values where you have not entered your own. " : ""}A model, not a forecast.
        </p>
      </div>

      <div className="space-y-5 lg:border-l lg:border-separator lg:pl-8">
        <Stepper
          label="Clinicians"
          value={model.headcount}
          display={model.headcount === 1 ? "Just you" : `${model.headcount} clinicians`}
          min={1}
          max={30}
          onChange={(n) => onHeadcount(n)}
          note="Per-clinician software is repriced with it."
        />
        <Slider
          label="Sessions a week, each"
          value={sessions}
          min={5}
          max={40}
          step={1}
          display={formatSessions(sessions)}
          onChange={(v) => set({ ...a, clinicians: a.clinicians.map((g) => ({ ...g, sessionsPerWeek: v })) }, "clinicians", `${formatSessions(v)} sessions a week`)}
        />
        {privatePay && (
          <Slider
            label="Fee per session"
            value={privatePay.ratePerSessionCents / 100}
            min={60}
            max={350}
            step={5}
            display={formatDollars(privatePay.ratePerSessionCents)}
            onChange={(v) => set({ ...a, payers: a.payers.map((p) => (p.id === privatePay.id ? { ...p, ratePerSessionCents: v * 100 } : p)) }, "payers", `A ${formatDollars(v * 100)} fee`)}
          />
        )}
        {insurance && (
          <Slider
            label="Insurance pays per session"
            value={insurance.ratePerSessionCents / 100}
            min={50}
            max={250}
            step={5}
            display={formatDollars(insurance.ratePerSessionCents)}
            onChange={(v) => set({ ...a, payers: a.payers.map((p) => (p.id === insurance.id ? { ...p, ratePerSessionCents: v * 100 } : p)) }, "payers", `Insurance at ${formatDollars(v * 100)}`)}
          />
        )}
        <Slider
          label="Missed sessions"
          value={Math.round(a.noShowRate * 100)}
          min={0}
          max={30}
          step={1}
          display={formatPercent(a.noShowRate)}
          onChange={(v) => set({ ...a, noShowRate: v / 100 }, "attendance", `${v}% missed sessions`)}
        />
        <button type="button" onClick={onOpenModel} className="text-[14px] font-medium text-label-primary underline underline-offset-2">
          Every assumption, in the full model
        </button>
      </div>
    </div>
  );
}

function Stepper({ label, value, display, min, max, onChange, note }: { label: string; value: number; display: string; min: number; max: number; onChange: (n: number) => void; note?: string }) {
  return (
    <div>
      <p className="text-[13px] text-label-secondary">{label}</p>
      <div className="mt-1 flex items-center gap-3">
        <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="h-9 w-9 rounded-full border border-separator text-[18px] leading-none text-label-primary hover:bg-fill-quaternary disabled:opacity-30">
          −
        </button>
        <span aria-live="polite" className="min-w-[7rem] text-center text-[16px] font-semibold tabular-nums text-label-primary">{display}</span>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)} className="h-9 w-9 rounded-full border border-separator text-[18px] leading-none text-label-primary hover:bg-fill-quaternary disabled:opacity-30">
          +
        </button>
      </div>
      {note && <p className="mt-1 text-[12px] text-label-tertiary">{note}</p>}
    </div>
  );
}

function Slider({ label, value, min, max, step, display, onChange }: { label: string; value: number; min: number; max: number; step: number; display: string; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-[13px] text-label-secondary">{label}</label>
        <span className="text-[15px] font-semibold tabular-nums text-label-primary">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1.5 w-full accent-[var(--color-accent)]"
      />
    </div>
  );
}

function CashChart({ months, before, firstPositive, payback }: { months: EconomicsFigures["monthly"]; before: EconomicsFigures["monthly"] | null; firstPositive: number | null; payback: number | null }) {
  // A narrower drawing on a phone keeps the labels legible instead of shrinking them.
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 640px)");
    const on = () => setNarrow(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  const W = narrow ? 360 : 720;
  const H = narrow ? 230 : 240;
  const pad = { l: 58, r: 12, t: 16, b: 28 };
  const values = [...months.map((m) => m.cumulativeCents), ...(before?.map((m) => m.cumulativeCents) ?? []), 0];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const x = (i: number) => pad.l + (i / Math.max(1, months.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / span) * (H - pad.t - pad.b);
  const path = (ms: EconomicsFigures["monthly"]) => ms.map((m, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(m.cumulativeCents).toFixed(1)}`).join(" ");
  const zero = y(0);
  const area = `${path(months)} L${x(months.length - 1)},${zero} L${x(0)},${zero} Z`;
  const ticks = [lo, 0, hi].filter((v, i, arr) => arr.indexOf(v) === i && (v === 0 || Math.abs(v) / span > 0.08));
  const last = months[months.length - 1];
  const markers = [
    firstPositive !== null && firstPositive > 1 ? { m: firstPositive, text: `Month ${firstPositive}: first month in the black` } : null,
    payback !== null && payback > 1 ? { m: payback, text: `Month ${payback}: startup costs back` } : null,
  ].filter((v): v is { m: number; text: string } => v !== null);

  return (
    <figure className="mt-5">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Cumulative cash over ${months.length} months, ending at ${formatDollars(last.cumulativeCents)}.`}>
        <defs>
          <clipPath id="above">
            <rect x="0" y="0" width={W} height={zero} />
          </clipPath>
          <clipPath id="below">
            <rect x="0" y={zero} width={W} height={H - zero} />
          </clipPath>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--color-separator)" strokeDasharray={v === 0 ? undefined : "2 4"} />
            <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" className="fill-[var(--color-label-tertiary)] text-[11px]">
              {v === 0 ? "$0" : `${v < 0 ? "−" : ""}${formatDollars(Math.abs(v))}`}
            </text>
          </g>
        ))}
        <path d={area} clipPath="url(#above)" fill="var(--color-positive)" opacity="0.12" />
        <path d={area} clipPath="url(#below)" fill="var(--color-negative)" opacity="0.1" />
        {before && <path d={path(before)} fill="none" stroke="var(--color-label-quaternary)" strokeWidth="2" strokeDasharray="5 5" />}
        <path d={path(months)} fill="none" stroke="var(--color-label-primary)" strokeWidth="2.5" className="transition-all duration-300" />
        {markers.map((mk, k) => (
          <g key={mk.text}>
            <line x1={x(mk.m - 1)} x2={x(mk.m - 1)} y1={pad.t} y2={H - pad.b} stroke="var(--color-label-tertiary)" strokeDasharray="1 3" />
            <circle cx={x(mk.m - 1)} cy={y(months[mk.m - 1].cumulativeCents)} r="4" fill="var(--color-canvas)" stroke="var(--color-label-primary)" strokeWidth="2" />
            <text x={x(mk.m - 1) + 6} y={pad.t + 12 + k * 15} className="fill-[var(--color-label-secondary)] text-[11px]">
              {mk.text}
            </text>
          </g>
        ))}
        {(narrow ? [1, 12, 24] : [1, 6, 12, 18, 24]).filter((m) => m <= months.length).map((m) => (
          <text key={m} x={x(m - 1)} y={H - 8} textAnchor="middle" className="fill-[var(--color-label-tertiary)] text-[11px]">
            {m === 1 ? "Opening" : `Month ${m}`}
          </text>
        ))}
      </svg>
      {before && <figcaption className="sr-only">The dashed line is the practice before your last change.</figcaption>}
    </figure>
  );
}
