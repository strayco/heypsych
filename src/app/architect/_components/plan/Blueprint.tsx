"use client";

/**
 * The practice as a blueprint: the presentational parts.
 *
 * Five stages a client passes through (access, intake, care, payment,
 * operations), each with its real state from the practice map: covered, or
 * the decision still open. Choosing a stage opens what runs it now, the
 * choices that stage actually involves, and, for any choice, what would
 * change before anything is changed. Nothing here computes; every state and
 * consequence comes from the domain (practice map, what-ifs, consequences).
 */

import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, Armchair, Check, ClipboardList, CreditCard, Footprints, LayoutList, Laptop, Signpost, Wallet, Settings2, X, AlertCircle } from "lucide-react";
import type { JourneyStageId, MapStation, PracticeMap } from "@/domains/architect/world/practice-map";
import type { ChangeFragment, ChangeTopic, PracticeChange } from "@/domains/architect/plan";
import { ProductMonogram } from "@/components/catalog/ProductChip";

export const STAGE_UI: Record<JourneyStageId, { title: string; note: string; icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }> }> = {
  found: { title: "Access", note: "How clients find you and ask for care", icon: Signpost },
  welcome: { title: "Intake", note: "Booking, forms and staying in touch", icon: ClipboardList },
  care: { title: "Care", note: "Seeing clients, in person or online", icon: Armchair },
  paid: { title: "Payment", note: "Getting paid and keeping records", icon: CreditCard },
  run: { title: "Operations", note: "Running the practice", icon: Settings2 },
};

const OPEN: ReadonlySet<MapStation["state"]> = new Set(["open", "partial"]);

export function stageStatus(stage: PracticeMap["stages"][number]): { open: boolean; action: string | null } {
  const first = stage.stations.find((s) => OPEN.has(s.state));
  if (!first) return { open: false, action: null };
  return { open: true, action: first.state === "open" ? `Choose ${first.name.toLowerCase()}` : `Finish ${first.name.toLowerCase()}` };
}

/** A headline fragment read on its own: "$228 more a year" means the practice earns more, so it says so. */
export function plainFragment(text: string): string {
  const year = text.match(/^(\$[\d,]+) (more|less) a year$/);
  if (year) return `Earns ${year[1]} ${year[2]} a year`;
  const first = text.match(/^(\$[\d,]+) (more|less) in the first 12 months$/);
  if (first) return `Brings in ${first[1]} ${first[2]} in the first 12 months`;
  return text.replace(/^./, (c) => c.toUpperCase());
}

function StageBadge({ open, small }: { open: boolean; small?: boolean }) {
  const box = small ? "h-[18px] w-[18px]" : "h-6 w-6";
  const icon = small ? "h-3 w-3" : "h-4 w-4";
  return open ? (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-caution-100 text-caution-700 ${box}`} aria-label="Has a decision open">
      <AlertCircle aria-hidden className={icon} />
    </span>
  ) : (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-botanical-100 text-botanical-700 ${box}`} aria-label="Covered">
      <Check aria-hidden className={icon} />
    </span>
  );
}

/**
 * The five stages of the work. On a phone it is a row of compact stage pills (the selected
 * stage's description and open decision show in its panel); from tablet up, five cards with
 * the description, the open decision and a notch pointing at the panel below.
 */
export function StageStrip({ map, selected, onSelect }: { map: PracticeMap; selected: JourneyStageId; onSelect: (id: JourneyStageId) => void }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    const box = row.current;
    if (!el || !box || box.scrollWidth <= box.clientWidth) return;
    const left = el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2;
    box.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [selected]);
  return (
    <div ref={row} role="tablist" aria-label="Stages of the practice" className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-5 sm:gap-3 sm:overflow-visible sm:px-0 sm:py-0 [&::-webkit-scrollbar]:hidden">
      {map.stages.map((stage, i) => {
        const ui = STAGE_UI[stage.id];
        const status = stageStatus(stage);
        const on = stage.id === selected;
        return (
          <button
            key={stage.id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onSelect(stage.id)}
            className={`relative flex shrink-0 items-center gap-2 rounded-full py-2 pl-3 pr-3.5 text-left transition-[background-color,box-shadow] duration-200 sm:block sm:min-w-0 sm:rounded-[22px] sm:p-4 ${
              on ? "bg-white shadow-elevated ring-2 ring-evergreen-700" : "bg-white/70 ring-1 ring-separator hover:bg-white"
            }`}
          >
            {i < map.stages.length - 1 && <ArrowRight aria-hidden className="absolute -right-[19px] top-1/2 z-10 hidden h-4 w-4 -translate-y-1/2 text-label-quaternary sm:block" />}
            <span className="flex items-start justify-between gap-2">
              <ui.icon aria-hidden className="h-5 w-5 text-evergreen-700 sm:h-6 sm:w-6" />
              <span className="hidden sm:block">
                <StageBadge open={status.open} />
              </span>
            </span>
            <span className="block text-[15px] font-semibold text-label-primary sm:mt-3 sm:text-[17px]">{ui.title}</span>
            <span className="sm:hidden">
              <StageBadge open={status.open} small />
            </span>
            <span className="mt-0.5 hidden text-[13px] leading-snug text-label-secondary sm:block">{ui.note}</span>
            {status.action && <span className="mt-2.5 hidden rounded-full bg-caution-50 px-2.5 py-1 text-[12px] font-medium text-caution-800 ring-1 ring-caution-200 sm:inline-flex">{status.action}</span>}
            {on && <span aria-hidden className="absolute -bottom-[9px] left-1/2 hidden h-4 w-4 -translate-x-1/2 rotate-45 rounded-[3px] bg-evergreen-700 sm:block" />}
          </button>
        );
      })}
    </div>
  );
}

