"use client";

/**
 * The panel on phones and tablets: a sheet at the bottom of the practice.
 *
 * It sits in the page, at the end of the workspace, and sticks to the
 * bottom of the screen while the practice above it scrolls, so it never
 * covers anything for good: scrolled to the end, the whole practice is
 * above it. At rest it shows the overview's first lines; the handle (a
 * button, or a swipe) opens it, and choosing a domain or previewing a
 * change opens it on its own. Escape or the browser's Back closes what is
 * open; a field inside it stays above the on-screen keyboard; it clears
 * the home indicator.
 */

import { useEffect, useRef, useState } from "react";

export function BottomSheet({
  children,
  resting,
  expanded,
  onExpandedChange,
  onClose,
  label,
  maxOpen = "min(76dvh,760px)",
  restHeight = "268px",
}: {
  children: React.ReactNode;
  /** The overview, with nothing selected or previewed: the sheet rests unless opened. */
  resting: boolean;
  expanded: boolean;
  onExpandedChange: (open: boolean) => void;
  /** Close what is open: a preview, a domain, or the opened overview. */
  onClose: () => void;
  label: string;
  /** How tall it may grow when open (CSS length). */
  maxOpen?: string;
  /** How much shows at rest (CSS length): the overview's figure and its three decisions. */
  restHeight?: string;
}) {
  const open = expanded;
  // Something is open (a domain, a preview, or the overview opened): Escape and Back close it.
  const active = expanded || !resting;
  const sheet = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const swipe = useRef<{ y: number; moved: boolean } | null>(null);
  const [keyboard, setKeyboard] = useState(0);

  // Back closes what is open: one history entry while it is open, given back when it closes.
  useEffect(() => {
    if (!active) return;
    const id = Math.random().toString(36).slice(2);
    let pushed = false;
    let popped = false;
    const t = window.setTimeout(() => {
      window.history.pushState({ ...(window.history.state ?? {}), hpSheet: id }, "");
      pushed = true;
    }, 0);
    const onPop = () => {
      if (!pushed) return;
      popped = true;
      close.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("popstate", onPop);
      // Only our own entry is given back: a link followed from the sheet has already left the page.
      if (pushed && !popped && window.history.state?.hpSheet === id) window.history.back();
    };
  }, [active]);

  // A field inside the sheet stays above the on-screen keyboard.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const read = () => {
      const focused = document.activeElement as HTMLElement | null;
      const typing = !!focused && !!sheet.current?.contains(focused) && /^(INPUT|TEXTAREA|SELECT)$/.test(focused.tagName);
      setKeyboard(typing ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0);
    };
    vv.addEventListener("resize", read);
    vv.addEventListener("scroll", read);
    document.addEventListener("focusin", read);
    document.addEventListener("focusout", read);
    return () => {
      vv.removeEventListener("resize", read);
      vv.removeEventListener("scroll", read);
      document.removeEventListener("focusin", read);
      document.removeEventListener("focusout", read);
    };
  }, []);

  return (
    <section ref={sheet} aria-label={label} className="sticky z-30 mt-auto print:hidden" style={{ bottom: keyboard }}>
      <div className="relative mx-auto max-w-[680px] rounded-t-[26px] bg-paper shadow-[0_-12px_36px_rgba(74,67,54,0.13),0_-1px_0_rgba(92,78,52,0.08)]">
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? "Show less of the panel" : "Show more of the panel"}
          onPointerDown={(e) => {
            swipe.current = { y: e.clientY, moved: false };
          }}
          onPointerUp={(e) => {
            const s = swipe.current;
            if (!s) return;
            const dy = e.clientY - s.y;
            if (Math.abs(dy) > 24) {
              s.moved = true;
              if (dy < 0 && !open) onExpandedChange(true);
              if (dy > 0 && open) onExpandedChange(false);
            }
          }}
          onClick={() => {
            if (swipe.current?.moved) {
              swipe.current = null;
              return;
            }
            swipe.current = null;
            onExpandedChange(!open);
          }}
          className="flex h-11 w-full touch-none items-center justify-center rounded-t-[26px] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-evergreen-500/50"
        >
          <span aria-hidden className="h-[5px] w-11 rounded-full bg-label-quaternary/80" />
        </button>
        <div
          data-sheet-scroller
          className={`px-5 pb-[calc(12px+env(safe-area-inset-bottom))] sm:px-7 ${open ? "overflow-y-auto overscroll-contain" : "overflow-hidden"}`}
          style={{ maxHeight: open ? maxOpen : restHeight }}
          // A control reached by keyboard opens the sheet, so none is ever hidden while focused. Taps
          // never do: the sheet must not move under a finger before its click lands.
          onFocusCapture={(e) => {
            if (!open && (e.target as HTMLElement).matches?.(":focus-visible")) onExpandedChange(true);
          }}
        >
          {children}
        </div>
        {!open && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-14 rounded-b-none bg-gradient-to-t from-paper via-paper/80 to-transparent" />}
      </div>
    </section>
  );
}
