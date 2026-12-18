"use client";

/**
 * The practice, stage by stage: Access → Intake → Care → Payment →
 * Operations, each with its real state from the practice map and the tools
 * that carry it. Choosing a stage opens its panel below. While a change is
 * previewed, the stages it reaches light up and say what changes there; the
 * others quiet down, so the consequence is seen across the practice before
 * anything is applied.
 *
 * Tabs (WAI-ARIA): arrow keys, Home and End move between stages.
 */

import { useEffect, useRef } from "react";
import Image from "next/image";
import { AlertCircle, ArrowRight, Check } from "lucide-react";
import type { JourneyStageId, PracticeMap } from "@/domains/architect/world/practice-map";
import type { StageImpact } from "@/domains/architect/plan";
import { ProductMonogram } from "@/components/catalog/ProductChip";
import { ILLUSTRATIONS } from "@/lib/illustrations/registry";
import { STAGE_UI, stageStatus } from "./stage-ui";

export const stageTabId = (id: JourneyStageId) => `stage-tab-${id}`;
export const STAGE_PANEL_ID = "stage-panel";

function StatusMark({ open, size = "md" }: { open: boolean; size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-[18px] w-[18px]" : "h-6 w-6";
  const icon = size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5";
  return open ? (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-caution-100 text-caution-700 ${box}`}>
      <AlertCircle aria-hidden className={icon} strokeWidth={2.4} />
    </span>
  ) : (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-botanical-100 text-botanical-700 ${box}`}>
      <Check aria-hidden className={icon} strokeWidth={2.6} />
    </span>
  );
}

