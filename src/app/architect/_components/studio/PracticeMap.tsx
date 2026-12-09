"use client";

/**
 * The Practice Map.
 *
 * Columns are what the practice accomplishes, in the order a client meets
 * it. Each product is one lane, drawn once, as a band across the outcomes it
 * carries: solid where it carries an outcome fully, hatched where partly, a
 * thin rail where it passes an outcome another product carries, a small ring
 * where it could carry something it is not used for. An outcome nothing
 * carries is an open column. Two products on one outcome is visible overlap.
 *
 * On a phone the same structure turns vertical: the journey runs down the
 * screen and each product is a rail beside it.
 *
 * Renders `PracticeMap` and `MapDiff` from the domain. Computes nothing.
 */

import { useState, type CSSProperties } from "react";
import type { MapDiff, MapLane, MapStation, PracticeMap as PracticeMapModel, StationChange } from "@/domains/architect/world/practice-map";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import { monogram } from "@/components/tools/ToolMark";

export interface PracticeMapProps {
  map: PracticeMapModel;
  colors: Record<string, string>;
  displayMap: Map<string, ArchitectProductDisplay>;
  /** Present while a change is previewed: the map shown is the proposal. */
  diff?: MapDiff | null;
  /** Lanes leaving the practice in the previewed change, drawn ghosted. */
  leaving?: MapLane[];
  selectedLane?: string | null;
  selectedStation?: string | null;
  onSelectLane: (slug: string) => void;
  onSelectStation: (objectId: string) => void;
}

const CHANGE_TEXT: Partial<Record<StationChange, string>> = {
  gained: "Now carried",
  lost: "Would open",
  deeper: "Fuller now",
  thinner: "Partly now",
  appears: "New here",
};

const CHANGE_TONE: Partial<Record<StationChange, string>> = {
  gained: "text-positive-700",
  lost: "text-negative-700",
  moved: "text-accent-700",
  deeper: "text-positive-700",
  thinner: "text-caution-800",
  appears: "text-accent-700",
};

function stationStatus(s: MapStation, names: (slug: string) => string): { text: string; tone: string } | null {
  if (s.state === "open") return { text: "Open", tone: "text-negative-700" };
  if (s.state === "elsewhere") return { text: "Handled outside software", tone: "text-label-tertiary" };
  if (s.state === "not-needed") return { text: "Not needed", tone: "text-label-tertiary" };
  if (s.state === "external") return { text: "Insurer", tone: "text-label-tertiary" };
  void names;
  if (s.overlap) return { text: "Carried twice", tone: "text-caution-800" };
  if (s.state === "partial") {
    return { text: "Partly", tone: "text-caution-800" };
  }
  return null;
}

function partsDetail(s: MapStation): string | undefined {
  const parts = [s.name, ...s.missingParts.map((p) => `${p}: not carried`), ...s.partialParts.map((p) => `${p}: partly`)];
  return parts.length ? parts.join("\n") : undefined;
}

const hatch = (color: string): CSSProperties => ({
  backgroundImage: `repeating-linear-gradient(135deg, ${color} 0 3px, transparent 3px 7px)`,
  boxShadow: `inset 0 0 0 1.5px ${color}`,
});

export function PracticeMap(props: PracticeMapProps) {
  return (
    <>
      <div className="hidden overflow-x-auto lg:block">
        <HorizontalMap {...props} />
      </div>
      <div className="lg:hidden">
        <VerticalMap {...props} />
      </div>
    </>
  );
}

// ============================================================================
// DESKTOP: the journey runs left to right
// ============================================================================

