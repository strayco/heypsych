"use client";

/**
 * An index of names, by letter, like the back of a reference book.
 *
 * Every link is in the server HTML. On a wide screen the whole index is
 * shown in columns and the letters jump to their place; on a phone the
 * letters are a grid of large targets and choosing one opens that letter
 * where you are, so nobody scrolls past a hundred names. Very long lists
 * ("single") show one letter at a time everywhere.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { splitName } from "./topics";

export interface IndexItem {
  href: string;
  title: string;
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

function letterOf(title: string): string {
  const c = title.trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
}

export function IndexName({ item }: { item: IndexItem }) {
  const [name, aside] = splitName(item.title);
  return (
    <Link
      href={item.href}
      className="group block rounded-md py-2 text-[15px] leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:py-1.5"
    >
      <span className="text-label-primary decoration-evergreen-300 underline-offset-4 group-hover:text-evergreen-800 group-hover:underline">{name}</span>
      {aside && <span className="text-label-tertiary"> ({aside})</span>}
    </Link>
  );
}

export function AZIndex({
  items,
  mode = "all",
  label = "Index",
  id = "az",
}: {
  items: IndexItem[];
  /** "all": every letter on wide screens. "single": one letter at a time. */
  mode?: "all" | "single";
  label?: string;
  id?: string;
}) {
  const groups = useMemo(() => {
    const map = new Map<string, IndexItem[]>();
    for (const item of [...items].sort((a, b) => a.title.localeCompare(b.title))) {
      const l = letterOf(item.title);
      map.set(l, [...(map.get(l) ?? []), item]);
    }
    return map;
  }, [items]);
  const present = useMemo(() => [...(groups.has("#") ? ["#"] : []), ...LETTERS.filter((l) => groups.has(l))], [groups]);
  const letters = groups.has("#") ? ["#", ...LETTERS] : LETTERS;

  // One letter at a time opens on A (numbers, if any, are one tap away).
  const firstLetter = present.find((l) => l !== "#") ?? present[0] ?? null;
  const [active, setActive] = useState<string | null>(mode === "single" ? firstLetter : null);
  const [showAll, setShowAll] = useState(false);
  // Until the page is interactive, phones see the whole index (no JavaScript
  // still reads every name); after that, one letter at a time.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const groupRefs = useRef(new Map<string, HTMLElement>());

  const choose = (l: string) => {
    setActive(l);
    setShowAll(false);
    if (mode === "all" && window.matchMedia("(min-width: 640px)").matches) {
      requestAnimationFrame(() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        groupRefs.current.get(l)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      });
    }
  };

  const visibility = (l: string) => {
    if (mode === "single") return l === active ? "" : "hidden";
    if (!ready || showAll) return "";
    return l === active ? "" : "max-sm:hidden";
  };

  return (
    <div>
      <nav aria-label={`${label}: letters`}>
        <ul className="grid grid-cols-7 gap-1.5 sm:flex sm:flex-wrap sm:gap-1">
          {letters.map((l) => {
            const has = groups.has(l);
            const on = active === l && (mode === "single" || ready);
            return (
              <li key={l}>
                {has ? (
                  <a
                    href={`#${id}-${l === "#" ? "num" : l}`}
                    onClick={(e) => {
                      e.preventDefault();
                      choose(l);
                    }}
                    aria-current={on ? "true" : undefined}
                    className={`flex h-11 items-center justify-center rounded-xl text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:h-9 sm:w-9 sm:rounded-lg sm:text-[14px] ${
                      on
                        ? "bg-evergreen-800 text-white"
                        : `bg-surface text-label-primary ring-1 ring-separator hover:bg-evergreen-50 hover:text-evergreen-800 ${mode === "all" ? "sm:bg-transparent sm:ring-0" : ""}`
                    }`}
                  >
                    {l}
                  </a>
                ) : (
                  <span aria-hidden className="flex h-11 items-center justify-center text-[15px] text-label-quaternary sm:h-9 sm:w-9 sm:text-[14px]">
                    {l}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {mode === "all" && ready && !showAll && !active && (
        <p className="mt-4 text-[14px] text-label-tertiary sm:hidden">
          Choose a letter, or{" "}
          <button type="button" onClick={() => setShowAll(true)} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
            show all {items.length}
          </button>
          .
        </p>
      )}

      <div className={mode === "all" ? "mt-6 sm:mt-8 sm:columns-2 sm:gap-x-10 lg:columns-4" : "mt-6"}>
        {present.map((l) => {
          const list = groups.get(l) ?? [];
          return (
            <section
              key={l}
              id={`${id}-${l === "#" ? "num" : l}`}
              ref={(el) => {
                if (el) groupRefs.current.set(l, el);
              }}
              aria-label={l === "#" ? "Numbers" : `Letter ${l}`}
              className={`scroll-mt-28 pb-5 ${visibility(l)}`}
            >
              <h3 className="hp-heading break-after-avoid border-b border-separator pb-1.5 text-[26px] text-evergreen-800">{l}</h3>
              <ul className={`mt-1.5 ${mode === "single" ? "sm:columns-2 sm:gap-x-10 lg:columns-4" : ""}`}>
                {list.map((item) => (
                  <li key={item.href} className="break-inside-avoid">
                    <IndexName item={item} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