export function PracticeStrip({
  map,
  selected,
  onSelect,
  impacts,
  names,
}: {
  map: PracticeMap;
  /** The open stage; null while the tools that run the whole practice are open instead. */
  selected: JourneyStageId | null;
  onSelect: (id: JourneyStageId) => void;
  /** While a change is previewed: which stages it reaches. */
  impacts: StageImpact[] | null;
  names: Map<string, string>;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const stages = map.stages;

  // Phones: keep the open stage in view in the rail.
  useEffect(() => {
    const box = rail.current;
    const el = box?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !box || box.scrollWidth <= box.clientWidth) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({ left: Math.max(0, el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2), behavior: reduce ? "auto" : "smooth" });
  }, [selected]);

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const last = stages.length - 1;
    const to = e.key === "ArrowRight" ? Math.min(last, i + 1) : e.key === "ArrowLeft" ? Math.max(0, i - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (to === null) return;
    e.preventDefault();
    onSelect(stages[to].id);
    document.getElementById(stageTabId(stages[to].id))?.focus();
  };

  return (
    <div
      ref={rail}
      role="tablist"
      aria-label="Stages of the practice"
      className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 pt-1 [scrollbar-width:none] sm:-mx-8 sm:px-8 md:mx-0 md:grid md:grid-cols-5 md:gap-3 md:overflow-visible md:px-0 md:pb-0 lg:gap-4 [&::-webkit-scrollbar]:hidden"
    >
      {stages.map((stage, i) => {
        const ui = STAGE_UI[stage.id];
        const status = stageStatus(stage);
        const on = stage.id === selected;
        const impact = impacts?.find((x) => x.stageId === stage.id) ?? null;
        const lit = !!impact?.affected;
        const quiet = !!impacts && !lit;
        const carriers = [...new Set(stage.stations.flatMap((s) => s.carriers))];
        const art = ILLUSTRATIONS[ui.art];
        const label = `${ui.title}: ${lit ? `changes (${impact!.notes.join("; ")})` : status.open ? status.action : "covered"}`;
        return (
          <button
            key={stage.id}
            id={stageTabId(stage.id)}
            type="button"
            role="tab"
            aria-selected={on}
            aria-controls={STAGE_PANEL_ID}
            aria-label={label}
            tabIndex={on || (selected === null && i === 0) ? 0 : -1}
            onClick={() => onSelect(stage.id)}
            onKeyDown={(e) => onKey(e, i)}
            className={`group relative flex min-h-[48px] shrink-0 items-center gap-2.5 rounded-[24px] py-2 pl-3 pr-4 text-left transition-[background-color,box-shadow,opacity,filter] duration-300 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50 md:block md:min-w-0 md:rounded-[22px] md:p-4 lg:flex lg:items-start lg:gap-3.5 ${
              on
                ? `${lit ? "bg-sky-50" : "bg-white"} shadow-elevated ring-2 ring-evergreen-700`
                : lit
                  ? "bg-sky-50 ring-2 ring-sky-400"
                  : quiet
                    ? // A stage a change does not reach steps back without losing legible text: the card empties and its picture greys, the words keep full contrast.
                      "bg-transparent ring-1 ring-separator hover:bg-white [&_img]:opacity-40 [&_img]:grayscale"
                    : "bg-white/80 ring-1 ring-separator hover:bg-white hover:ring-evergreen-200"
            }`}
          >
            {/* The arrow to the next stage (tablet up). */}
            {i < stages.length - 1 && <ArrowRight aria-hidden className="absolute -right-[15px] top-1/2 z-10 hidden h-3.5 w-3.5 -translate-y-1/2 text-label-quaternary md:block lg:-right-[17px]" />}

            {/* Desktop: the stage's picture. */}
            <span aria-hidden className="relative hidden h-[60px] w-[60px] shrink-0 overflow-hidden rounded-2xl lg:block" style={{ background: art.ground }}>
              <Image src={art.src} alt="" width={art.width} height={art.height} unoptimized className="h-full w-full object-cover" style={{ objectPosition: art.focus }} />
            </span>

            <ui.icon aria-hidden className={`h-5 w-5 shrink-0 md:mb-2 lg:hidden ${lit ? "text-sky-700" : "text-evergreen-700"}`} />

            <span className="min-w-0 flex-1">
              <span className="flex items-start justify-between gap-2">
                <span className="font-display text-[16px] font-semibold leading-tight tracking-[-0.01em] text-label-primary md:text-[18px] lg:text-[20px]">{ui.title}</span>
                <span className="hidden md:block">
                  <StatusMark open={status.open} />
                </span>
              </span>
              <span className="mt-1 hidden text-[13px] leading-snug text-label-secondary lg:block">{ui.note}</span>
              {lit ? (
                <span className="mt-2 hidden rounded-lg bg-white/80 px-2 py-1 text-[12.5px] font-medium leading-snug text-sky-800 ring-1 ring-sky-200 md:block">{impact!.notes[0]}</span>
              ) : status.action ? (
                <span className="mt-2 hidden rounded-full bg-caution-50 px-2.5 py-1 text-[12px] font-medium text-caution-800 ring-1 ring-caution-200 md:inline-flex">{status.action}</span>
              ) : null}
              {carriers.length > 0 && !lit && (
                <span className="mt-2.5 hidden items-center gap-1 lg:flex">
                  {carriers.slice(0, 4).map((slug) => (
                    <ProductMonogram key={slug} slug={slug} name={names.get(slug) ?? slug} size={20} />
                  ))}
                  {carriers.length > 4 && <span className="text-[12px] text-label-tertiary">+{carriers.length - 4}</span>}
                </span>
              )}
            </span>

            {/* Phones: the state as a mark beside the name. */}
            <span className="md:hidden">{lit ? <span aria-hidden className="block h-2.5 w-2.5 rounded-full bg-sky-500" /> : <StatusMark open={status.open} size="sm" />}</span>

            {on && <span aria-hidden className="absolute -bottom-[10px] left-1/2 hidden h-4 w-4 -translate-x-1/2 rotate-45 rounded-[3px] bg-evergreen-700 md:block" />}
          </button>
        );
      })}
    </div>
  );
}
