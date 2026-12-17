"use client";

/**
 * The workspace's frame: who the practice is and what can be done with it
 * (the header), the preview's state while a change is being considered
 * (held at the bottom of the screen whenever its own actions are out of
 * view), and the way back after a change is applied.
 */

import { useEffect, useState } from "react";
import { FileText, SlidersHorizontal, X } from "lucide-react";

export function WorkspaceHeader({
  eyebrow,
  title,
  facets,
  saveStatus,
  onDetails,
  onAssumptions,
  onBlueprint,
  onNew,
}: {
  eyebrow: string;
  title: string;
  facets: string[];
  saveStatus: "idle" | "saving" | "saved" | "error";
  onDetails: () => void;
  onAssumptions: () => void;
  onBlueprint: () => void;
  onNew: () => void;
}) {
  return (
    <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <p className="hp-eyebrow">{eyebrow}</p>
        <h1 className="hp-title mt-2">{title}</h1>
        <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15.5px] text-label-secondary">
          {facets.map((f, i) => (
            <span key={f} className="inline-flex items-center gap-2">
              {i > 0 && <span aria-hidden className="text-label-quaternary">·</span>}
              {f}
            </span>
          ))}
          <span aria-hidden className="text-label-quaternary">·</span>
          <button type="button" onClick={onDetails} className="min-h-[32px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-600">
            Change the details
          </button>
        </p>
      </div>
      <div className="flex flex-col gap-2 lg:items-end">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onAssumptions} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-4 text-[14.5px] font-semibold text-label-primary ring-1 ring-separator hover:ring-evergreen-300 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
            <SlidersHorizontal aria-hidden className="h-4 w-4" /> Edit assumptions
          </button>
          <button type="button" onClick={onBlueprint} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-evergreen-800 px-4 text-[14.5px] font-semibold text-white hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
            <FileText aria-hidden className="h-4 w-4" /> Your Blueprint
          </button>
        </div>
        <p className="flex items-center gap-3 text-[13px] text-label-tertiary">
          <span role="status">{saveStatus === "saving" ? "Saving…" : saveStatus === "error" ? "Not saved: this browser blocks storage" : "Saved in this browser"}</span>
          <button type="button" onClick={onNew} className="min-h-[32px] font-medium text-label-secondary underline decoration-separator underline-offset-4 hover:text-label-primary">
            New decision
          </button>
        </p>
      </div>
    </header>
  );
}

/** While a change is previewed and its own actions are off screen, the way to act on it stays in reach. */
export function PreviewBar({ name, watchId, stale, onApply, onCompare, onClose }: { name: string; watchId: string; stale: boolean; onApply: () => void; onCompare: () => void; onClose: () => void }) {
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    const el = document.getElementById(watchId);
    if (!el) {
      setHidden(false);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setHidden(entry.isIntersecting), { rootMargin: "0px 0px -40px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [watchId]);
  if (hidden) return null;
  return (
    <div role="region" aria-label="Previewing a change" className="hp-panel-in fixed inset-x-3 bottom-[84px] z-40 mx-auto flex max-w-[720px] sm:bottom-6 items-center gap-3 rounded-[20px] bg-sky-900 py-2.5 pl-4 pr-2 text-[14px] text-white shadow-floating print:hidden">
      <p className="min-w-0 flex-1 leading-snug">
        <span className="text-white/70">Previewing </span>
        <span className="font-semibold">{name}</span>
      </p>
      <button type="button" onClick={onApply} disabled={stale} className="min-h-[40px] shrink-0 rounded-full bg-white px-4 font-semibold text-sky-900 hover:bg-sky-50 disabled:opacity-60">
        Apply
      </button>
      <button type="button" onClick={onCompare} className="hidden min-h-[40px] shrink-0 rounded-full bg-white/10 px-4 font-semibold text-white hover:bg-white/20 sm:block">
        Compare
      </button>
      <button type="button" onClick={onClose} aria-label="Close the preview" className="shrink-0 rounded-full p-2.5 text-white/75 hover:bg-white/10 hover:text-white">
        <X aria-hidden className="h-4 w-4" />
      </button>
    </div>
  );
}

/** The change just applied, with the way back, held at the bottom of the screen. */
export function UndoToast({ phrase, onUndo, onDismiss }: { phrase: string; onUndo: () => void; onDismiss: () => void }) {
  return (
    <div role="status" className="hp-panel-in fixed inset-x-3 bottom-[84px] z-40 mx-auto flex max-w-[620px] items-center justify-between gap-3 rounded-[20px] bg-evergreen-900 py-2.5 pl-4 pr-2 text-[14px] text-white shadow-floating sm:bottom-6 print:hidden">
      <p className="min-w-0 leading-snug">
        You {phrase}. <span className="text-white/70">Everything has been worked out again.</span>
      </p>
      <span className="flex shrink-0 items-center gap-1.5">
        <button type="button" onClick={onUndo} className="min-h-[40px] rounded-full bg-white/10 px-4 font-semibold text-white hover:bg-white/20">
          Undo
        </button>
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="rounded-full p-2.5 text-white/70 hover:bg-white/10 hover:text-white">
          <X aria-hidden className="h-4 w-4" />
        </button>
      </span>
    </div>
  );
}
