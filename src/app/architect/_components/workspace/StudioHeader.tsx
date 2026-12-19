"use client";

/**
 * Who the practice is, in one line, and the two ways out of the design: its
 * details (the chevron: role, size, how it sees clients and is paid, start
 * again) and its Blueprint. An example practice says it is one; a practice
 * the visitor has made their own does not. "Edit" opens the assumptions.
 */

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, FileText } from "lucide-react";

export interface PracticeDetail {
  label: string;
  value: string;
}

export function StudioHeader({
  title,
  facets,
  example,
  details,
  saveStatus,
  compact,
  onEdit,
  onChangeDetails,
  onStartAgain,
  onBlueprint,
}: {
  title: string;
  /** "In person", "Private pay": the shape, after "Example practice" when it is one. */
  facets: string[];
  example: boolean;
  details: PracticeDetail[];
  saveStatus: "idle" | "saving" | "saved" | "error";
  compact: boolean;
  onEdit: () => void;
  onChangeDetails: () => void;
  onStartAgain: () => void;
  onBlueprint: () => void;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // The details close on Escape, on a click elsewhere, and give focus back to the chevron.
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node) && !toggle.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const context = [...(example ? [compact ? "Example" : "Example practice"] : []), ...facets];
  const blueprint = compact ? (
    <button type="button" onClick={onBlueprint} className="-mr-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-1 text-[15px] font-semibold text-evergreen-800 underline decoration-evergreen-300 underline-offset-[5px] hover:decoration-evergreen-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/60">
      <FileText aria-hidden className="h-[18px] w-[18px]" strokeWidth={1.6} />
      Blueprint
    </button>
  ) : (
    <button type="button" onClick={onBlueprint} className="inline-flex min-h-[52px] items-center gap-3 rounded-[14px] border border-evergreen-800/70 bg-transparent px-5 text-[16px] font-semibold text-evergreen-900 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
      <FileText aria-hidden className="h-[22px] w-[22px]" strokeWidth={1.5} />
      View blueprint
    </button>
  );

  return (
    <header className="relative">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-4">
            <p className={`font-semibold uppercase leading-none text-evergreen-800 ${compact ? "text-[11px] tracking-[0.28em]" : "text-[12px] tracking-[0.3em] sm:text-[13px]"}`}>Practice Architect</p>
          </div>
          <div className={`flex items-center gap-1.5 ${compact ? "mt-1" : "mt-1.5 sm:mt-2"}`}>
            <h1 className={`hp-title min-w-0 ${compact ? "text-[27px]" : "text-[clamp(1.9rem,1.35rem+2.4vw,3.5rem)]"}`}>{title}</h1>
            <button
              ref={toggle}
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              aria-label="Practice details"
              onClick={() => setOpen((o) => !o)}
              className="-my-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-label-primary transition-colors hover:bg-fill-quaternary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50"
            >
              <ChevronDown aria-hidden className={`h-6 w-6 transition-transform duration-200 sm:h-7 sm:w-7 ${open ? "rotate-180" : ""}`} strokeWidth={1.6} />
            </button>
          </div>
          <p className={`flex flex-wrap items-center gap-x-3 gap-y-0 text-label-primary ${compact ? "text-[15px]" : "mt-1 text-[15px] sm:text-[17px]"}`}>
            {context.map((f, i) => (
              <span key={f} className="inline-flex items-center gap-3">
                {i > 0 && <span aria-hidden className="text-label-tertiary">·</span>}
                <span>{f}</span>
              </span>
            ))}
            {/* A 44px target at every width: the row keeps its height, the hit area reaches past the word. */}
            <button type="button" onClick={onEdit} className="relative ml-1 min-h-[44px] font-semibold text-evergreen-800 underline decoration-evergreen-700/60 decoration-[1.5px] underline-offset-[6px] after:absolute after:inset-x-[-10px] after:inset-y-[-5px] after:content-[''] hover:decoration-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/60 sm:ml-3 lg:min-h-[34px]">
              Edit<span className="sr-only"> the assumptions</span>
            </button>
          </p>
        </div>
        <div className={compact ? "absolute right-0 top-[-14px]" : "shrink-0 pt-5"}>{blueprint}</div>
      </div>

      {open && (
        <div ref={panel} id={panelId} role="region" aria-label="Practice details" className="hp-panel-in absolute left-0 top-full z-40 mt-2 w-[min(100%,420px)] rounded-[16px] border border-separator bg-paper p-5 shadow-floating">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-[15px]">
            {details.map((d) => (
              <div key={d.label} className="contents">
                <dt className="text-label-secondary">{d.label}</dt>
                <dd className="font-medium text-label-primary">{d.value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[13px] text-label-secondary" role="status">
            {saveStatus === "saving" ? "Saving…" : saveStatus === "error" ? "Not saved: this browser blocks storage." : "Saved in this browser only."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onChangeDetails();
              }}
              className="min-h-[44px] rounded-full bg-evergreen-800 px-4 text-[14.5px] font-semibold text-white hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50"
            >
              Change the details
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onStartAgain();
              }}
              className="min-h-[44px] rounded-full px-4 text-[14.5px] font-semibold text-label-primary ring-1 ring-separator hover:bg-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50"
            >
              Start again
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
