"use client";

/**
 * The practice's money, drawn to answer a decision.
 *
 * - `CashCurve`: cash over the first two years, after the setup costs: how
 *   deep it goes (what opening takes), the month it is back above zero (the
 *   setup repaid) and, for a clinician leaving a job, the month it draws
 *   level with the salary given up. A slower fill, where the model has one,
 *   is drawn as a range; a previewed change keeps the practice as it is as a
 *   dashed line.
 * - `MoneyBar`: a year at a full caseload as one bar: what is billed, what is
 *   never collected, where the rest goes, and the operating profit left,
 *   which is not take-home pay.
 *
 * Every value is the economics engine's own (`answerPractice`); this file
 * draws and labels them.
 */

import { useEffect, useRef, useState } from "react";
import { clinicianPayCents, formatDollars, type EconomicsFigures } from "@/domains/practice-economics";
import type { PracticeAnswers } from "@/domains/architect/plan";

type Runway = NonNullable<PracticeAnswers["runway"]>;

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(Math.round(el.getBoundingClientRect().width));
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

const kShort = (cents: number) => {
  const d = Math.abs(cents) / 100;
  const sign = cents < 0 ? "−" : "";
  if (d >= 1_000_000) return `${sign}$${(d / 1_000_000).toFixed(1)}m`;
  if (d >= 1000) return `${sign}$${(d / 1000).toFixed(d >= 10_000 ? 0 : 1)}k`;
  return `${sign}$${Math.round(d)}`;
};

interface Marker {
  month: number;
  cents: number;
  text: string;
  tone: "ink" | "green" | "salary";
}

