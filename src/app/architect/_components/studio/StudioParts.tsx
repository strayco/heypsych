"use client";

/**
 * The pieces around the practice object: the practice summary beside it,
 * the foundation swap beneath it, and the domain inspector (Level 2).
 * Every figure is read from the derived practice model, the decision
 * artifact or the PracticeMap; nothing is computed here.
 */

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { JourneyStageId, MapDiff, PracticeMap } from "@/domains/architect/world/practice-map";
import type { DerivedPracticeModel } from "@/domains/architect/services/practice-model";
import type { ArchitectureMove, MoveConsequences } from "@/domains/architect/services/architecture-moves";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import { formatDollars, formatSessions } from "@/domains/practice-economics";
import { LaneMark } from "./PracticeMap";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ============================================================================
// THE PRACTICE SUMMARY
// ============================================================================

export interface VersionRow {
  id: string;
  label: string;
  products: string[];
  monthlyCents: number;
  unpriced: number;
  isCurrent: boolean;
}

export function PracticeSummary({
  map,
  model,
  preview,
  consequences,
  versions,
  previewingId,
  onPreviewVersion,
  onFillOpen,
  onOpenFuture,
}: {
  map: PracticeMap;
  model: DerivedPracticeModel;
  preview: ArchitectureMove | null;
  consequences: MoveConsequences | null;
  versions: VersionRow[];
  previewingId: string | null;
  onPreviewVersion: (id: string) => void;
  onFillOpen: (() => void) | null;
  onOpenFuture: () => void;
}) {
  const f = model.economics.status === "complete" ? model.economics.figures : null;
  const examples = model.economics.status === "complete" && model.economics.examples.length > 0;
  const carried = map.counts.supported + map.counts.partial;
  const delta = (cents: number | null) =>
    cents === null || cents === 0 ? null : (
      <span className={`ml-2 text-[14px] font-medium ${cents > 0 ? "text-positive-700" : "text-negative-700"}`}>
        {cents > 0 ? "+" : "−"}
        {formatDollars(Math.abs(cents))}
      </span>
    );

  return (
    <aside aria-label="Your practice system" className="rounded-[1.75rem] border border-[rgba(120,104,76,0.16)] bg-[#FFFDF9]/90 p-6 shadow-[0_24px_60px_-36px_rgba(74,67,54,0.5)]">
      <h2 className="font-display text-[26px] leading-tight text-label-primary">Your practice system</h2>
      <p className="mt-1 text-[13px] uppercase tracking-[0.14em] text-label-tertiary">{preview ? "If you make this change" : "As composed now"}</p>

      <div className="mt-5 space-y-4">
        <div>
          <p className="text-[13px] text-label-secondary">Software</p>
          <p className="font-display text-[34px] leading-none tabular-nums text-label-primary">
            {formatDollars(model.cost.knownMonthlyCents)}
            <span className="font-sans text-[15px] text-label-secondary"> / month</span>
            {consequences && consequences.softwareDeltaCents !== 0 && (
              <span className={`ml-2 font-sans text-[14px] font-medium ${consequences.softwareDeltaCents < 0 ? "text-positive-700" : "text-negative-700"}`}>
                {consequences.softwareDeltaCents < 0 ? "−" : "+"}
                {formatDollars(Math.abs(consequences.softwareDeltaCents))}
              </span>
            )}
          </p>
          <p className="mt-1 text-[13px] text-label-secondary">
            {plural(map.counts.products, "product")} carry {carried} of {map.counts.stations}
            {model.cost.isIncomplete && ` · ${plural(model.cost.unknownCount + model.cost.quoteCount, "price")} not published`}
          </p>
        </div>
        {f && (
          <div className="grid grid-cols-2 gap-4 border-t border-separator pt-4">
            <div>
              <p className="text-[13px] text-label-secondary">Operating profit</p>
              <p className="text-[19px] font-semibold tabular-nums text-label-primary">
                {formatDollars(f.annual.operatingProfitCents)}
                <span className="text-[13px] font-normal text-label-secondary">/yr</span>
              </p>
              {consequences && consequences.profitAfter !== null && consequences.profitBefore !== null && <p>{delta(consequences.profitAfter - consequences.profitBefore)}</p>}
            </div>
            <div>
              <p className="text-[13px] text-label-secondary">Breaks even at</p>
              <p className="text-[19px] font-semibold tabular-nums text-label-primary">
                {f.breakEven.sessionsPerWeek === null ? "—" : formatSessions(f.breakEven.sessionsPerWeek)}
                <span className="text-[13px] font-normal text-label-secondary"> sessions/wk</span>
              </p>
            </div>
          </div>
        )}
        {f && (
          <button type="button" onClick={onOpenFuture} className="block w-full text-left">
            <Spark months={f.monthly.map((m) => m.cumulativeCents)} />
            <span className="mt-1 block text-[12px] text-label-tertiary">
              First two years of cash{f.startup.paybackMonth ? `, startup costs back by month ${f.startup.paybackMonth}` : ""}.{examples ? " Example figures." : ""}
            </span>
          </button>
        )}
      </div>

      {onFillOpen && !preview && map.counts.open > 0 && (
        <div className="mt-5 rounded-2xl bg-[#F6EFE4] p-4">
          <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-[#8A6326]">Next decision</p>
          <p className="mt-1 text-[15px] leading-snug text-label-primary">
            Nothing carries {map.stations.filter((s) => s.state === "open").map((s) => s.name.toLowerCase()).join(" or ")} yet.
          </p>
          <button type="button" onClick={onFillOpen} className="mt-2 text-[14px] font-medium text-label-primary underline underline-offset-4">
            See what would carry it, keeping your products
          </button>
        </div>
      )}

      {versions.length > 1 && (
        <div className="mt-5 border-t border-separator pt-4">
          <p className="text-[13px] text-label-secondary">Other versions of this practice</p>
          <ul className="mt-2 space-y-1">
            {versions.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  disabled={v.isCurrent}
                  aria-pressed={previewingId === v.id}
                  onClick={() => onPreviewVersion(v.id)}
                  className={`flex w-full items-baseline justify-between gap-3 rounded-xl px-3 py-2 text-left ${previewingId === v.id ? "bg-[#F6EFE4]" : "hover:bg-fill-quaternary"} disabled:cursor-default`}
                >
                  <span className="min-w-0">
                    <span className="block text-[14px] font-medium text-label-primary">{v.label}</span>
                    <span className="block truncate text-[12px] text-label-secondary">{v.isCurrent ? "Your practice now" : v.products.join(" + ")}</span>
                  </span>
                  <span className="shrink-0 text-[13px] tabular-nums text-label-secondary">
                    {formatDollars(v.monthlyCents)}
                    {v.unpriced ? "+" : ""}/mo
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}

function Spark({ months }: { months: number[] }) {
  const W = 280;
  const H = 56;
  const lo = Math.min(0, ...months);
  const hi = Math.max(0, ...months);
  const span = hi - lo || 1;
  const x = (i: number) => (i / Math.max(1, months.length - 1)) * W;
  const y = (v: number) => 4 + (1 - (v - lo) / span) * (H - 8);
  const d = months.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-14 w-full" aria-hidden>
      <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="var(--color-separator)" />
      <path d={`${d} L${W},${y(0)} L0,${y(0)} Z`} fill="var(--color-positive)" opacity="0.12" />
      <path d={d} fill="none" stroke="var(--color-label-primary)" strokeWidth="2" />
    </svg>
  );
}

// ============================================================================
// SWAP THE FOUNDATION
// ============================================================================

export function FoundationSwap({
  current,
  options,
  previewingId,
  onPreview,
}: {
  current: string;
  options: { move: ArchitectureMove; consequences: MoveConsequences; diff: MapDiff; name: string; color: string }[];
  previewingId: string | null;
  onPreview: (move: ArchitectureMove) => void;
}) {
  if (options.length === 0) return null;
  return (
    <div id="foundations" className="scroll-mt-24">
      <p className="text-center text-[13px] text-label-secondary">
        Build it on something other than <span className="font-medium text-label-primary">{current}</span>
      </p>
      <ul className="mt-3 flex flex-wrap justify-center gap-2.5">
        {options.map(({ move, consequences: c, diff, name, color }) => {
          const active = previewingId === move.id;
          const bits = [
            c.softwareDeltaCents === 0 ? "same cost" : `${c.softwareDeltaCents < 0 ? "−" : "+"}${formatDollars(Math.abs(c.softwareDeltaCents))}/mo`,
            diff.lost ? `${diff.lost} would open` : null,
            c.unpricedAfter > c.unpricedBefore ? "price unpublished" : null,
          ].filter(Boolean);
          return (
            <li key={move.id}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onPreview(move)}
                className={`flex items-center gap-2.5 rounded-full border py-1.5 pl-1.5 pr-4 text-left transition-colors ${active ? "border-label-primary bg-surface" : "border-[rgba(120,104,76,0.2)] bg-[#FFFDF9] hover:border-label-tertiary"}`}
              >
                <LaneMark name={name} color={color} />
                <span className="leading-tight">
                  <span className="block text-[14px] font-semibold text-label-primary">{name}</span>
                  <span className="block text-[12px] tabular-nums text-label-secondary">{bits.join(" · ")}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ============================================================================
// LEVEL 2: A DOMAIN
// ============================================================================

export function DomainInspector({
  stageId,
  map,
  colors,
  displayMap,
  onSelectProduct,
  onSelectOutcome,
  onClose,
}: {
  stageId: JourneyStageId;
  map: PracticeMap;
  colors: Record<string, string>;
  displayMap: Map<string, ArchitectProductDisplay>;
  onSelectProduct: (slug: string) => void;
  onSelectOutcome: (objectId: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const stage = map.stages.find((s) => s.id === stageId);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      back?.focus?.();
    };
  }, [stageId, onClose]);
  if (!stage) return null;
  const nameOf = (slug: string) => displayMap.get(slug)?.name ?? map.lanes.find((l) => l.slug === slug)?.name ?? slug;
  const working = map.lanes.filter((l) => stage.stations.some((s) => s.carriers.includes(l.slug)));

  return (
    <aside
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-label={stage.name}
      className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] flex-col rounded-t-[1.75rem] border-t border-separator bg-[#FFFDF9] shadow-floating focus:outline-none motion-safe:animate-[sheetIn_200ms_ease-out] md:inset-x-auto md:right-0 md:top-16 md:max-h-none md:w-[27rem] md:rounded-none md:border-l md:border-t-0"
    >
      <header className="flex items-start justify-between border-b border-separator px-6 py-5">
        <div>
          <h2 className="font-display text-[28px] leading-tight text-label-primary">{stage.name}</h2>
          {working.length === 0 ? (
            <p className="mt-1 text-[14px] text-label-secondary">Nothing carries this part of the practice yet.</p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {working.map((l) => (
                <button key={l.slug} type="button" onClick={() => onSelectProduct(l.slug)} className="flex items-center gap-2 rounded-full border border-separator bg-surface py-1 pl-1 pr-3 text-[13px] font-medium text-label-primary hover:bg-fill-quaternary">
                  <LaneMark name={l.name} color={colors[l.slug] ?? "#4F5D66"} />
                  {l.name}
                </button>
              ))}
            </div>
          )}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 rounded-full p-2 text-label-secondary hover:bg-fill-quaternary">
          <X className="h-4 w-4" />
        </button>
      </header>
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <ul className="space-y-3">
          {stage.stations.map((s) => (
            <li key={s.objectId} className="rounded-2xl border border-[rgba(120,104,76,0.16)] bg-surface p-4">
              <button type="button" onClick={() => onSelectOutcome(s.objectId)} className="block w-full text-left">
                <span className="block text-[16px] font-medium text-label-primary">{s.outcome}</span>
                <span className="mt-0.5 block text-[13px] text-label-secondary">
                  {s.name} ·{" "}
                  <span className={s.state === "open" ? "text-negative-700" : s.state === "partial" ? "text-caution-800" : ""}>
                    {{ supported: "carried in full", partial: "partly carried", open: "open", elsewhere: "handled outside software", "not-needed": "not needed", external: "arranged with an insurer" }[s.state]}
                  </span>
                </span>
                {(s.missingParts.length > 0 || s.partialParts.length > 0) && (
                  <span className="mt-1 block text-[12px] text-label-tertiary">
                    {[...s.missingParts.map((p) => `${p}: not carried`), ...s.partialParts.map((p) => `${p}: partly`)].join(" · ")}
                  </span>
                )}
                <span className="mt-2 block text-[13px] font-medium text-accent-700">{s.state === "open" ? "Choose what carries it" : "Compare what could carry it"}</span>
              </button>
              {working.length > 1 && s.carriers.length > 0 && (
                <span className="mt-2 flex items-center gap-1.5 text-[12px] text-label-secondary">
                  {s.carriers.map((slug) => (
                    <span key={slug} aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: colors[slug] ?? "#4F5D66" }} />
                  ))}
                  <span>{s.carriers.map(nameOf).join(" and ")}{s.overlap ? ": carried twice" : ""}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
