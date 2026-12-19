"use client";

/**
 * The five parts of a topic as one guided sequence.
 *
 * A path of nodes, one per part, each with its name and a line saying what
 * that part answers, taken from the record. Across the page from a tablet
 * up; down the side on a phone, so every part is in view and none is cut off
 * at the screen's edge. Choosing a part shows it below; each part ends with
 * the next one, so the page reads as a guide rather than one long scroll.
 *
 * Every panel is rendered on the server and stays in the page, so people
 * without JavaScript, printers and search engines read all of it. Each panel
 * carries its part's id (#assessment, #treatment), so links from other pages
 * land on that part; an address naming something inside a panel
 * (#across-ages) opens the panel and scrolls to it. The parts are a WAI-ARIA
 * tab list: arrow keys, Home and End move between them.
 */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Activity, ClipboardCheck, HeartHandshake, MapPin, Network, Pill, Sprout, Sun } from "lucide-react";

export type DimensionIcon = "look" | "assessment" | "treatment" | "support" | "related" | "activity" | "living" | "care";

const ICONS: Record<DimensionIcon, React.ComponentType<{ className?: string; "aria-hidden"?: boolean; strokeWidth?: number }>> = {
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
  /** What this part answers, in a line from the record ("Two groups of signs, and how they change with age"). */
  teaser?: string | null;
  icon: DimensionIcon;
  panel: React.ReactNode;
}

const PHONE = "(max-width: 767px)";

