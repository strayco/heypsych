"use client";

/**
 * The hub's list of needs: choose one and its options open straight away,
 * a few from each kind of help, with every option one link further.
 *
 * One structure for every width: each need is a row followed by its panel.
 * On a phone the panel opens right under the row you chose (nothing is open
 * at first, so every need is in view); from a laptop up the same panel sits
 * beside the list (CSS grid placement) and the first need starts open.
 *
 * Progressive enhancement: each row is a link to the need's own page, so
 * without JavaScript it navigates. Once the page is interactive the rows
 * toggle their panels instead (a modified click, for a new tab, still
 * follows the link); arrow keys, Home and End move between rows. Every panel
 * is server-rendered.
 */

import { Fragment, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";

export interface NeedEntry {
  id: string;
  label: string;
  line: string;
  href: string;
  panel: React.ReactNode;
}

export function NeedExplorer({ entries, label }: { entries: NeedEntry[]; label: string }) {
  // null: nothing chosen yet (a phone shows only the list; a laptop shows the first need).
  const [active, setActive] = useState<string | null>(null);
  const [enhanced, setEnhanced] = useState(false);
  const [wide, setWide] = useState(false);
  // Animate only a change the visitor made, never the first paint.
  const [changed, setChanged] = useState(false);
  const refs = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    setEnhanced(true);
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // What is shown: the chosen need, or on a laptop the first one when none is chosen.
  const shown = active ?? (wide ? entries[0]?.id ?? null : null);

  const toggle = (i: number) => {
    const id = entries[i].id;
    // On a laptop a need always stays open (the panel is beside the list); on a phone a second tap closes it.
    setActive(wide ? id : shown === id ? "" : id);
    setChanged(true);
  };

  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (!enhanced) return;
    if (e.key === " ") {
      e.preventDefault();
      toggle(i);
      return;
    }
    const n = entries.length;
    const to = e.key === "ArrowDown" ? (i + 1) % n : e.key === "ArrowUp" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to >= 0) {
      e.preventDefault();
      refs.current[to]?.focus();
    }
  };

  return (
    <div
      role={enhanced ? "group" : undefined}
      aria-label={enhanced ? label : undefined}
      className="grid lg:grid-cols-[minmax(0,0.34fr)_minmax(0,1fr)] lg:gap-x-12 lg:[grid-template-rows:repeat(var(--rows),auto)_1fr]"
      style={{ ["--rows" as string]: String(entries.length), ["--span" as string]: String(entries.length + 1) }}
    >
      {entries.map((n, i) => {
        const open = shown === n.id;
        // Before the page knows its width, the first panel shows from a laptop up only (CSS), so nothing jumps.
        const visibility = open ? "block" : active === null && !wide && i === 0 ? "hidden lg:block" : "hidden";
        return (
          <Fragment key={n.id}>
            <a
              ref={(el) => {
                refs.current[i] = el;
              }}
              href={n.href}
              id={`need-row-${n.id}`}
              role={enhanced ? "button" : undefined}
              aria-expanded={enhanced ? open : undefined}
              aria-controls={enhanced ? `need-panel-${n.id}` : undefined}
              onClick={(e) => {
                if (!enhanced || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                toggle(i);
              }}
              onKeyDown={(e) => onKey(e, i)}
              className={`group relative flex min-h-[64px] items-center justify-between gap-4 border-b border-separator py-3.5 pl-4 pr-3 first-of-type:border-t transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent motion-reduce:transition-none lg:col-start-1 lg:min-h-[52px] lg:py-3 ${
                open ? "bg-white" : "hover:bg-white/60"
              }`}
            >
              {open && <span aria-hidden className="absolute inset-y-2 left-0 w-1 rounded-full bg-evergreen-700" />}
              <span className="min-w-0">
                <span className={`block text-[17px] font-semibold leading-snug lg:text-[16.5px] lg:font-medium ${open ? "text-evergreen-900" : "text-label-primary"}`}>{n.label}</span>
                {/* The one-line description helps choosing on a phone; on a laptop the open panel says it. */}
                <span className="mt-0.5 block text-[14.5px] leading-snug text-label-secondary lg:hidden">{n.line}</span>
              </span>
              <ChevronDown aria-hidden className={`h-5 w-5 shrink-0 text-label-tertiary transition-transform motion-reduce:transition-none lg:hidden ${open ? "rotate-180 text-evergreen-700" : ""}`} />
              <ArrowRight aria-hidden className={`hidden h-4 w-4 shrink-0 transition-opacity lg:block ${open ? "text-evergreen-700 opacity-100" : "text-label-tertiary opacity-0 group-hover:opacity-100"}`} />
            </a>
            <section
              id={`need-panel-${n.id}`}
              aria-labelledby={`need-row-${n.id}`}
              className={`${visibility} min-w-0 border-b border-separator pb-6 pt-2 lg:col-start-2 lg:row-start-1 lg:border-0 lg:p-0 lg:[grid-row-end:span_var(--span)] ${changed && open ? "hp-panel-in" : ""}`}
            >
              {n.panel}
            </section>
          </Fragment>
        );
      })}
    </div>
  );
}
