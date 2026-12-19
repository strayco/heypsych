"use client";

/**
 * The second layer: the full model, every setup, the coverage detail, the
 * setup plan and the practice's details open over the plan rather than
 * replacing it, so closing returns to exactly where the clinician was.
 */

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Focus stays inside an open dialog: Tab from the last control returns to the first. */
export function trapFocus(e: KeyboardEvent, root: HTMLElement | null) {
  if (e.key !== "Tab" || !root) return;
  const items = [...root.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && (document.activeElement === first || document.activeElement === root)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

export function DepthSheet({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  // Once per opening: typing inside the sheet must never move focus.
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      else trapFocus(e, panel.current);
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      back?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[70] flex" role="presentation">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 cursor-default bg-label-primary/25" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="depth-sheet-title"
        tabIndex={-1}
        className={`relative ml-auto flex h-full w-full flex-col bg-canvas shadow-floating focus:outline-none motion-safe:animate-[planSheetIn_220ms_ease-out] ${wide ? "max-w-[1180px]" : "max-w-[860px]"}`}
      >
        <header className="flex items-center justify-between gap-4 border-b border-separator px-5 py-4 sm:px-7">
          <h2 id="depth-sheet-title" className="font-display text-[22px] leading-tight text-label-primary">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-my-2 -mr-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-label-secondary hover:bg-fill-quaternary hover:text-label-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
            <X className="h-4.5 w-4.5" />
          </button>
        </header>
        {/* Scroll padding keeps a focused field clear of a sheet's own sticky footer (the numbers' result bar). */}
        <div className="flex-1 scroll-pb-28 overflow-y-auto px-5 py-6 sm:px-7">{children}</div>
      </div>
    </div>
  );
}
