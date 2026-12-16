"use client";

/**
 * The practice itself, at the centre of its map: what it earns a year at a
 * full caseload, inside a ring that is that caseload. The amber arc is the
 * share of the caseload that only covers the practice's costs; past it,
 * every session earns. A tick marks where it would pay the salary being
 * compared with. While a change is previewed the ring moves to the new
 * practice and the old break-even stays as a faint tick.
 */

import { formatDollars, formatSessions } from "@/domains/practice-economics";
import type { PracticeAnswers } from "@/domains/architect/plan";

const share = (v: number | null | undefined, of: number) => (v === null || v === undefined || of <= 0 ? null : Math.min(1, Math.max(0, v / of)));

export function PracticeDisc({
  answers,
  ghost,
  size = 240,
  mode = "profit",
}: {
  answers: PracticeAnswers;
  ghost?: PracticeAnswers | null;
  size?: number;
  /** "job": leaving a salaried job, so the centre answers when the practice pays that salary. */
  mode?: "profit" | "job";
}) {
  const f = answers.figures;
  const cap = answers.capacity;
  const r = size / 2 - 10;
  const c = 2 * Math.PI * r;
  const be = cap ? share(cap.breakEven, cap.perWeek) : null;
  const sal = cap ? share(cap.salary, cap.perWeek) : null;
  const ghostBe = ghost?.capacity ? share(ghost.capacity.breakEven, ghost.capacity.perWeek) : null;
  const never = !!cap && cap.breakEven === null;
  const amber = never ? 1 : (be ?? 0);
  const salary = mode === "job" ? answers.salary : null;
  const ghostFigure = ghost?.figures?.annual.operatingProfitCents;
  const examples = answers.certainty.examples.length > 0;
  const money = (c: number) => (examples ? `about ${formatDollars(Math.round(c / 100_000) * 100_000)}` : formatDollars(c));

  const tick = (s: number, color: string, dashed = false, len = 14) => {
    const a = -Math.PI / 2 + s * 2 * Math.PI;
    const x1 = size / 2 + (r - len / 2) * Math.cos(a);
    const y1 = size / 2 + (r - len / 2) * Math.sin(a);
    const x2 = size / 2 + (r + len / 2) * Math.cos(a);
    const y2 = size / 2 + (r + len / 2) * Math.sin(a);
    return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={dashed ? 1.5 : 2.5} strokeDasharray={dashed ? "2 2" : undefined} strokeLinecap="round" />;
  };

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_50%_32%,#FFFFFF_0%,#FBFAF7_62%,#F4F1EA_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_22px_56px_rgba(74,67,54,0.15),0_2px_6px_rgba(74,67,54,0.06)] ring-1 ring-black/[0.04]" />
      <svg width={size} height={size} className="absolute inset-0 -rotate-0" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(120,104,76,0.09)" strokeWidth={8} />
        {cap && (
          <>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke="rgba(94,143,117,0.5)"
              strokeWidth={8}
              strokeLinecap="round"
              strokeDasharray={`${c} ${c}`}
              strokeDashoffset={0}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke="#C69E58"
              strokeWidth={8}
              strokeLinecap="round"
              strokeDasharray={`${c} ${c}`}
              strokeDashoffset={c * (1 - amber)}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              className="transition-[stroke-dashoffset] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none"
            />
            {ghostBe !== null && ghostBe !== be && tick(ghostBe, "#6F746E", true, 20)}
            {sal !== null && mode === "job" && tick(sal, "#2F4C59")}
          </>
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
        {f ? (
          salary ? (
            <>
              <span className="font-display leading-none tracking-[-0.02em] text-label-primary tabular-nums" style={{ fontSize: size * 0.15 }}>
                {salary.matchMonth !== null ? `Month ${salary.matchMonth}` : "Not yet"}
              </span>
              <span className="mt-1.5 text-[12.5px] leading-snug text-label-secondary">
                {salary.matchMonth !== null ? `the first month it pays your ${formatDollars(salary.targetAnnualCents)} salary` : `does not pay your ${formatDollars(salary.targetAnnualCents)} salary within two years`}
              </span>
            </>
          ) : (
            <>
              {examples && <span className="mb-1 text-[11.5px] uppercase tracking-[0.08em] text-label-tertiary">about</span>}
              <span className="font-display leading-none tracking-[-0.02em] text-label-primary tabular-nums" style={{ fontSize: size * 0.145 }}>
                {examples ? formatDollars(Math.round(f.annual.operatingProfitCents / 100_000) * 100_000) : formatDollars(f.annual.operatingProfitCents)}
              </span>
              <span className="mt-1.5 text-[12.5px] leading-snug text-label-secondary">a year at a full caseload, before tax</span>
            </>
          )
        ) : (
          <span className="text-[13px] text-label-secondary">The numbers need attention</span>
        )}
        {ghostFigure !== undefined && f && ghostFigure !== f.annual.operatingProfitCents && !salary && (
          <span className="mt-1 text-[12px] text-label-tertiary">currently {money(ghostFigure)}</span>
        )}
      </div>
      {cap && (
        <p className="absolute left-1/2 top-full mt-3 w-[22rem] -translate-x-1/2 text-center text-[12.5px] leading-snug text-label-secondary">
          {never ? (
            "At these numbers no caseload breaks even."
          ) : (
            <>
              Breaks even at <span className="font-semibold text-label-primary tabular-nums">{formatSessions(cap.breakEven!)}</span> of {formatSessions(cap.perWeek)} sessions held a week
              {cap.salary !== null && salary && mode === "job" ? (
                <>
                  ; pays your salary at <span className="font-semibold text-label-primary tabular-nums">{formatSessions(cap.salary)}</span>
                </>
              ) : null}
            </>
          )}
        </p>
      )}
    </div>
  );
}
