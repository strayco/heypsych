"use client";

/**
 * The first two years, month by month: what opening costs, then each
 * month's operating cash as the caseload builds, from the economics
 * engine's own monthly projection. Where the setup costs are back and where
 * the caseload is full are marked; for a clinician leaving a job, a line
 * shows a month of their salary, so the month the practice reaches it is
 * visible. A previewed change keeps the current practice as outlines.
 */

import { useEffect, useRef, useState } from "react";
import { formatDollars } from "@/domains/practice-economics";
import type { PracticeAnswers } from "@/domains/architect/plan";

type Runway = NonNullable<PracticeAnswers["runway"]>;

const H = 224;
const PAD = { top: 34, right: 8, bottom: 24, left: 8 };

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
  return `${cents < 0 ? "−" : ""}$${d >= 1000 ? `${(d / 1000).toFixed(d >= 10000 ? 0 : 1)}k` : Math.round(d)}`;
};

export function RunwayChart({ runway, ghost, label }: { runway: Runway; ghost?: Runway | null; label: string }) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const months = runway.months;
  const values = [-runway.oneTimeCents, ...months.map((m) => m.netCents), ...(ghost ? [-ghost.oneTimeCents, ...ghost.months.map((m) => m.netCents)] : []), runway.monthlyTargetCents ?? 0];
  const minY = Math.min(0, ...values);
  const maxY = Math.max(0, ...values);
  const slots = months.length + 2; // opening, a gap, then the months
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const slot = plotW / slots;
  const barW = Math.max(3, Math.min(22, slot * 0.66));
  const xOf = (i: number) => PAD.left + slot * (i === 0 ? 0 : i + 1) + (slot - barW) / 2; // i = 0 opening, i = month
  const markers: { month: number; text: string; row: number }[] = [];
  if (runway.paybackMonth !== null && runway.oneTimeCents > 0) markers.push({ month: runway.paybackMonth, text: `setup repaid, month ${runway.paybackMonth}`, row: 0 });
  if (runway.salaryMatchMonth !== null) markers.push({ month: runway.salaryMatchMonth, text: `pays your salary, month ${runway.salaryMatchMonth}`, row: 0 });
  if (runway.fullCaseloadMonth !== null && runway.fullCaseloadMonth > 1) markers.push({ month: runway.fullCaseloadMonth, text: `full caseload, month ${runway.fullCaseloadMonth}`, row: 0 });
  markers.sort((a, b) => a.month - b.month);
  // Each label takes the first row where it clears the labels already placed.
  const placedAt: { row: number; from: number; to: number }[] = [];
  for (const m of markers) {
    const cx = xOf(m.month) + barW / 2;
    const half = m.text.length * 3.3;
    const from = cx - half;
    const to = cx + half;
    m.row = [0, 1, 2].find((r) => !placedAt.some((p) => p.row === r && from < p.to + 8 && to > p.from - 8)) ?? 2;
    placedAt.push({ row: m.row, from, to });
  }
  const extra = Math.max(0, ...markers.map((m) => m.row)) * 15;
  const plotTop = PAD.top + extra;
  const y = (c: number) => plotTop + ((maxY - c) / (maxY - minY || 1)) * (H - plotTop - PAD.bottom);
  const rect = (i: number, c: number) => ({ x: xOf(i), y: Math.min(y(0), y(c)), w: barW, h: Math.max(1, Math.abs(y(c) - y(0))) });

  return (
    <figure className="m-0">
      <div ref={ref} className="w-full">
        {width > 0 && (
          <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} role="img" aria-label={label} className="block h-auto max-w-full">
            <defs>
              <pattern id="runway-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="5" height="5" fill="rgba(169,130,67,0.16)" />
                <line x1="0" y1="0" x2="0" y2="5" stroke="rgba(169,130,67,0.62)" strokeWidth="2" />
              </pattern>
            </defs>

            {/* Markers above the plot, with a tick down to their month. */}
            {markers.map((m) => {
              const cx = xOf(m.month) + barW / 2;
              const ty = 11 + m.row * 15;
              const anchor = cx > width - 120 ? "end" : cx < 90 ? "start" : "middle";
              return (
                <g key={m.text}>
                  <line x1={cx} x2={cx} y1={ty + 4} y2={plotTop - 2} stroke="rgba(37,41,37,0.35)" strokeWidth={1} />
                  <text x={cx} y={ty} fontSize={11.5} fill="#565C57" textAnchor={anchor}>
                    {m.text}
                  </text>
                </g>
              );
            })}

            <line x1={PAD.left} x2={width - PAD.right} y1={y(0)} y2={y(0)} stroke="rgba(92,78,52,0.3)" />

            {ghost && (
              <g fill="none" stroke="#A3A69F" strokeDasharray="2 2">
                {[{ i: 0, c: -ghost.oneTimeCents }, ...ghost.months.map((m) => ({ i: m.month, c: m.netCents }))].map(({ i, c }) => {
                  const r = rect(i, c);
                  return <rect key={`g${i}`} x={r.x - 1.5} y={r.y} width={r.w + 3} height={r.h} rx={1.5} />;
                })}
              </g>
            )}

            {(() => {
              const r = rect(0, -runway.oneTimeCents);
              return runway.oneTimeCents > 0 ? <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={2} fill="url(#runway-hatch)" /> : null;
            })()}
            {months.map((m) => {
              const r = rect(m.month, m.netCents);
              return <rect key={m.month} x={r.x} y={r.y} width={r.w} height={r.h} rx={2} fill={m.netCents < 0 ? "url(#runway-hatch)" : m.caseloadShare >= 0.999 ? "rgba(72,125,102,0.62)" : "rgba(72,125,102,0.38)"} />;
            })}

            {runway.monthlyTargetCents !== null && (
              <g>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(runway.monthlyTargetCents)} y2={y(runway.monthlyTargetCents)} stroke="#3A5C6C" strokeDasharray="5 4" strokeWidth={1.25} />
                <text x={xOf(1)} y={y(runway.monthlyTargetCents) - 6} fontSize={11.5} fill="#2F4C59" stroke="#FAF9F6" strokeWidth={4} paintOrder="stroke" strokeLinejoin="round">
                  a month of your salary, {formatDollars(runway.monthlyTargetCents)}
                </text>
              </g>
            )}

            {runway.oneTimeCents > 0 && (
              <text x={xOf(0) + barW + 6} y={Math.min(H - PAD.bottom - 4, y(-runway.oneTimeCents) + 4)} fontSize={11.5} fill="#72562B">
                {kShort(-runway.oneTimeCents)} to set up
              </text>
            )}

            {[0, 6, 12, 18, 24]
              .filter((m) => m <= months.length)
              .map((m) => (
                <text key={m} x={m === 0 ? xOf(0) : xOf(m) + barW / 2} y={H - 6} fontSize={11.5} fill="#6F746E" textAnchor={m === 0 ? "start" : m === months.length ? "end" : "middle"}>
                  {m === 0 ? "Opening" : `${m} mo`}
                </text>
              ))}
          </svg>
        )}
      </div>
    </figure>
  );
}
