"use client";

/**
 * The pathways through a treatment (what it's for, how it works, what to
 * expect…), one open at a time.
 *
 * Every panel is rendered on the server and stays in the page, so readers
 * without JavaScript, printers and search engines get all of it, stacked;
 * with JavaScript the tabs show one panel at a time. The address follows the
 * open panel (#risks), a link to a panel's address opens it and brings the
 * tabs into view, and the tab list is a WAI-ARIA tab list (arrows, Home,
 * End). On phones the tabs sit in a grid, so none is hidden off-screen.
 */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  CalendarCheck,
  CalendarClock,
  Cog,
  FlaskConical,
  MessageCircleQuestion,
  MessagesSquare,
  Mountain,
  Network,
  Scale,
  ShieldAlert,
  Target,
  UserRound,
} from "lucide-react";

export type PathwayIcon = "uses" | "how" | "expect" | "risks" | "compare" | "questions" | "sessions" | "asks" | "hard" | "providers" | "evidence" | "related";

const ICONS: Record<PathwayIcon, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  uses: Target,
  how: Cog,
  expect: CalendarClock,
  risks: ShieldAlert,
  compare: Scale,
  questions: MessageCircleQuestion,
  sessions: MessagesSquare,
  asks: CalendarCheck,
  hard: Mountain,
  providers: UserRound,
  evidence: FlaskConical,
  related: Network,
};

export interface PathwayTab {
  id: string;
  label: string;
  icon: PathwayIcon;
  panel: React.ReactNode;
}

export function Pathways({ tabs, label }: { tabs: PathwayTab[]; label: string }) {
  const base = useId();
  const [active, setActive] = useState(tabs[0]?.id);
  const [enhanced, setEnhanced] = useState(false);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const ids = tabs.map((t) => t.id).join("|");

  useEffect(() => {
    setEnhanced(true);
    const known = new Set(ids.split("|"));
    const fromHash = (scroll: boolean) => {
      const h = window.location.hash.slice(1);
      if (!known.has(h)) return;
      setActive(h);
      if (scroll) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }));
      }
    };
    fromHash(true);
    const onHash = () => fromHash(true);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [ids]);

  const select = useCallback(
    (id: string, focus = false) => {
      setActive(id);
      try {
        history.replaceState(null, "", `#${id}`);
      } catch {
        // History can be unavailable in embedded contexts.
      }
      if (focus) refs.current[tabs.findIndex((t) => t.id === id)]?.focus();
    },
    [tabs]
  );

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = tabs.length;
    const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % n : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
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
        className="grid scroll-mt-24 grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 lg:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]"
        style={{ ["--n" as string]: String(tabs.length) }}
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
              className={`relative flex min-h-[52px] items-center gap-2.5 rounded-[18px] px-3.5 py-3 text-left lg:gap-2 lg:px-3 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none sm:px-4 ${
                on ? "bg-evergreen-800 text-white shadow-elevated" : "bg-white/85 text-label-primary ring-1 ring-separator hover:bg-white hover:ring-evergreen-200"
              }`}
            >
              <Icon aria-hidden className={`h-5 w-5 shrink-0 ${on ? "text-botanical-200" : "text-evergreen-700"}`} />
              <span className="text-[14.5px] font-semibold leading-tight sm:text-[15px]">{t.label}</span>
              {on && <span aria-hidden className="absolute -bottom-[6px] left-7 hidden h-3 w-3 rotate-45 rounded-[2px] bg-evergreen-800 lg:block" />}
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <section
          key={t.id}
          id={enhanced ? `${base}-panel-${t.id}` : t.id}
          role="tabpanel"
          aria-labelledby={`${base}-tab-${t.id}`}
          tabIndex={0}
          hidden={enhanced && active !== t.id}
          className={`scroll-mt-24 focus-visible:outline-none ${enhanced ? "hp-panel-in mt-10 sm:mt-12" : "mt-12 border-t border-separator pt-10 first-of-type:border-0"}`}
        >
          {t.panel}
        </section>
      ))}
    </div>
  );
}
