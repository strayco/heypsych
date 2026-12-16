"use client";

/**
 * Visual navigation through the dimensions of a topic.
 *
 * Every panel is rendered on the server and stays in the page, so people
 * without JavaScript, printers and search engines read all of it; the tabs
 * show one at a time, follow the address (#assessment), and support arrow
 * keys as a WAI-ARIA tab list. Which dimensions exist depends on what the
 * record actually holds.
 */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Activity, ClipboardCheck, HeartHandshake, Network, Pill, Sun } from "lucide-react";

export type DimensionIcon = "look" | "assessment" | "treatment" | "support" | "related" | "activity";

const ICONS: Record<DimensionIcon, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  look: Sun,
  assessment: ClipboardCheck,
  treatment: Pill,
  support: HeartHandshake,
  related: Network,
  activity: Activity,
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

  useEffect(() => {
    setEnhanced(true);
    const fromHash = () => {
      const h = window.location.hash.slice(1);
      if (tabs.some((t) => t.id === h)) setActive(h);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [tabs]);

  const select = useCallback((id: string, focus = false) => {
    setActive(id);
    history.replaceState(null, "", `#${id}`);
    if (focus) refs.current[tabs.findIndex((t) => t.id === id)]?.focus();
  }, [tabs]);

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
      <div role="tablist" aria-label={label} className="-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-3 [scrollbar-width:none] sm:mx-0 sm:grid sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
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
              className={`relative flex shrink-0 items-center gap-3 rounded-[20px] px-4 py-3.5 text-left transition-colors duration-200 sm:px-5 sm:py-4 ${
                on ? "bg-evergreen-800 text-white shadow-elevated" : "bg-white/80 text-label-primary ring-1 ring-separator hover:bg-white"
              }`}
            >
              <Icon aria-hidden className={`h-5 w-5 shrink-0 sm:h-6 sm:w-6 ${on ? "text-botanical-200" : "text-evergreen-700"}`} />
              <span className="text-[15px] font-semibold leading-tight sm:text-[16.5px]">{t.label}</span>
              {on && <span aria-hidden className="absolute -bottom-[7px] left-8 hidden h-3.5 w-3.5 rotate-45 rounded-[2px] bg-evergreen-800 sm:block" />}
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <section
          key={t.id}
          id={`${base}-panel-${t.id}`}
          role="tabpanel"
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={enhanced && active !== t.id}
          className={`mt-6 ${enhanced ? "hp-panel-in" : "border-t border-separator pt-8 first-of-type:border-0"}`}
        >
          {t.panel}
        </section>
      ))}
    </div>
  );
}