export function CashCurve({
  runway,
  ghost,
  slower,
  label,
  height = 230,
}: {
  runway: Runway;
  /** The practice as it is, while a change is previewed. */
  ghost?: Runway | null;
  /** The same practice if its caseload fills more slowly (an alternative assumption, never a probability). */
  slower?: Runway | null;
  label: string;
  height?: number;
}) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const H = width < 480 ? Math.min(height, 200) : height;
  const pad = { top: 30, right: 14, bottom: 26, left: 14 };
  const points = runway.points;
  const last = points[points.length - 1]?.month ?? 24;
  const salaryAt = (m: number) => (runway.monthlyTargetCents ?? 0) * m;
  const all = [
    ...points.map((p) => p.cents),
    ...(ghost?.points.map((p) => p.cents) ?? []),
    ...(slower?.points.map((p) => p.cents) ?? []),
    ...(runway.monthlyTargetCents ? [salaryAt(last)] : []),
    0,
  ];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const plotW = Math.max(0, width - pad.left - pad.right);
  const x = (m: number) => pad.left + (m / last) * plotW;
  const y = (c: number) => pad.top + ((max - c) / span) * (H - pad.top - pad.bottom);
  const path = (pts: { month: number; cents: number }[]) => pts.map((p, i) => `${i ? "L" : "M"}${x(p.month).toFixed(1)},${y(p.cents).toFixed(1)}`).join(" ");
  const below = `${path(points)} L${x(last).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;

  const markers: Marker[] = [];
  if (runway.paybackMonth !== null && runway.oneTimeCents > 0) {
    markers.push({ month: runway.paybackMonth, cents: 0, text: `setup repaid, month ${runway.paybackMonth}`, tone: "green" });
  }
  if (runway.salaryLevelMonth !== null && runway.monthlyTargetCents) {
    markers.push({ month: runway.salaryLevelMonth, cents: salaryAt(runway.salaryLevelMonth), text: `level with your job, month ${runway.salaryLevelMonth}`, tone: "salary" });
  }
  // Each label takes the first row that clears the labels already placed.
  const placed: { row: number; from: number; to: number }[] = [];
  const rows = markers.map((m) => {
    const cx = x(m.month);
    const half = m.text.length * 3.3;
    const row = [0, 1].find((r) => !placed.some((p) => p.row === r && cx - half < p.to + 10 && cx + half > p.from - 10)) ?? 1;
    placed.push({ row, from: cx - half, to: cx + half });
    return row;
  });

  return (
    <figure className="m-0">
      <div ref={ref} className="w-full">
        {width > 0 && (
          <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} role="img" aria-label={label} className="block h-auto max-w-full overflow-visible">
            <defs>
              <pattern id="cash-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="6" height="6" fill="rgba(169,130,67,0.10)" />
                <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(169,130,67,0.45)" strokeWidth="1.6" />
              </pattern>
              <clipPath id="cash-below-zero">
                <rect x={0} y={y(0)} width={width} height={Math.max(0, H - y(0))} />
              </clipPath>
            </defs>

            {/* Cash below zero: what the practice needs before it pays its own way. */}
            <path d={below} fill="url(#cash-hatch)" clipPath="url(#cash-below-zero)" />
            <line x1={pad.left} x2={width - pad.right} y1={y(0)} y2={y(0)} stroke="rgba(92,78,52,0.35)" />
            <text x={width - pad.right} y={y(0) - 6} fontSize={11.5} fill="#686F6A" textAnchor="end">
              $0
            </text>

            {slower && (
              <>
                <path d={`${path(points)} ${[...slower.points].reverse().map((p) => `L${x(p.month).toFixed(1)},${y(p.cents).toFixed(1)}`).join(" ")} Z`} fill="rgba(46,115,87,0.08)" />
                <path d={path(slower.points)} fill="none" stroke="#5F9677" strokeWidth={1.5} strokeDasharray="4 4" />
              </>
            )}
            {runway.monthlyTargetCents ? (
              <path d={path(points.map((p) => ({ month: p.month, cents: salaryAt(p.month) })))} fill="none" stroke="#557A9F" strokeWidth={1.75} strokeDasharray="6 5" />
            ) : null}
            {ghost && <path d={path(ghost.points)} fill="none" stroke="#A6A39A" strokeWidth={1.75} strokeDasharray="3 3" />}
            <path d={path(points)} fill="none" stroke="#1E5640" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />

            {/* What setting up costs, at opening. */}
            {runway.oneTimeCents > 0 && <circle cx={x(0)} cy={y(-runway.oneTimeCents)} r={4} fill="#A98243" stroke="#FFFFFF" strokeWidth={1.5} />}

            {markers.map((m, i) => {
              const cx = x(m.month);
              const cy = y(m.cents);
              const ty = 12 + rows[i] * 14;
              const anchor = cx > width - 130 ? "end" : cx < 110 ? "start" : "middle";
              const color = m.tone === "salary" ? "#38516B" : "#17432F";
              return (
                <g key={m.text}>
                  <line x1={cx} x2={cx} y1={ty + 4} y2={cy - 5} stroke={color} strokeOpacity={0.35} strokeWidth={1} />
                  <circle cx={cx} cy={cy} r={4.5} fill="#FBF9F4" stroke={color} strokeWidth={2} />
                  <text x={cx} y={ty} fontSize={12} fontWeight={600} fill={color} textAnchor={anchor}>
                    {m.text}
                  </text>
                </g>
              );
            })}

            {runway.fullCaseloadMonth !== null && runway.fullCaseloadMonth > 1 && runway.fullCaseloadMonth < last && (
              <g>
                <line x1={x(runway.fullCaseloadMonth)} x2={x(runway.fullCaseloadMonth)} y1={H - pad.bottom} y2={H - pad.bottom + 5} stroke="#686F6A" />
              </g>
            )}

            {(width < 480 ? [0, 12, 24] : [0, 6, 12, 18, 24])
              .filter((m) => m <= last)
              .map((m) => (
                <text key={m} x={x(m)} y={H - 6} fontSize={11.5} fill="#686F6A" textAnchor={m === 0 ? "start" : m === last ? "end" : "middle"}>
                  {m === 0 ? "Opening" : `${m} mo`}
                </text>
              ))}
            <text x={x(last) - 6} y={Math.min(H - pad.bottom - 6, y(points[points.length - 1].cents) + 18)} fontSize={12} fontWeight={600} fill="#1E5640" textAnchor="end" stroke="#FFFFFF" strokeWidth={4} paintOrder="stroke" strokeLinejoin="round">
              {kShort(points[points.length - 1].cents)} by month {last}
            </text>
          </svg>
        )}
      </div>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px] text-label-secondary">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-[3px] w-5 rounded-full bg-evergreen-700" />
          Cash after setup costs
        </span>
        {runway.oneTimeCents > 0 && (
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-caution-500" />
            Opening: {formatDollars(runway.oneTimeCents)} to set up
          </span>
        )}
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-3 w-4 rounded-[3px] bg-[repeating-linear-gradient(45deg,rgba(169,130,67,0.45)_0_1.5px,rgba(169,130,67,0.1)_1.5px_5px)]" />
          Below zero: what it needs before it pays its own way
        </span>
        {slower && (
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="h-3 w-5 rounded-[3px] bg-evergreen-500/15 ring-1 ring-evergreen-400/60" />
            If the caseload fills more slowly
          </span>
        )}
        {runway.monthlyTargetCents ? (
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="h-0 w-5 border-t-2 border-dashed border-sky-500" />
            The salary you would give up, added up
          </span>
        ) : null}
        {ghost && (
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="h-0 w-5 border-t-2 border-dotted border-stone-400" />
            Your practice as it is
          </span>
        )}
        {runway.fullCaseloadMonth !== null && runway.fullCaseloadMonth > 1 && <span>Full caseload from month {runway.fullCaseloadMonth}</span>}
      </figcaption>
    </figure>
  );
}

interface Segment {
  id: string;
  label: string;
  cents: number;
  className: string;
  swatch: string;
}

/** A year at a full caseload as one bar: billed, never collected, where the rest goes, and the profit left. */
export function MoneyBar({ figures, ghost }: { figures: EconomicsFigures; ghost?: EconomicsFigures | null }) {
  const a = figures.annual;
  // Every figure shown in whole dollars; "Other costs" is what the shown figures leave, so collected plus
  // late fees, less pay, software and other costs, is exactly the profit shown.
  const r = (cents: number) => Math.round(cents / 100) * 100;
  const pay = r(clinicianPayCents(figures));
  const software = r(a.expenses.find((e) => e.id === "technology")?.annualCents ?? 0);
  const late = r(a.lateFeeCents);
  const profit = r(a.operatingProfitCents);
  const other = r(a.collectedCents) + late - pay - software - profit;
  const uncollected = a.billedCents - a.collectedCents;
  const total = a.billedCents + a.lateFeeCents;
  if (total <= 0) return null;
  const segments: Segment[] = [
    { id: "uncollected", label: "Never collected", cents: uncollected, className: "bg-[repeating-linear-gradient(45deg,#C9C5BA_0_2px,#EFECE5_2px_6px)]", swatch: "bg-[repeating-linear-gradient(45deg,#C9C5BA_0_2px,#EFECE5_2px_6px)]" },
    { id: "pay", label: "Pay to other clinicians", cents: pay, className: "bg-bronze-300", swatch: "bg-bronze-300" },
    { id: "software", label: "Software", cents: software, className: "bg-sky-300", swatch: "bg-sky-300" },
    { id: "other", label: "Other operating costs", cents: other, className: "bg-stone-300", swatch: "bg-stone-300" },
    { id: "profit", label: "Operating profit", cents: Math.max(0, profit), className: "bg-evergreen-700", swatch: "bg-evergreen-700" },
  ].filter((s) => s.cents > 0);
  const loss = profit < 0;
  const summary = `A year at a full caseload: ${formatDollars(a.billedCents)} billed, ${formatDollars(a.collectedCents)} collected${late ? ` and ${formatDollars(late)} in late-cancellation fees` : ""}, ${formatDollars(a.totalExpensesCents)} in operating expenses, ${loss ? `an operating loss of ${formatDollars(-profit)}` : `${formatDollars(profit)} operating profit`}.`;
  const was = (cents: number, before: number | undefined) => (ghost && before !== undefined && Math.abs(before - cents) >= 100 ? <span className="ml-1 font-normal text-label-tertiary">(now {formatDollars(before)})</span> : null);
  const gPay = ghost ? clinicianPayCents(ghost) : undefined;
  const gSoftware = ghost ? (ghost.annual.expenses.find((e) => e.id === "technology")?.annualCents ?? 0) : undefined;
  return (
    <figure className="m-0">
      <div role="img" aria-label={summary} className="flex h-4 w-full overflow-hidden rounded-full bg-fill-quaternary">
        {segments.map((s) => (
          <span key={s.id} className={`h-full ${s.className} transition-[width] duration-300 first:rounded-l-full last:rounded-r-full`} style={{ width: `${(s.cents / total) * 100}%` }} />
        ))}
      </div>
      <figcaption>
        <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2.5 text-[13px] sm:grid-cols-4">
          <div>
            <dt className="text-label-tertiary">Billed</dt>
            <dd className="font-semibold tabular-nums text-label-primary">
              {formatDollars(a.billedCents)}
              {was(a.billedCents, ghost?.annual.billedCents)}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-label-tertiary">
              <span aria-hidden className={`h-2.5 w-2.5 rounded-sm ${segments.find((s) => s.id === "uncollected")?.swatch ?? ""}`} />
              Collected
            </dt>
            <dd className="font-semibold tabular-nums text-label-primary">
              {formatDollars(a.collectedCents)}
              {was(a.collectedCents, ghost?.annual.collectedCents)}
            </dd>
          </div>
          {late > 0 && (
            <div>
              <dt className="text-label-tertiary">Late-cancellation fees</dt>
              <dd className="font-semibold tabular-nums text-label-primary">
                +{formatDollars(late)}
                {was(late, ghost ? r(ghost.annual.lateFeeCents) : undefined)}
              </dd>
            </div>
          )}
          {pay > 0 && (
            <div>
              <dt className="flex items-center gap-1.5 text-label-tertiary">
                <span aria-hidden className="h-2.5 w-2.5 rounded-sm bg-bronze-300" />
                Pay to clinicians
              </dt>
              <dd className="font-semibold tabular-nums text-label-primary">
                {formatDollars(pay)}
                {was(pay, gPay)}
              </dd>
            </div>
          )}
          <div>
            <dt className="flex items-center gap-1.5 text-label-tertiary">
              <span aria-hidden className="h-2.5 w-2.5 rounded-sm bg-sky-300" />
              Software
            </dt>
            <dd className="font-semibold tabular-nums text-label-primary">
              {formatDollars(software)}
              {was(software, gSoftware)}
            </dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-label-tertiary">
              <span aria-hidden className="h-2.5 w-2.5 rounded-sm bg-stone-300" />
              Other costs
            </dt>
            <dd className="font-semibold tabular-nums text-label-primary">{formatDollars(other)}</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1.5 text-label-tertiary">
              <span aria-hidden className="h-2.5 w-2.5 rounded-sm bg-evergreen-700" />
              {loss ? "Operating loss" : "Operating profit"}
            </dt>
            <dd className={`font-semibold tabular-nums ${loss ? "text-negative-700" : "text-evergreen-800"}`}>
              {formatDollars(Math.abs(profit))}
              {was(profit, ghost?.annual.operatingProfitCents)}
            </dd>
          </div>
        </dl>
      </figcaption>
    </figure>
  );
}