function HorizontalMap({ map, colors, displayMap, diff, leaving = [], selectedLane, selectedStation, onSelectLane, onSelectStation }: PracticeMapProps) {
  const [hoverLane, setHoverLane] = useState<string | null>(null);
  const [hoverStation, setHoverStation] = useState<string | null>(null);
  const focusLane = hoverLane ?? selectedLane ?? null;
  const focusStation = hoverStation ?? selectedStation ?? null;
  const n = map.stations.length;
  const nameOf = (slug: string) => displayMap.get(slug)?.name ?? map.lanes.find((l) => l.slug === slug)?.name ?? slug;
  // A product leaving is drawn just under the one that takes its place.
  const pending = [...leaving];
  const rows: { lane: MapLane; leaving: boolean }[] = [];
  for (const l of map.lanes) {
    rows.push({ lane: l, leaving: false });
    if (diff?.lanesAdded.includes(l.slug) && pending.length) rows.push({ lane: pending.shift()!, leaving: true });
  }
  for (const l of pending) rows.push({ lane: l, leaving: true });
  const lanes = rows.map((r) => r.lane);
  const laneRowStart = 3;
  const laneRowEnd = laneRowStart + Math.max(1, lanes.length);

  return (
    <div
      role="group"
      aria-label="Your practice: what it accomplishes and the products that carry each part"
      className="grid"
      style={{ gridTemplateColumns: `minmax(12rem, 15rem) repeat(${n}, minmax(5.5rem, 1fr))` }}
    >
      {/* Stage headings */}
      <div className="row-start-1" />
      {map.stages.map((stage) => {
        const start = map.stations.findIndex((s) => s.objectId === stage.stations[0].objectId);
        return (
          <div
            key={stage.id}
            className="row-start-1 border-l border-label-primary/70 px-3 pb-3"
            style={{ gridColumn: `${start + 2} / span ${stage.stations.length}` }}
          >
            <h3 className="font-display text-[19px] leading-tight text-label-primary">{stage.name}</h3>
            <StageState stations={stage.stations} />
          </div>
        );
      })}

      {/* Stations */}
      <div className="row-start-2 self-end pb-3 pr-4 text-[12px] leading-snug text-label-tertiary">
        {map.counts.products === 0 ? "Nothing chosen yet" : `${map.counts.products} ${map.counts.products === 1 ? "product" : "products"}`}
      </div>
      {map.stations.map((s, i) => {
        const change = diff?.stations[s.objectId];
        const status = change && CHANGE_TEXT[change] ? { text: CHANGE_TEXT[change]!, tone: CHANGE_TONE[change]! } : stationStatus(s, nameOf);
        const active = focusStation === s.objectId;
        const dimmed = focusLane !== null && !lanes.find((l) => l.slug === focusLane)?.cells[s.objectId];
        return (
          <button
            key={s.objectId}
            type="button"
            onClick={() => onSelectStation(s.objectId)}
            onMouseEnter={() => setHoverStation(s.objectId)}
            onMouseLeave={() => setHoverStation(null)}
            aria-pressed={selectedStation === s.objectId}
            aria-label={`${s.outcome}. ${s.name}. ${status?.text ?? s.carriers.map(nameOf).join(" and ")}${partsDetail(s) ? `. ${partsDetail(s)!.replace(/\n/g, "; ")}` : ""}`}
            className={`row-start-2 flex min-h-[7.5rem] flex-col justify-between border-l px-3 pb-3 pt-1 text-left transition-opacity duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent ${
              i === 0 || map.stations[i - 1].stageId !== s.stageId ? "border-label-primary/70" : "border-separator"
            } ${active ? "bg-fill-quaternary" : ""}`}
            style={{ gridColumn: i + 2 }}
          >
            <span className={`text-[14px] font-medium leading-snug transition-colors ${dimmed ? "text-label-tertiary" : "text-label-primary"}`}>{s.outcome}</span>
            <span className="mt-2 block">
              <span className={`mt-0.5 block min-h-[1.1rem] truncate text-[12px] leading-snug ${status?.tone ?? ""}`} title={partsDetail(s)}>
                {status?.text ?? ""}
              </span>
            </span>
          </button>
        );
      })}

      {/* Open columns: a dashed slot through every lane */}
      {map.stations.map((s, i) =>
        s.state === "open" ? (
          <button
            key={`open-${s.objectId}`}
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={() => onSelectStation(s.objectId)}
            className={`m-1 rounded-lg border-[1.5px] border-dashed ${diff?.stations[s.objectId] === "lost" ? "border-negative-500 bg-negative/5" : "border-label-quaternary"} flex items-end justify-center pb-2 text-[12px] font-medium text-label-secondary hover:border-label-primary hover:text-label-primary`}
            style={{ gridColumn: i + 2, gridRow: `${laneRowStart} / ${laneRowEnd}` }}
          >
            {lanes.length > 0 && <span className="rounded bg-canvas px-1">Choose</span>}
          </button>
        ) : null
      )}

      {/* Lanes */}
      {lanes.length === 0 && <div className="col-start-1 row-start-3 h-16" />}
      {lanes.map((lane, row) => {
        const isLeaving = rows[row].leaving;
        const isNew = diff?.lanesAdded.includes(lane.slug);
        const color = colors[lane.slug] ?? "#4F5D66";
        const dim = (focusLane !== null && focusLane !== lane.slug) || isLeaving;
        const tall = lane.role === "foundation";
        const display = displayMap.get(lane.slug);
        const carriedIdx = new Set(lane.carries.map((id) => map.stations.findIndex((s) => s.objectId === id)));
        return (
          <div key={lane.slug} className="contents">
            <button
              type="button"
              onClick={() => onSelectLane(lane.slug)}
              onMouseEnter={() => setHoverLane(lane.slug)}
              onMouseLeave={() => setHoverLane(null)}
              aria-pressed={selectedLane === lane.slug}
              aria-label={`${lane.name}: carries ${lane.carries.length} ${lane.carries.length === 1 ? "outcome" : "outcomes"}${isNew ? ", new in this version" : ""}${isLeaving ? ", leaves in this version" : ""}`}
              className={`flex items-center gap-3 border-t border-separator py-3 pr-4 text-left transition-opacity duration-200 focus-visible:outline-2 focus-visible:outline-accent`}
              style={{ gridColumn: 1, gridRow: laneRowStart + row }}
            >
              <LaneMark name={lane.name} color={isLeaving ? "#6F746E" : color} large={tall} />
              <span className="min-w-0">
                <span className={`block truncate text-[15px] font-semibold ${dim ? "text-label-tertiary" : "text-label-primary"} ${isLeaving ? "line-through" : ""}`}>{lane.name}</span>
                <span className="block truncate text-[12px] text-label-secondary">
                  {isLeaving ? "Leaves the practice" : isNew ? "Joins the practice" : lane.role === "foundation" ? `Foundation · ${lane.carries.length} outcomes` : (display?.categoryLabel ?? "Specialist")}
                </span>
              </span>
            </button>
            {map.stations.map((s, i) => {
              const cell = lane.cells[s.objectId];
              const inSpan = lane.span !== null && i >= lane.span[0] && i <= lane.span[1];
              const carried = cell === "full" || cell === "partial";
              const prevCarried = carriedIdx.has(i - 1);
              const nextCarried = carriedIdx.has(i + 1);
              return (
                <div
                  key={s.objectId}
                  onClick={carried ? () => onSelectLane(lane.slug) : undefined}
                  className={`relative flex items-center border-t border-separator transition-opacity duration-200 ${dim ? "opacity-30" : ""} ${carried ? "cursor-pointer" : ""} ${focusStation === s.objectId ? "bg-fill-quaternary" : ""}`}
                  style={{ gridColumn: i + 2, gridRow: laneRowStart + row }}
                >
                  {inSpan && !carried && <span aria-hidden className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2" style={{ background: color, opacity: 0.45 }} />}
                  {carried && (
                    <span
                      aria-hidden
                      className={`relative block w-full motion-safe:animate-[laneIn_420ms_cubic-bezier(.2,.8,.2,1)_both] ${tall ? "h-9" : "h-6"} ${prevCarried ? "ml-px" : "ml-1 rounded-l-md"} ${nextCarried ? "mr-px" : "mr-1 rounded-r-md"}`}
                      style={cell === "full" ? { background: color } : hatch(color)}
                    />
                  )}
                  {carried && tall && !isLeaving && i === lane.span?.[0] && carriedIdx.has(i + 1) && (
                    <span aria-hidden className="pointer-events-none absolute left-1 z-20 whitespace-nowrap rounded-l-md py-1 pl-3 pr-3 text-[12px] font-medium tracking-wide text-white" style={{ background: color }}>
                      {lane.name} · {lane.carries.length} outcomes, one product
                    </span>
                  )}
                  {cell === "capable" && (
                    <span aria-hidden title={`${lane.name} could also carry this`} className="relative mx-auto block h-2.5 w-2.5 rounded-full border-[1.5px] bg-canvas" style={{ borderColor: color }} />
                  )}
                  {isNew && i === lane.span?.[0] && (
                    <span className="absolute -top-2 left-2 rounded-full bg-canvas px-1.5 text-[10px] font-semibold uppercase tracking-wider text-positive-700">New</span>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// PHONE: the journey runs down, each product a rail beside it
// ============================================================================

function VerticalMap({ map, colors, displayMap, diff, leaving = [], selectedLane, selectedStation, onSelectLane, onSelectStation }: PracticeMapProps) {
  const lanes = [...map.lanes, ...leaving];
  const nameOf = (slug: string) => displayMap.get(slug)?.name ?? lanes.find((l) => l.slug === slug)?.name ?? slug;
  const railWidth = Math.max(1, lanes.length) * 14 + 6;
  const index = new Map(map.stations.map((s, i) => [s.objectId, i]));

  const rails = (position: number, isHeader: boolean) => (
    <div aria-hidden className="relative shrink-0 self-stretch" style={{ width: railWidth }}>
      {lanes.map((lane, j) => {
        if (!lane.span) return null;
        const color = colors[lane.slug] ?? "#4F5D66";
        const [a, b] = lane.span;
        const x = 4 + j * 14 + 5;
        const leavingLane = j >= map.lanes.length;
        const dim = (selectedLane && selectedLane !== lane.slug) || leavingLane ? 0.3 : 1;
        // Header rows sit between stations: the rail continues if the lane spans across them.
        if (isHeader) {
          return position > a && position <= b ? (
            <span key={lane.slug} className="absolute inset-y-0 w-[2px]" style={{ left: x - 1, background: color, opacity: 0.5 * dim }} />
          ) : null;
        }
        const cell = lane.cells[map.stations[position].objectId];
        const inSpan = position >= a && position <= b;
        return (
          <span key={lane.slug} style={{ opacity: dim }}>
            {inSpan && position > a && <span className="absolute top-0 h-1/2 w-[2px]" style={{ left: x - 1, background: color, opacity: 0.5 }} />}
            {inSpan && position < b && <span className="absolute bottom-0 h-1/2 w-[2px]" style={{ left: x - 1, background: color, opacity: 0.5 }} />}
            {(cell === "full" || cell === "partial") && (
              <span
                className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full"
                style={{ left: x - 6, ...(cell === "full" ? { background: color } : { background: "var(--color-canvas)", boxShadow: `inset 0 0 0 2px ${color}`, backgroundImage: `linear-gradient(90deg, ${color} 50%, transparent 50%)` }) }}
              />
            )}
            {cell === "capable" && (
              <span className="absolute top-1/2 h-2 w-2 -translate-y-1/2 rounded-full border-[1.5px] bg-canvas" style={{ left: x - 4, borderColor: color }} />
            )}
          </span>
        );
      })}
    </div>
  );

  return (
    <div>
      {/* The products, each once */}
      <ul aria-label="Products in this practice" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {lanes.map((lane, j) => {
          const leavingLane = j >= map.lanes.length;
          const isNew = diff?.lanesAdded.includes(lane.slug);
          return (
            <li key={lane.slug} className="shrink-0">
              <button
                type="button"
                onClick={() => onSelectLane(lane.slug)}
                aria-pressed={selectedLane === lane.slug}
                className={`flex items-center gap-2 rounded-full border bg-surface py-1 pl-1 pr-3 text-left ${selectedLane === lane.slug ? "border-label-primary" : "border-separator"}`}
              >
                <LaneMark name={lane.name} color={leavingLane ? "#6F746E" : (colors[lane.slug] ?? "#4F5D66")} />
                <span className="text-[13px] leading-tight">
                  <span className={`block font-semibold text-label-primary ${leavingLane ? "line-through" : ""}`}>{lane.name}</span>
                  <span className="block text-[11px] text-label-secondary">
                    {leavingLane ? "Leaves" : isNew ? "Joins" : `${lane.carries.length} ${lane.carries.length === 1 ? "outcome" : "outcomes"}`}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <ol aria-label="What your practice accomplishes">
        {map.stages.map((stage) => {
          const first = index.get(stage.stations[0].objectId)!;
          return (
            <li key={stage.id}>
              <div className="flex">
                {rails(first, true)}
                <div className="flex items-baseline gap-3 pb-1 pl-2 pt-4">
                  <h3 className="font-display text-[18px] text-label-primary">{stage.name}</h3>
                  <StageState stations={stage.stations} />
                </div>
              </div>
              <ul>
                {stage.stations.map((s) => {
                  const i = index.get(s.objectId)!;
                  const change = diff?.stations[s.objectId];
                  const status = change && CHANGE_TEXT[change] ? { text: CHANGE_TEXT[change]!, tone: CHANGE_TONE[change]! } : stationStatus(s, nameOf);
                  return (
                    <li key={s.objectId} className="flex">
                      {rails(i, false)}
                      <button
                        type="button"
                        onClick={() => onSelectStation(s.objectId)}
                        aria-pressed={selectedStation === s.objectId}
                        className={`my-0.5 ml-2 min-h-[3.25rem] flex-1 rounded-lg px-2 py-2 text-left ${s.state === "open" ? "border-[1.5px] border-dashed border-label-quaternary" : ""} ${selectedStation === s.objectId ? "bg-fill-quaternary" : ""}`}
                      >
                        <span className="block text-[15px] leading-snug text-label-primary">{s.outcome}</span>
                        <span className="block text-[12px] leading-snug">
                          {s.carriers.length > 0 && !s.overlap && <span className="text-label-secondary">{s.carriers.map(nameOf).join(" + ")}</span>}
                          {status && <span className={`${s.carriers.length > 0 && !s.overlap ? "ml-1.5" : ""} ${status.tone}`}>{s.carriers.length > 0 && !s.overlap ? `· ${status.text}` : status.text}</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * A stage at a glance: one mark per outcome in it. Filled = carried in full,
 * half = partly, dashed ring = open, short rule = handled outside software or
 * not needed. The same states the columns show, read before the columns.
 */
function StageState({ stations }: { stations: MapStation[] }) {
  const words = { supported: "carried", partial: "partly carried", open: "open", elsewhere: "handled outside software", "not-needed": "not needed", external: "with an insurer" } as const;
  const counts = new Map<string, number>();
  for (const s of stations) counts.set(words[s.state], (counts.get(words[s.state]) ?? 0) + 1);
  const label = [...counts].map(([w, n]) => `${n} ${w}`).join(", ");
  return (
    <span role="img" aria-label={label} title={label} className="mt-1.5 flex items-center gap-1.5">
      {stations.map((s) =>
        s.state === "supported" ? (
          <span key={s.objectId} className="h-2 w-2 rounded-full bg-label-primary" />
        ) : s.state === "partial" ? (
          <span key={s.objectId} className="h-2 w-2 rounded-full border-[1.5px] border-label-primary" style={{ backgroundImage: "linear-gradient(90deg, var(--color-label-primary) 50%, transparent 50%)" }} />
        ) : s.state === "open" ? (
          <span key={s.objectId} className="h-2 w-2 rounded-full border-[1.5px] border-dashed border-negative-600" />
        ) : (
          <span key={s.objectId} className="h-[1.5px] w-2 bg-label-quaternary" />
        )
      )}
    </span>
  );
}

export function LaneMark({ name, color, large = false }: { name: string; color: string; large?: boolean }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-lg font-semibold tracking-tight text-white ${large ? "h-10 w-10 text-[14px]" : "h-8 w-8 text-[12px]"}`}
      style={{ background: color }}
    >
      {monogram(name)}
    </span>
  );
}
