"use client";

/**
 * One stage of the practice, open: its picture, what runs each part of its
 * work now, the practice's own numbers for it (edited in place), and the
 * choices the stage involves. Choosing an option previews it across the
 * whole practice; nothing changes until it is applied.
 */

import Image from "next/image";
import type { MapStation, PracticeMap } from "@/domains/architect/world/practice-map";
import type { WorldObjectId } from "@/domains/architect/world/object-registry";
import { ProductMonogram } from "@/components/catalog/ProductChip";
import { ILLUSTRATIONS } from "@/lib/illustrations/registry";
import { STAGE_PANEL_ID, stageTabId } from "./PracticeStrip";
import { STAGE_UI, STATE_WORDS, stageStatus, type IconType } from "./stage-ui";
import { InlineNumber } from "./InlineNumber";
import type { StageNumber } from "./stage-numbers";

export interface OptionCard {
  id: string;
  label: string;
  note: string;
  icon?: IconType;
  current: boolean;
  /** Whether its consequences are worked out yet. */
  ready: boolean;
  /** One consequence in words, once worked out. */
  meta?: string;
}

export interface StageOptions {
  title: string;
  subtitle?: string;
  options: OptionCard[];
}

function FunctionRow({ station, names, change, detail, stateText, onChange, locked }: { station: MapStation; names: Map<string, string>; change?: string; detail?: string; stateText?: string; onChange: () => void; locked: boolean }) {
  const state = stateText ? { text: stateText, tone: "text-label-secondary" } : STATE_WORDS[station.state];
  return (
    <li className={`flex items-start gap-3 py-3.5 ${change ? "-mx-3 rounded-xl bg-sky-50 px-3 ring-1 ring-sky-200" : ""}`}>
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-semibold text-label-primary">{station.name}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px]">
          <span className={state.tone}>{state.text}</span>
          {station.carriers.map((slug) => (
            <span key={slug} className="inline-flex items-center gap-1.5 text-label-secondary">
              <span aria-hidden className="text-label-quaternary">·</span>
              <ProductMonogram slug={slug} name={names.get(slug) ?? slug} size={18} />
              {names.get(slug) ?? slug}
            </span>
          ))}
        </span>
        {detail && <span className="mt-1 block text-[13px] leading-snug text-label-secondary">{detail}</span>}
        {change && <span className="mt-1.5 block text-[13.5px] font-medium leading-snug text-sky-800">{change}</span>}
        {station.missingParts.length > 0 && station.state === "partial" && (
          <span className="mt-1 block text-[12.5px] leading-snug text-label-secondary">No tool here does {station.missingParts.join(", ").toLowerCase()}, by HeyPsych’s records.</span>
        )}
      </span>
      {!locked && !station.isExternal && (
        <button type="button" onClick={onChange} className="min-h-[40px] shrink-0 rounded-full px-3.5 text-[13.5px] font-medium text-evergreen-800 ring-1 ring-separator hover:bg-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/50">
          {station.state === "open" ? "Choose" : "Change"}
          <span className="sr-only"> the tool for {station.name.toLowerCase()}</span>
        </button>
      )}
    </li>
  );
}