const STATE_WORDS: Record<MapStation["state"], { text: string; tone: string }> = {
  supported: { text: "Covered", tone: "text-botanical-700" },
  partial: { text: "Partly covered", tone: "text-caution-700" },
  open: { text: "Not decided", tone: "text-caution-700" },
  elsewhere: { text: "Handled outside software", tone: "text-label-secondary" },
  "not-needed": { text: "Not needed", tone: "text-label-tertiary" },
  external: { text: "Arranged outside software", tone: "text-label-secondary" },
};

export function FunctionRow({ station, names, onChange }: { station: MapStation; names: Map<string, string>; onChange: () => void }) {
  const state = STATE_WORDS[station.state];
  return (
    <li className="flex items-center gap-4 py-3.5">
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-semibold text-label-primary">{station.name}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px]">
          <span className={state.tone}>{state.text}</span>
          {station.carriers.length > 0 && <span className="text-label-quaternary">·</span>}
          {station.carriers.map((slug) => (
            <span key={slug} className="inline-flex items-center gap-1.5 text-label-secondary">
              <ProductMonogram slug={slug} name={names.get(slug) ?? slug} size={18} />
              {names.get(slug) ?? slug}
            </span>
          ))}
        </span>
        {station.missingParts.length > 0 && station.state === "partial" && <span className="mt-1 block text-[12.5px] text-label-tertiary">No tool here does {station.missingParts.join(", ").toLowerCase()}, by HeyPsych’s records.</span>}
      </span>
      <button type="button" onClick={onChange} className="shrink-0 rounded-full px-3.5 py-2 text-[13.5px] font-medium text-evergreen-800 ring-1 ring-separator hover:bg-ivory">
        {station.state === "open" ? "Choose" : "Change"}
      </button>
    </li>
  );
}

export interface OptionCard {
  id: string;
  label: string;
  note: string;
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  current: boolean;
  /** Whether its consequences are ready to show. */
  ready: boolean;
  meta?: string;
}

