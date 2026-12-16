"use client";

/**
 * Sessions a week: the practice's economics on the one scale a clinician
 * lives by. Where it covers its costs, where it pays the salary it would
 * replace, and where a full caseload is, all from the economics engine.
 * While a change is previewed, the current practice stays as a ghost so
 * the movement is the message.
 */

import { formatDollars, formatSessions } from "@/domains/practice-economics";
import type { PracticeAnswers } from "@/domains/architect/plan";

type Capacity = NonNullable<PracticeAnswers["capacity"]>;

interface Marker {
  id: string;
  value: number;
  label: string;
}

function markersOf(c: Capacity, salaryLabel: string | null): Marker[] {
  const out: Marker[] = [];
  if (c.breakEven !== null && c.breakEven <= c.perWeek * 1.5) out.push({ id: "be", value: c.breakEven, label: "breaks even" });
  if (c.salary !== null && salaryLabel && c.salary <= c.perWeek * 1.5) out.push({ id: "salary", value: c.salary, label: salaryLabel });
  return out;
}

export function CapacityRuler({ capacity, ghost, salaryLabel }: { capacity: Capacity; ghost?: Capacity | null; salaryLabel: string | null }) {
  const scale = Math.max(capacity.perWeek, ghost?.perWeek ?? 0, capacity.breakEven ?? 0, capacity.salary ?? 0) || 1;
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / scale) * 100))}%`;
  const markers = markersOf(capacity, salaryLabel);
  const ghostMarkers = ghost ? markersOf(ghost, salaryLabel) : [];
  const be = capacity.breakEven;
  const never = be === null;

  // Labels under the track alternate rows when two markers sit close.
  const placed = [...markers, { id: "cap", value: capacity.perWeek, label: "a full caseload" }].sort((a, b) => a.value - b.value);
  const rows: Record<string, number> = {};
  placed.forEach((m, i) => {
    const prev = placed[i - 1];
    rows[m.id] = prev && (m.value - prev.value) / scale < 0.22 && rows[prev.id] === 0 ? 1 : 0;
  });

  const held = `A full caseload is ${formatSessions(capacity.bookedPerWeek)} sessions booked a week, ${formatSessions(capacity.perWeek)} held after missed sessions.`;
  const text = never
    ? `At these numbers each session costs more than it brings in, so no caseload breaks even. ${held}`
    : `Below ${formatSessions(be)} held sessions a week the practice loses money; each session above that adds ${capacity.contributionCents !== null ? formatDollars(Math.round(capacity.contributionCents)) : "to profit"}. ${held}`;

  return (
    <figure className="m-0">
      <div
        role="img"
        aria-label={`Sessions held a week. A full caseload is ${formatSessions(capacity.perWeek)} held sessions. ${never ? "It never breaks even at these numbers." : `It breaks even at ${formatSessions(be!)}.`}${capacity.salary !== null && salaryLabel ? ` It ${salaryLabel} at ${formatSessions(capacity.salary)}.` : ""}`}
        className="relative pb-14 pt-1"
      >
        <div className="relative h-3 overflow-hidden rounded-full bg-fill-quaternary">
          {/* Below break-even: hatched, so it reads without colour. */}
          <div
            className="absolute inset-y-0 left-0 transition-[width] duration-500 ease-out motion-reduce:transition-none"
            style={{
              width: never ? "100%" : pct(be!),
              backgroundImage: "repeating-linear-gradient(135deg, rgba(169,130,67,0.38) 0 3px, rgba(169,130,67,0.12) 3px 7px)",
            }}
          />
          <div
            className="absolute inset-y-0 bg-positive/25 transition-[left,width] duration-500 ease-out motion-reduce:transition-none"
            style={{ left: never ? "100%" : pct(be!), width: never ? "0%" : `calc(${pct(capacity.perWeek)} - ${pct(be!)})` }}
          />
        </div>

        {ghostMarkers.map((m) => (
          <span key={`ghost-${m.id}`} aria-hidden className="absolute top-0 h-5 w-0 border-l border-dashed border-label-tertiary" style={{ left: pct(m.value) }} />
        ))}
        {ghost && ghost.perWeek !== capacity.perWeek && (
          <span aria-hidden className="absolute top-0 h-5 w-0 border-l border-dashed border-label-tertiary" style={{ left: pct(ghost.perWeek) }} />
        )}

        {markers.map((m) => (
          <span
            key={m.id}
            aria-hidden
            className="absolute top-[-3px] h-[18px] w-[3px] -translate-x-1/2 rounded-full bg-label-primary transition-[left] duration-500 ease-out motion-reduce:transition-none"
            style={{ left: pct(m.value) }}
          />
        ))}

        {placed.map((m) => {
          const ghostOf = m.id === "cap" ? (ghost && ghost.perWeek !== capacity.perWeek ? ghost.perWeek : null) : (ghostMarkers.find((g) => g.id === m.id)?.value ?? null);
          const changed = ghostOf !== null && Math.abs(ghostOf - m.value) >= 0.05;
          const atEnd = m.value / scale > 0.78;
          return (
            <span
              key={`label-${m.id}`}
              aria-hidden
              className={`absolute whitespace-nowrap text-[12.5px] leading-tight transition-[left] duration-500 ease-out motion-reduce:transition-none ${atEnd ? "-translate-x-full text-right" : m.value / scale < 0.06 ? "" : "-translate-x-1/2 text-center"}`}
              style={{ left: pct(m.value), top: rows[m.id] ? 46 : 22 }}
            >
              <span className="font-semibold tabular-nums text-label-primary">{formatSessions(m.value)}</span>{" "}
              <span className="text-label-secondary">{m.label}</span>
              {changed && <span className="block text-[11.5px] text-label-tertiary">was {formatSessions(ghostOf!)}</span>}
            </span>
          );
        })}
      </div>
      <figcaption className="text-[14px] leading-relaxed text-label-secondary">{text}</figcaption>
    </figure>
  );
}