export function ReferenceTabs({ tabs, label }: { tabs: ReferenceTab[]; label: string }) {
  const base = useId();
  const [active, setActive] = useState(tabs[0]?.id);
  const [enhanced, setEnhanced] = useState(false);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const panelRefs = useRef<Record<string, HTMLElement | null>>({});

  /**
   * Bring a chosen part into view. On a phone the parts list is tall, so the
   * panel itself comes up; from a tablet up the path and the top of the panel
   * come into view together. Nothing moves when the part is already in view.
   */
  const reveal = useCallback((id: string, smooth: boolean) => {
    const check = () => {
      const phone = window.matchMedia(PHONE).matches;
      const target = phone ? panelRefs.current[id] : listRef.current;
      if (!target) return;
      const top = target.getBoundingClientRect().top;
      if (top >= 56 && top < window.innerHeight * (phone ? 0.4 : 0.55)) return;
      const behavior = smooth && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto";
      target.scrollIntoView({ block: "start", behavior });
    };
    // Two frames: the panel is shown first, then measured.
    requestAnimationFrame(() => requestAnimationFrame(check));
    return check;
  }, []);

  // Arriving at, or following a link to, #<part> or #<something inside a part>.
  useEffect(() => {
    setEnhanced(true);
    // Arriving from another page, the router scrolls to the address on its own, sometimes after
    // the other parts have folded away under it; look again once it has, unless the visitor has
    // already started reading (scrolled, touched or used a key).
    let interacted = false;
    const stop = () => {
      interacted = true;
    };
    const settle = (check: () => void) => {
      for (const ms of [350, 900]) setTimeout(() => !interacted && check(), ms);
    };
    const fromHash = (arriving: boolean) => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      if (!h) return;
      if (tabs.some((t) => t.id === h)) {
        setActive(h);
        const check = reveal(h, !arriving);
        if (arriving) settle(check);
        return;
      }
      const target = document.getElementById(h);
      const owner = target?.closest<HTMLElement>("[data-tab-panel]")?.dataset.tabPanel;
      if (target && owner && tabs.some((t) => t.id === owner)) {
        setActive(owner);
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const go = () => {
          const top = target.getBoundingClientRect().top;
          if (top < 56 || top > window.innerHeight * 0.5) target.scrollIntoView({ block: "start", behavior: arriving || reduce ? "auto" : "smooth" });
        };
        requestAnimationFrame(() => requestAnimationFrame(go));
        if (arriving) settle(go);
      }
    };
    window.addEventListener("wheel", stop, { passive: true, once: true });
    window.addEventListener("touchstart", stop, { passive: true, once: true });
    window.addEventListener("keydown", stop, { once: true });
    fromHash(true);
    const onHash = () => fromHash(false);
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [tabs, reveal]);

  const select = useCallback(
    (id: string, how: "pointer" | "keyboard") => {
      setActive(id);
      try {
        history.replaceState(null, "", `#${id}`);
      } catch {
        // History can be unavailable in embedded views; the part still opens.
      }
      if (how === "keyboard") refs.current[tabs.findIndex((t) => t.id === id)]?.focus();
      // A tap on the phone's list opens a panel below it: bring that panel up.
      else if (window.matchMedia(PHONE).matches) reveal(id, true);
    },
    [tabs, reveal],
  );

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = tabs.length;
    const forward = e.key === "ArrowRight" || e.key === "ArrowDown";
    const back = e.key === "ArrowLeft" || e.key === "ArrowUp";
    const to = forward ? (i + 1) % n : back ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to >= 0) {
      e.preventDefault();
      select(tabs[to].id, "keyboard");
    }
  };

  const n = tabs.length;
  const inset = `calc(100% / ${2 * n})`;

  return (
    <div>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        className="relative grid scroll-mt-24 gap-1 md:gap-0 md:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]"
        style={{ ["--n" as string]: String(n) }}
      >
        {/* The path between the parts: drawn, not read; the tab names carry the meaning. */}
        <span aria-hidden className="absolute bottom-8 left-[33px] top-8 w-px bg-separator-opaque md:hidden" />
        <span aria-hidden className="absolute top-[37px] hidden h-px bg-separator-opaque md:block" style={{ left: inset, right: inset }} />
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
              aria-controls={t.id}
              aria-labelledby={`${base}-name-${t.id}`}
              aria-describedby={t.teaser ? `${base}-teaser-${t.id}` : undefined}
              tabIndex={on ? 0 : -1}
              onClick={() => select(t.id, "pointer")}
              onKeyDown={(e) => onKey(e, i)}
              className={`group relative flex min-h-[3.75rem] items-center gap-4 rounded-[20px] px-3 py-2.5 text-left transition-[background-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none md:min-h-0 md:flex-col md:items-center md:gap-3 md:rounded-[18px] md:px-2 md:py-2 md:text-center ${
                on ? "bg-surface shadow-soft ring-1 ring-separator md:bg-transparent md:shadow-none md:ring-0" : "hover:bg-surface/70 md:hover:bg-transparent"
              }`}
            >
              <span
                aria-hidden
                className={`relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-[background-color,color,box-shadow] duration-200 motion-reduce:transition-none md:h-[58px] md:w-[58px] ${
                  on ? "bg-evergreen-800 text-white shadow-elevated" : "bg-surface text-evergreen-700 shadow-soft ring-1 ring-separator-opaque group-hover:ring-evergreen-300"
                }`}
              >
                <Icon aria-hidden strokeWidth={1.6} className="h-[19px] w-[19px] md:h-6 md:w-6" />
              </span>
              <span className="min-w-0">
                <span id={`${base}-name-${t.id}`} className={`block text-[16px] font-semibold leading-snug md:text-[16.5px] ${on ? "text-evergreen-900" : "text-label-primary"}`}>
                  {t.label}
                </span>
                {t.teaser && (
                  <span id={`${base}-teaser-${t.id}`} className="mt-0.5 block text-[14px] leading-snug text-label-secondary md:hidden lg:mt-1 lg:block lg:text-label-tertiary">
                    {t.teaser}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {tabs.map((t) => (
        <section
          key={t.id}
          ref={(el) => {
            panelRefs.current[t.id] = el;
          }}
          id={t.id}
          data-tab-panel={t.id}
          role="tabpanel"
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={enhanced && active !== t.id}
          className={`mt-10 scroll-mt-24 sm:mt-14 ${enhanced ? "hp-panel-in" : "border-t border-separator pt-10 first-of-type:border-0"}`}
        >
          {t.panel}
        </section>
      ))}
    </div>
  );
}
