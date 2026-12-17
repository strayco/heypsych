"use client";

/**
 * Visual navigation through the dimensions of a topic.
 *
 * Every panel is rendered on the server and stays in the page, so people
 * without JavaScript, printers and search engines read all of it; the tabs
 * show one at a time, follow the address (#assessment), and support arrow
 * keys as a WAI-ARIA tab list. Which dimensions exist depends on what the
 * record actually holds.
 *
 * Links work across panels: an address naming a tab opens it and brings the
 * tabs into view; one naming something inside a hidden panel (#across-ages)
 * opens that panel and scrolls to it. On a phone the tabs are one row that
 * scrolls sideways, and the chosen tab is kept in view.
 */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Activity, ClipboardCheck, HeartHandshake, MapPin, Network, Pill, Sprout, Sun } from "lucide-react";

export type DimensionIcon = "look" | "assessment" | "treatment" | "support" | "related" | "activity" | "living" | "care";

const ICONS: Record<DimensionIcon, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  look: Sun,
  assessment: ClipboardCheck,
  treatment: Pill,
  support: HeartHandshake,
  related: Network,
  activity: Activity,
  living: Sprout,
  care: MapPin,
};

export interface ReferenceTab {
  id: string;
  label: string;
  icon: DimensionIcon;
  panel: React.ReactNode;
}

export function ReferenceTabs({ tabs, label }: { tabs: ReferenceTab[]; label: string }) {
  const base = useId();
  const [active, setActive] = useState(tabs[0]?.id);
  const [enhanced, setEnhanced] = useState(false);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  // Arriving at, or following a link to, #<tab> or #<something inside a panel>.
  useEffect(() => {
    setEnhanced(true);
    const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fromHash = (arriving: boolean) => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      if (!h) return;
      if (tabs.some((t) => t.id === h)) {
        setActive(h);
        // Bring the tabs (and the panel under them) into view when they are not.
        requestAnimationFrame(() => {
          const top = listRef.current?.getBoundingClientRect().top ?? 0;
          if (arriving || top < 0 || top > window.innerHeight * 0.6) listRef.current?.scrollIntoView({ block: "start", behavior: arriving || reduce() ? "auto" : "smooth" });
        });
        return;
      }
      const target = document.getElementById(h);
      const owner = target?.closest<HTMLElement>("[data-tab-panel]")?.dataset.tabPanel;
      if (target && owner && tabs.some((t) => t.id === owner)) {
        setActive(owner);
        requestAnimationFrame(() => requestAnimationFrame(() => target.scrollIntoView({ block: "start", behavior: arriving || reduce() ? "auto" : "smooth" })));
      }
    };
    fromHash(true);
    const onHash = () => fromHash(false);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [tabs]);

  // Keep the chosen tab in view in the phone's sideways row.
  useEffect(() => {
    if (!enhanced) return;
    const i = tabs.findIndex((t) => t.id === active);
    const el = refs.current[i];
    const list = listRef.current;
    if (!el || !list || list.scrollWidth <= list.clientWidth) return;
    // The row is positioned, so offsetLeft is measured from its start.
    const left = el.offsetLeft;
    if (left < list.scrollLeft || left + el.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollTo({ left: Math.max(0, left - 20), behavior: "smooth" });
  }, [active, enhanced, tabs]);

  // Up to four tabs sit in one row from a tablet up; five or more need a laptop's width.
  const wide = tabs.length > 4;

  const select = useCallback(
    (id: string, focus = false) => {
      setActive(id);
      history.replaceState(null, "", `#${id}`);
      if (focus) refs.current[tabs.findIndex((t) => t.id === id)]?.focus();
    },
    [tabs],
  );

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = tabs.length;
    const to = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to >= 0) {
      e.preventDefault();
      select(tabs[to].id, true);
    }
  };

  return (
    <div>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        className={`relative -mx-5 flex scroll-mt-24 gap-2 overflow-x-auto px-5 pb-3 [scrollbar-width:none] sm:-mx-8 sm:px-8 [&::-webkit-scrollbar]:hidden ${
          wide ? "lg:mx-0 lg:grid lg:gap-2.5 lg:overflow-visible lg:px-0" : "md:mx-0 md:grid md:gap-2.5 md:overflow-visible md:px-0"
        }`}
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
      >
        {tabs.map((t, i) => {
          const Icon = ICONS[t.icon];
          const on = active === t.id;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              id={`${base}-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={`${base}-panel-${t.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => select(t.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={`relative flex min-h-12 shrink-0 items-center gap-2.5 rounded-[18px] px-4 py-2.5 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 sm:gap-3 sm:rounded-[20px] sm:px-5 sm:py-4 ${
                on ? "bg-evergreen-800 text-white shadow-elevated" : "bg-white/80 text-label-primary ring-1 ring-separator hover:bg-white"
              }`}
            >
              <Icon aria-hidden className={`h-[18px] w-[18px] shrink-0 sm:h-6 sm:w-6 ${on ? "text-botanical-200" : "text-evergreen-700"}`} />
              <span className="whitespace-nowrap text-[15px] font-semibold leading-tight sm:whitespace-normal sm:text-[16.5px]">{t.label}</span>
              {on && <span aria-hidden className="absolute -bottom-[7px] left-8 hidden h-3.5 w-3.5 rotate-45 rounded-[2px] bg-evergreen-800 sm:block" />}
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <section
          key={t.id}
          id={`${base}-panel-${t.id}`}
          data-tab-panel={t.id}
          role="tabpanel"
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={enhanced && active !== t.id}
          className={`mt-8 sm:mt-10 ${enhanced ? "hp-panel-in" : "border-t border-separator pt-8 first-of-type:border-0"}`}
        >
          {t.panel}
        </section>
      ))}
    </div>
  );
}
