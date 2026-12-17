"use client";

/**
 * The hub's list of needs. On a laptop or wider, the list sits beside the
 * selected need, which opens into a few options from each kind of help; on a
 * phone or tablet each need is simply a link to its own page, which shows the
 * same few options first.
 *
 * Progressive enhancement: the list items are links to the need pages, so
 * without JavaScript they navigate. Once the page is interactive (and wide),
 * they become a vertical WAI-ARIA tab list that swaps the panel in place
 * (arrow keys, Home, End). Every panel is server-rendered; those not selected
 * carry `hidden`. A modified click (new tab) still follows the link.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export interface NeedEntry {
  id: string;
  label: string;
  line: string;
  href: string;
  panel: React.ReactNode;
}

export function NeedExplorer({ entries, label }: { entries: NeedEntry[]; label: string }) {
  const [active, setActive] = useState(entries[0]?.id);
  const [enhanced, setEnhanced] = useState(false);
  // Animate only a change the visitor made, never the first paint.
  const [changed, setChanged] = useState(false);
  const refs = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const update = () => setEnhanced(wide.matches);
    update();
    wide.addEventListener("change", update);
    return () => wide.removeEventListener("change", update);
  }, []);

  const select = (i: number, focus = false) => {
    setActive(entries[i].id);
    setChanged(true);
    if (focus) refs.current[i]?.focus();
  };

  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (!enhanced) return;
    const n = entries.length;
    const to = e.key === "ArrowDown" ? (i + 1) % n : e.key === "ArrowUp" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to >= 0) {
      e.preventDefault();
      select(to, true);
    }
  };

  return (
    <div>
      {/* Phone and tablet: each need is a link to its page. */}
      <ul role="list" className="border-t border-separator lg:hidden">
        {entries.map((n) => (
          <li key={n.id} className="border-b border-separator">
            <Link href={n.href} className="group flex min-h-[72px] items-center justify-between gap-4 py-4 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              <span className="min-w-0">
                <span className="hp-subheading block group-hover:text-evergreen-800">{n.label}</span>
                <span className="mt-0.5 block text-[15px] leading-snug text-label-secondary">{n.line}</span>
              </span>
              <ArrowRight aria-hidden className="h-5 w-5 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700 motion-reduce:transition-none" />
            </Link>
          </li>
        ))}
      </ul>

      {/* Laptop and up: the list beside the selected need. */}
      <div className="hidden gap-12 lg:grid lg:grid-cols-[minmax(0,0.34fr)_minmax(0,1fr)]">
        <div role={enhanced ? "tablist" : undefined} aria-label={enhanced ? label : undefined} aria-orientation={enhanced ? "vertical" : undefined} className="flex flex-col border-t border-separator">
          {entries.map((n, i) => {
            const on = active === n.id;
            return (
              <a
                key={n.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                href={n.href}
                id={`need-tab-${n.id}`}
                role={enhanced ? "tab" : undefined}
                aria-selected={enhanced ? on : undefined}
                aria-controls={enhanced ? `need-panel-${n.id}` : undefined}
                tabIndex={enhanced ? (on ? 0 : -1) : undefined}
                onClick={(e) => {
                  if (!enhanced || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  select(i);
                }}
                onKeyDown={(e) => onKey(e, i)}
                className={`group relative flex min-h-[52px] items-center justify-between gap-3 border-b border-separator py-3 pl-4 pr-3 text-[16.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent motion-reduce:transition-none ${
                  on ? "bg-white text-evergreen-900" : "text-label-primary hover:bg-white/60"
                }`}
              >
                {on && <span aria-hidden className="absolute inset-y-2 left-0 w-1 rounded-full bg-evergreen-700" />}
                {n.label}
                <ArrowRight aria-hidden className={`h-4 w-4 shrink-0 transition-opacity ${on ? "text-evergreen-700 opacity-100" : "text-label-tertiary opacity-0 group-hover:opacity-100"}`} />
              </a>
            );
          })}
        </div>
        <div className="min-w-0">
          {entries.map((n) => (
            <section
              key={n.id}
              id={`need-panel-${n.id}`}
              role={enhanced ? "tabpanel" : undefined}
              aria-labelledby={enhanced ? `need-tab-${n.id}` : undefined}
              hidden={active !== n.id}
              className={changed ? "hp-panel-in" : undefined}
            >
              {n.panel}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
