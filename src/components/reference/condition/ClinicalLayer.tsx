"use client";

/**
 * The clinical detail as an intentional step: one labelled entry with what
 * is inside it, then the whole professional layer when someone asks for it.
 *
 * Everything is rendered on the server and stays in the page (people
 * without JavaScript, printers, find-in-page and search engines read it all).
 * A link to anything inside (#cd-criteria from "Diagnostic criteria", the
 * "3 sources" link to #cd-references) opens the layer and lands on that
 * section, opening it if it starts closed; so does arriving at such an
 * address.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

export interface LayerSection {
  id: string;
  title: string;
}

export function ClinicalLayer({ id, title, summary, sections, children }: { id: string; title: string; summary: string; sections: LayerSection[]; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [enhanced, setEnhanced] = useState(false);
  const layerRef = useRef<HTMLElement>(null);

  /** Open the layer, then the named section (and its <details>), then go to it. */
  const reach = useCallback(
    (hash: string, smooth: boolean) => {
      setOpen(true);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const target = document.getElementById(hash);
          if (!target) return;
          const details = target instanceof HTMLDetailsElement ? target : target.closest("details");
          if (details && !details.open) details.open = true;
          const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          target.scrollIntoView({ block: "start", behavior: smooth && !reduce ? "smooth" : "auto" });
        }),
      );
    },
    [],
  );

  const inside = useCallback(
    (hash: string) => {
      if (!hash) return false;
      if (hash === id) return true;
      const target = document.getElementById(hash);
      return !!target && !!layerRef.current?.contains(target);
    },
    [id],
  );

  useEffect(() => {
    setEnhanced(true);
    const fromHash = (arriving: boolean) => {
      const hash = decodeURIComponent(window.location.hash.slice(1));
      if (inside(hash)) reach(hash, !arriving);
    };
    fromHash(true);
    const onHash = () => fromHash(false);
    // In-page links to a section inside: open first, so the browser has somewhere to scroll to.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href^='#']");
      const hash = a ? decodeURIComponent((a.getAttribute("href") ?? "").slice(1)) : "";
      if (!inside(hash)) return;
      e.preventDefault();
      try {
        history.pushState(null, "", `#${hash}`);
      } catch {
        // History can be unavailable in embedded views.
      }
      reach(hash, true);
    };
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick);
    };
  }, [inside, reach]);

  const shut = enhanced && !open;

  return (
    <section ref={layerRef} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
      <div className="rounded-[28px] bg-surface px-6 py-7 ring-1 ring-separator sm:px-9 sm:py-9">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="hp-title">
              {title}
            </h2>
            <p className="mt-3 max-w-[46rem] text-[16.5px] leading-relaxed text-label-secondary">{summary}</p>
          </div>
          {enhanced && (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`${id}-body`}
              onClick={() => setOpen((v) => !v)}
              className="inline-flex min-h-12 shrink-0 items-center gap-2 self-start rounded-full bg-canvas px-6 text-[15.5px] font-semibold text-evergreen-800 ring-1 ring-evergreen-200 transition-colors hover:bg-evergreen-50 hover:ring-evergreen-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:self-auto"
            >
              {open ? "Hide the clinical detail" : "Show the clinical detail"}
              <ChevronDown aria-hidden className={`h-4 w-4 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>
        {shut && sections.length > 0 && (
          <nav aria-label={`${title}: sections`} className="mt-6 hidden border-t border-separator pt-5 md:block">
            <ul className="flex flex-wrap gap-x-5 gap-y-2.5">
              {sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="inline-flex min-h-8 items-center text-[15px] font-medium text-label-secondary underline decoration-separator-opaque underline-offset-4 hover:text-evergreen-800 hover:decoration-evergreen-600">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
      <div id={`${id}-body`} hidden={shut} className={enhanced && open ? "hp-panel-in mt-10" : "mt-10"}>
        {children}
      </div>
    </section>
  );
}