export function OptionCards({ title, subtitle, options, selected, onSelect }: { title: string; subtitle?: string; options: OptionCard[]; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <div>
      <h3 data-heading="sans" className="text-[17px] font-semibold text-label-primary">
        {title}
      </h3>
      {subtitle && <p className="mt-0.5 text-[13.5px] text-label-secondary">{subtitle}</p>}
      <div role="radiogroup" aria-label={title} className="mt-4 grid gap-2.5 sm:grid-cols-3">
        {options.map((o) => {
          const on = o.current ? selected === null : selected === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!o.current && !o.ready}
              onClick={() => onSelect(o.current ? "" : o.id)}
              className={`flex h-full flex-col rounded-[18px] p-4 text-left transition-[background-color,box-shadow] duration-200 disabled:cursor-wait disabled:opacity-60 ${
                on ? "bg-evergreen-50 ring-2 ring-evergreen-700" : "bg-white ring-1 ring-separator hover:ring-evergreen-300"
              }`}
            >
              <span className="flex items-center justify-between gap-2">
                {o.icon ? <o.icon aria-hidden className="h-5 w-5 text-evergreen-700" /> : <span />}
                <span className={`flex h-4 w-4 items-center justify-center rounded-full ring-2 ${on ? "bg-evergreen-700 ring-evergreen-700" : "ring-label-quaternary"}`}>{on && <span className="h-1.5 w-1.5 rounded-full bg-white" />}</span>
              </span>
              <span className="mt-2.5 text-[15px] font-semibold leading-tight text-label-primary">{o.label}</span>
              <span className="mt-1 text-[13px] leading-snug text-label-secondary">{o.note}</span>
              {o.current ? <span className="mt-2 text-[12px] font-medium text-evergreen-800">Your plan now</span> : o.meta ? <span className="mt-2 text-[12px] text-label-secondary">{o.meta}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const TOPIC_UI: { id: ChangeTopic; label: string; icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }> }[] = [
  { id: "work", label: "The work", icon: LayoutList },
  { id: "tools", label: "The tools", icon: Laptop },
  { id: "money", label: "The money", icon: Wallet },
  { id: "steps", label: "What it takes", icon: Footprints },
];

export function ConsequenceBar({
  phrase,
  change,
  headline,
  withheld,
  onUse,
  onCompare,
  onClose,
}: {
  phrase: string;
  change: PracticeChange;
  headline: ChangeFragment[];
  withheld: boolean;
  onUse: () => void;
  onCompare: () => void;
  onClose: () => void;
}) {
  // Every topic is shown, so "nothing changes here" is said rather than left to be inferred.
  const SAME: Partial<Record<ChangeTopic, string>> = { work: "The same work", tools: "Keeps the same tools", money: "No change to the money", steps: "No new steps" };
  const cells = TOPIC_UI.map((t) => {
    if (t.id === "money" && withheld) return { ...t, text: "Shown once you set your visits and fees.", same: false };
    if (t.id === "money" && headline.length) return { ...t, text: headline.map((h) => plainFragment(h.text)).join(" · "), same: false };
    const line = change.lines.find((l) => l.topic === t.id && l.text !== "Keeps the same tools.");
    return line ? { ...t, text: line.text, same: false } : { ...t, text: SAME[t.id] ?? "No change", same: true };
  });
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    // The consequences open below the stage; bring them into view without jumping past the choice.
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.current?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [phrase]);
  return (
    <section ref={box} aria-label={`What changes if you ${phrase}`} className="hp-panel-in mt-6 scroll-mb-6 rounded-[26px] bg-sky-50 p-5 ring-1 ring-sky-200 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="hp-heading text-[22px] sm:text-[26px]">What changes if you {phrase}?</h3>
        <button type="button" onClick={onClose} aria-label="Close" className="shrink-0 rounded-full p-1.5 text-label-tertiary hover:bg-white">
          <X aria-hidden className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <dl className="grid flex-1 gap-4 sm:grid-cols-2">
          {cells.map((c) => (
            <div key={c.id}>
              <dt className="flex items-center gap-2.5 text-[13.5px] font-semibold text-label-primary">
                <c.icon aria-hidden className={`h-5 w-5 shrink-0 ${c.same ? "text-label-tertiary" : "text-sky-700"}`} />
                {c.label}
              </dt>
              <dd className={`mt-0.5 pl-[30px] text-[14.5px] leading-snug ${c.same ? "text-label-secondary" : "text-label-primary"}`}>{c.text}</dd>
            </div>
          ))}
        </dl>
        <div className="shrink-0 lg:text-right">
          <div className="flex flex-wrap gap-2.5 lg:justify-end">
            <button type="button" onClick={onUse} className="inline-flex items-center gap-2 rounded-full bg-evergreen-800 px-5 py-2.5 text-[14.5px] font-semibold text-white hover:bg-evergreen-900">
              Make it my plan
            </button>
            <button type="button" onClick={onCompare} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14.5px] font-semibold text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
              Compare side by side
            </button>
          </div>
          <p className="mt-2.5 text-[12.5px] text-label-secondary">Nothing changes until you make it your plan, and you can undo it.</p>
        </div>
      </div>
    </section>
  );
}

/** What the job pays, entered in place; the comparison follows it. */
export function SalaryInline({ initial, onSet }: { initial?: number; onSet: (cents: number | null) => void }) {
  const [value, setValue] = useState(initial ? String(Math.round(initial / 100)) : "");
  const id = useId();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const dollars = Number(value.replace(/[^0-9.]/g, ""));
        onSet(Number.isFinite(dollars) && dollars > 0 ? Math.round(dollars * 100) : null);
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <label htmlFor={id} className="sr-only">
        What does your job pay a year?
      </label>
      <span className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[14px] text-label-tertiary">$</span>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Salary, e.g. 95,000"
          className="w-44 rounded-full border border-separator-opaque bg-white py-2 pl-7 pr-3 text-[14.5px] tabular-nums text-label-primary placeholder:text-label-quaternary focus:border-evergreen-600 focus:outline-none focus:ring-2 focus:ring-evergreen-100"
        />
      </span>
      <button type="submit" className="rounded-full bg-evergreen-800 px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-evergreen-900">
        {initial ? "Update" : "Compare"}
      </button>
    </form>
  );
}