export function OptionCards({ title, subtitle, options, selected, onSelect }: StageOptions & { selected: string | null; onSelect: (id: string | null) => void }) {
  return (
    <div>
      <h3 className="hp-subheading">{title}</h3>
      {subtitle && <p className="mt-0.5 text-[13.5px] leading-snug text-label-secondary">{subtitle}</p>}
      <div role="radiogroup" aria-label={title} className="mt-4 grid gap-2.5">
        {options.map((o) => {
          const on = o.current ? selected === null : selected === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-disabled={!o.current && !o.ready ? true : undefined}
              onClick={() => (o.current ? onSelect(null) : o.ready ? onSelect(o.id) : undefined)}
              className={`flex min-h-[56px] items-start gap-3.5 rounded-[18px] px-4 py-3.5 text-left transition-[background-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50 ${
                on ? (o.current ? "bg-evergreen-50 ring-2 ring-evergreen-700" : "bg-sky-50 ring-2 ring-sky-500") : "bg-white ring-1 ring-separator hover:ring-evergreen-300"
              } ${!o.current && !o.ready ? "cursor-wait opacity-60" : ""}`}
            >
              <span aria-hidden className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ring-2 ${on ? (o.current ? "bg-evergreen-700 ring-evergreen-700" : "bg-sky-600 ring-sky-600") : "ring-label-quaternary"}`}>
                {on && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  {o.icon && <o.icon aria-hidden className={`h-[18px] w-[18px] shrink-0 ${on && !o.current ? "text-sky-700" : "text-evergreen-700"}`} />}
                  <span className="text-[15px] font-semibold leading-tight text-label-primary">{o.label}</span>
                </span>
                <span className="mt-1 block text-[13.5px] leading-snug text-label-secondary">{o.note}</span>
                {o.current ? (
                  <span className="mt-1.5 block text-[12.5px] font-medium text-evergreen-800">Your plan now</span>
                ) : o.meta ? (
                  <span className={`mt-1.5 block text-[12.5px] font-medium leading-snug ${on ? "text-sky-800" : "text-label-secondary"}`}>{o.meta}</span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function StagePanel({
  stage,
  names,
  changes,
  numbers,
  previewing,
  options,
  selectedOption,
  onSelectOption,
  onChangeFunction,
  onEditNumber,
  aside,
  details,
  stateText,
}: {
  stage: PracticeMap["stages"][number];
  names: Map<string, string>;
  /** While previewing: what the change does to each function. */
  changes: Partial<Record<WorldObjectId, string>> | null;
  numbers: StageNumber[];
  previewing: boolean;
  options: StageOptions | null;
  selectedOption: string | null;
  onSelectOption: (id: string | null) => void;
  onChangeFunction: (id: WorldObjectId) => void;
  onEditNumber: (n: StageNumber, value: number | null) => void;
  /** In place of options, when a stage has no choices of its own. */
  aside?: React.ReactNode;
  /** More about a function than its state (video: included or an add-on, in use or not). */
  details?: Partial<Record<WorldObjectId, string>>;
  /** A function's state in other words than the map's (video available but not in use). */
  stateText?: Partial<Record<WorldObjectId, string>>;
}) {
  const ui = STAGE_UI[stage.id];
  const art = ILLUSTRATIONS[ui.art];
  const status = stageStatus(stage);
  return (
    <section
      id={STAGE_PANEL_ID}
      role="tabpanel"
      aria-labelledby={stageTabId(stage.id)}
      className="hp-panel-in grid overflow-hidden rounded-[28px] bg-white ring-1 ring-separator md:grid-cols-2 lg:grid-cols-[minmax(200px,0.62fr)_minmax(0,1fr)_minmax(0,1fr)]"
    >
      <div aria-hidden className="relative h-28 overflow-hidden sm:h-36 md:col-span-2 md:h-44 lg:col-span-1 lg:h-auto lg:min-h-[320px]" style={{ background: art.ground }}>
        <Image src={art.src} alt="" width={art.width} height={art.height} unoptimized className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: art.focus }} />
      </div>

      <div className="min-w-0 p-5 sm:p-7">
        <h2 className="hp-heading">{ui.title}</h2>
        <p className="mt-1 text-[15px] text-label-secondary">{ui.note}.</p>
        {status.action && !previewing && <p className="mt-2.5 inline-flex rounded-full bg-caution-50 px-2.5 py-1 text-[12.5px] font-medium text-caution-800 ring-1 ring-caution-200 md:hidden">{status.action}</p>}

        <h3 className="mt-6 text-[13px] font-semibold text-label-tertiary">{previewing ? "With this change" : "What runs it now"}</h3>
        <ul className="mt-1 divide-y divide-separator">
          {stage.stations.map((st) => (
            <FunctionRow key={st.objectId} station={st} names={names} change={changes?.[st.objectId]} detail={details?.[st.objectId]} stateText={stateText?.[st.objectId]} locked={previewing} onChange={() => onChangeFunction(st.objectId)} />
          ))}
        </ul>

        {numbers.length > 0 && (
          <>
            <h3 className="mt-6 text-[13px] font-semibold text-label-tertiary">{numbers.some((n) => !n.entered) ? "Its numbers · examples until you set them" : "Its numbers"}</h3>
            <div className="mt-1 divide-y divide-separator">
              {numbers.map((n) => (
                <InlineNumber
                  key={n.path}
                  label={n.label}
                  value={n.value}
                  unit={n.unit}
                  per={n.per}
                  nullable={n.nullable}
                  max={n.max}
                  integer={n.integer}
                  entered={n.entered}
                  readOnly={previewing}
                  onCommit={(v) => onEditNumber(n, v)}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="min-w-0 border-t border-separator p-5 sm:p-7 md:border-l md:border-t-0 lg:border-l">
        {options ? <OptionCards {...options} selected={selectedOption} onSelect={onSelectOption} /> : aside}
      </div>
    </section>
  );
}
