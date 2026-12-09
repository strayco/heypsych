"use client";

/**
 * Other versions of the same practice.
 *
 * A handful of complete setups that the optimizer found genuinely different
 * (best on one objective each, plus the best balance), each drawn in the
 * map's own grammar at thumbnail size so the difference is seen before it is
 * read. Choosing one previews it on the map itself.
 */

import type { PracticeMap } from "@/domains/architect/world/practice-map";
import type { ArchitectureDecision } from "@/domains/decision/architecture-decision";
import type { PracticeVersion } from "@/domains/architect/services/architecture-moves";
import { formatDollars } from "@/domains/practice-economics";

export interface VersionView {
  version: PracticeVersion;
  map: PracticeMap;
  moveId: string;
}

export function PracticeVersions({
  views,
  decision,
  colors,
  previewingId,
  onPreview,
  onOpenAll,
}: {
  views: VersionView[];
  decision: ArchitectureDecision;
  colors: Record<string, string>;
  previewingId: string | null;
  onPreview: (view: VersionView) => void;
  onOpenAll: () => void;
}) {
  if (views.length === 0) return null;
  return (
    <div>
      <ul className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {views.map((view) => {
          const alt = decision.alternatives.find((a) => a.id === view.version.alternativeId)!;
          const active = previewingId === view.moveId;
          return (
            <li key={view.moveId} className="w-[78vw] shrink-0 snap-start sm:w-auto">
              <button
                type="button"
                aria-pressed={active}
                disabled={view.version.isCurrent}
                onClick={() => onPreview(view)}
                className={`group block w-full rounded-2xl border p-4 text-left transition-colors ${active ? "border-label-primary bg-surface" : "border-separator hover:border-label-tertiary"} disabled:cursor-default`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-[15px] font-semibold text-label-primary">{view.version.label}</span>
                  {view.version.isCurrent && <span className="text-[12px] text-label-secondary">Your practice now</span>}
                </span>
                <MiniMap map={view.map} colors={colors} />
                <span className="mt-2 block text-[13px] leading-snug text-label-primary">{view.version.products.map((p) => p.name).join(" + ")}</span>
                <span className="mt-1 block text-[12px] tabular-nums text-label-secondary">
                  {formatDollars(alt.objectives.knownMonthlyCents)}/mo
                  {alt.objectives.unpricedCount > 0 && ` + ${alt.objectives.unpricedCount} unpriced`} · {alt.coverage.full} of {alt.coverage.needed} capabilities in full
                  {alt.operatingProfitCents !== null && ` · ${formatDollars(alt.operatingProfitCents)}/yr profit`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[13px] text-label-secondary">
        {decision.search.setupsFound.toLocaleString("en-US")} complete setups evaluated for this practice; {decision.search.frontierSize} are not beaten on every count.{" "}
        <button type="button" onClick={onOpenAll} className="font-medium text-label-primary underline underline-offset-2">
          Compare them precisely
        </button>
      </p>
    </div>
  );
}

/** The map at thumbnail size: columns are outcomes, bars are products. */
export function MiniMap({ map, colors }: { map: PracticeMap; colors: Record<string, string> }) {
  const cols = Math.max(1, map.stations.length);
  const rows = Math.max(1, map.lanes.length);
  const W = 240;
  const rowH = 9;
  const H = rows * (rowH + 4) + 6;
  const cw = W / cols;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" aria-hidden>
      {map.stations.map((s, i) =>
        s.state === "open" ? <rect key={s.objectId} x={i * cw + 1} y={1} width={cw - 2} height={H - 2} rx={2} fill="none" stroke="var(--color-negative)" strokeDasharray="2 2" strokeWidth="1" /> : null
      )}
      {map.lanes.map((lane, r) => {
        const color = colors[lane.slug] ?? "#4F5D66";
        const yy = 4 + r * (rowH + 4);
        return (
          <g key={lane.slug}>
            {lane.span && <rect x={lane.span[0] * cw + cw / 2} y={yy + rowH / 2 - 0.75} width={(lane.span[1] - lane.span[0]) * cw} height={1.5} fill={color} opacity={0.45} />}
            {map.stations.map((s, i) => {
              const cell = lane.cells[s.objectId];
              if (cell !== "full" && cell !== "partial") return null;
              return <rect key={s.objectId} x={i * cw + 1} y={yy} width={cw - 2} height={rowH} rx={1.5} fill={cell === "full" ? color : "none"} stroke={color} strokeWidth={cell === "partial" ? 1.2 : 0} />;
            })}
          </g>
        );
      })}
    </svg>
  );
}
