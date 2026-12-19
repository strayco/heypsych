"use client";

/**
 * The pathways through a treatment, as answers.
 *
 * Each row names a pathway and answers it in a few words from the record
 * ("Side effects: Nausea, diarrhea and insomnia"), so the list reads as the
 * treatment's summary. On a wide screen the rows sit beside one panel, the
 * open pathway in full, the way an object opens its inspector; the first is
 * open from the start. On a phone the rows open in place, one at a time, and
 * none is open until someone chooses it, so the summary fits a screen.
 *
 * Every panel is rendered on the server and stays in the page: without
 * JavaScript, and in print, they are all shown, stacked. Rows are disclosure
 * buttons (aria-expanded) followed by their panel in reading order; arrow
 * keys move between rows. The address follows the open pathway (#risks), a
 * link to one opens it, and older addresses still land (#how-it-works).
 */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  Activity,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  FlaskConical,
  MessageCircleQuestion,
  Mountain,
  Network,
  Pill,
  Scale,
  ShieldAlert,
  Target,
  UserRound,
} from "lucide-react";

export type GuideIcon = "uses" | "expect" | "effects" | "risks" | "taking" | "compare" | "questions" | "sessions" | "asks" | "hard" | "providers" | "evidence" | "related";

const ICONS: Record<GuideIcon, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  uses: Target,
  expect: CalendarClock,
  effects: Activity,
  risks: ShieldAlert,
  taking: Pill,
  compare: Scale,
  questions: MessageCircleQuestion,
  sessions: CalendarDays,
  asks: CalendarCheck,
  hard: Mountain,
  providers: UserRound,
  evidence: FlaskConical,
  related: Network,
};

export interface GuideItem {
  id: string;
  label: string;
  icon: GuideIcon;
  /** The pathway answered in a few words, from the record. */
  answer: string | null;
  /** A row that carries a boxed warning is marked as one. */
  tone?: "caution" | null;
  panel: React.ReactNode;
}

const WIDE = "(min-width: 1024px)";
const HEADER_OFFSET = 84;

export function Guide({ items, label, aliases = {} }: { items: GuideItem[]; label: string; aliases?: Record<string, string> }) {
  const base = useId();
  const first = items[0]?.id ?? null;
  const [open, setOpen] = useState<string | null>(first);
  const [chosen, setChosen] = useState(false);
  const [wide, setWide] = useState<boolean | null>(null);
  const rows = useRef<(HTMLButtonElement | null)[]>([]);
  const panels = useRef<(HTMLElement | null)[]>([]);
  const ids = items.map((i) => i.id).join("|");
  const aliasKey = JSON.stringify(aliases);

  // On a wide screen the first pathway is open until another is chosen; on a phone none is.
  const shown = chosen ? open : wide === false ? null : first;

  const bringIntoView = useCallback((index: number, isWide: boolean) => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
      const el = isWide ? panels.current[index] : rows.current[index];
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      // Only when the row or panel is out of comfortable view; never a jump for a click already in place.
      if (top < HEADER_OFFSET - 8 || top > window.innerHeight * (isWide ? 0.9 : 0.55)) {
        window.scrollTo({ top: window.scrollY + top - HEADER_OFFSET, behavior: reduce ? "auto" : "smooth" });
      }
    });
  }, []);

  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    const known = ids.split("|");
    const map = JSON.parse(aliasKey) as Record<string, string>;
    const fromHash = () => {
      const raw = decodeURIComponent(window.location.hash.slice(1));
      const id = map[raw] ?? raw;
      const index = known.indexOf(id);
      if (index < 0) return;
      setOpen(id);
      setChosen(true);
      bringIntoView(index, mq.matches);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => {
      mq.removeEventListener("change", update);
      window.removeEventListener("hashchange", fromHash);
    };
  }, [ids, aliasKey, bringIntoView]);

  const choose = (id: string, index: number) => {
    const isWide = window.matchMedia(WIDE).matches;
    // On a phone a second tap closes the open row; on a wide screen one pathway is always open.
    const closing = !isWide && shown === id;
    setOpen(closing ? null : id);
    setChosen(true);
    try {
      history.replaceState(null, "", closing ? `${window.location.pathname}${window.location.search}` : `#${id}`);
    } catch {
      // History can be unavailable in embedded contexts.
    }
    if (!closing) bringIntoView(index, isWide);
  };

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = items.length;
    const to = e.key === "ArrowDown" ? (i + 1) % n : e.key === "ArrowUp" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to >= 0) {
      e.preventDefault();
      rows.current[to]?.focus();
    }
  };

  return (
    <div
      role="group"
      aria-label={label}
      data-chosen={chosen ? "true" : "false"}
      className="hp-guide-grid group/guide border-t border-separator lg:grid lg:grid-cols-[minmax(0,20.5rem)_minmax(0,1fr)] lg:items-start lg:gap-x-10 lg:border-t-0 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:gap-x-14"
      style={{ gridTemplateRows: `repeat(${items.length}, auto) 1fr` }}
    >
      <noscript>
        <style>{".hp-guide-grid{display:block!important}.hp-guide-panel{display:block!important}"}</style>
      </noscript>
      {items.map((item, i) => {
        const Icon = ICONS[item.icon];
        const isOpen = shown === item.id;
        const rowId = `${base}-row-${item.id}`;
        return [
          <button
            key={`${item.id}-row`}
            ref={(el) => {
              rows.current[i] = el;
            }}
            id={rowId}
            type="button"
            aria-expanded={isOpen}
            aria-controls={item.id}
            data-open={isOpen ? "true" : "false"}
            onClick={() => choose(item.id, i)}
            onKeyDown={(e) => onKey(e, i)}
            className="group/row relative flex w-full items-start gap-3.5 border-b border-separator py-4 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent motion-reduce:transition-none lg:col-start-1 lg:mb-1 lg:rounded-[18px] lg:border-b-0 lg:px-4 lg:py-3.5 lg:hover:bg-white/70 lg:data-[open=true]:bg-white lg:data-[open=true]:shadow-[0_1px_2px_rgba(74,67,54,0.06),0_6px_18px_rgba(74,67,54,0.07)] lg:data-[open=true]:ring-1 lg:data-[open=true]:ring-separator"
          >
            <span aria-hidden className="absolute inset-y-3 left-0 hidden w-[3px] rounded-full bg-evergreen-700 lg:group-data-[open=true]/row:block" />
            <Icon aria-hidden className={`mt-0.5 h-5 w-5 shrink-0 ${item.tone === "caution" ? "text-caution-700" : "text-evergreen-700"}`} />
            <span className="min-w-0 flex-1">
              <span className="block text-[16.5px] font-semibold leading-snug text-label-primary lg:text-[16px]">{item.label}</span>
              {/* The open row's panel says it in full, so its answer steps aside rather than repeat beside it. */}
              {item.answer && (
                <span
                  className={`mt-1 block text-[15px] leading-snug lg:text-[14.5px] lg:group-data-[open=true]/row:hidden group-data-[chosen=true]/guide:group-data-[open=true]/row:hidden ${item.tone === "caution" ? "font-medium text-caution-800" : "text-label-secondary"}`}
                >
                  {item.answer}
                </span>
              )}
            </span>
            <ChevronDown
              aria-hidden
              className="mt-1 h-5 w-5 shrink-0 text-label-tertiary transition-transform duration-200 motion-reduce:transition-none lg:hidden group-data-[chosen=true]/guide:group-data-[open=true]/row:rotate-180"
            />
          </button>,
          <section
            key={`${item.id}-panel`}
            ref={(el) => {
              panels.current[i] = el;
            }}
            id={item.id}
            role="region"
            aria-labelledby={rowId}
            // A closed panel is hidden by a utility class, not the hidden attribute: Tailwind's base layer
            // hides [hidden] with !important, which neither the no-script style above nor print:!block can undo.
            className={`hp-guide-panel scroll-mt-24 border-b border-separator pb-10 pt-3 focus-visible:outline-none print:!block lg:col-start-2 lg:row-start-1 lg:[grid-row-end:-1] lg:rounded-[26px] lg:border-b-0 lg:bg-white lg:p-9 lg:ring-1 lg:ring-separator lg:shadow-[0_1px_2px_rgba(74,67,54,0.05),0_12px_32px_rgba(74,67,54,0.06)] xl:p-11 ${
              isOpen ? "" : "hidden"
            } ${i === 0 ? "max-lg:group-data-[chosen=false]/guide:hidden" : ""} ${chosen ? "hp-panel-in" : ""}`}
          >
            {item.panel}
          </section>,
        ];
      })}
    </div>
  );
}
