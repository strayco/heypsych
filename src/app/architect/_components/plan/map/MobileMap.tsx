"use client";

/**
 * The practice on a phone: designed for one thumb, not a shrunken map. The
 * practice on top, its six branches as summary tiles, the futures as a row
 * of cards to swipe. A tile opens its branch as a full sheet; a future opens
 * its story in a sheet while the tiles behind it show what would change.
 */

import { useEffect, useRef } from "react";
import { Loader2, Plus, X } from "lucide-react";
import type { BranchId, PracticeAnswers, PracticeBranch } from "@/domains/architect/plan";
import { BRANCH_ORDER, shortWhatIf } from "@/domains/architect/plan";
import type { WhatIfRow } from "../useWhatIfs";
import { BRANCH_STYLE, STATE_DOT } from "./branch-style";
import { PracticeDisc } from "./PracticeDisc";
import { trapFocus } from "../DepthSheet";

export function MobileSheet({ label, onClose, children, tall = true }: { label: string; onClose: () => void; children: React.ReactNode; tall?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      else trapFocus(e, ref.current);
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
    <div className="fixed inset-0 z-[70] flex flex-col justify-end" role="presentation">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 cursor-default bg-label-primary/25" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`relative flex flex-col rounded-t-[28px] bg-canvas shadow-floating focus:outline-none motion-safe:animate-[sheetIn_260ms_cubic-bezier(0.2,0.8,0.2,1)] ${tall ? "h-[92dvh]" : "max-h-[88dvh]"}`}
      >
        <div className="flex items-center justify-center pb-1 pt-2.5">
          <span aria-hidden className="h-1.5 w-10 rounded-full bg-fill-primary" />
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 rounded-full p-2 text-label-tertiary hover:bg-fill-quaternary">
          <X className="h-4.5 w-4.5" />
        </button>
        <div className="flex-1 overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">{children}</div>
      </div>
    </div>
  );
}

function TileMini({ branch, answers }: { branch: PracticeBranch; answers: PracticeAnswers }) {
  if (branch.marks.length) {
    return (
      <span className="flex gap-1" aria-hidden>
        {branch.marks.map((m, i) => (
          <span key={i} className="h-2 w-2 rounded-full" style={{ background: STATE_DOT[m] }} />
        ))}
      </span>
    );
  }
  if (branch.id === "opening" && answers.runway) {
    const months = answers.runway.months.slice(0, 12);
    const max = Math.max(1, ...months.map((m) => Math.abs(m.netCents)), answers.runway.oneTimeCents);
    return (
      <span className="flex h-5 items-end gap-[2px]" aria-hidden>
        {months.map((m) => (
          <span key={m.month} className={`w-[3px] rounded-[1px] ${m.netCents < 0 ? "bg-[#C69E58]/70" : "bg-[#5E8F75]/60"}`} style={{ height: `${Math.max(2, (Math.abs(m.netCents) / max) * 20)}px` }} />
        ))}
      </span>
    );
  }
  return null;
}

export function MobileMap({
  title,
  branches,
  answers,
  ghostAnswers,
  deltas,
  rows,
  selectedId,
  leadId,
  onOpenBranch,
  onSelectFuture,
  onEditDetails,
  discMode = "profit",
}: {
  title: { eyebrow: string; title: string; facets: string[] };
  branches: PracticeBranch[];
  answers: PracticeAnswers;
  ghostAnswers: PracticeAnswers | null;
  deltas: Partial<Record<BranchId, string>>;
  rows: WhatIfRow[];
  selectedId: string | null;
  leadId: string | null;
  onOpenBranch: (id: BranchId) => void;
  onSelectFuture: (id: string | null) => void;
  onEditDetails: () => void;
  discMode?: "profit" | "job";
}) {
  const byId = new Map(branches.map((b) => [b.id, b]));
  const ordered = leadId ? [...rows.filter((r) => r.id === leadId), ...rows.filter((r) => r.id !== leadId)] : rows;
  return (
    <div>
      <p className="text-[11.5px] font-semibold uppercase tracking-[0.09em] text-label-tertiary">{title.eyebrow}</p>
      <h1 className="mt-1.5 font-display text-[30px] leading-[1.08] tracking-[-0.015em] text-label-primary">{title.title}</h1>
      <p className="mt-1.5 text-[14px] leading-snug text-label-secondary">
        {title.facets.join(" · ")}{" "}
        <button type="button" onClick={onEditDetails} className="font-medium text-accent-700 underline decoration-accent-border underline-offset-4">
          Change
        </button>
      </p>

      <div className="mt-7 flex justify-center pb-14">
        <PracticeDisc answers={answers} ghost={ghostAnswers} size={232} mode={discMode} />
      </div>

      <ul className="grid grid-cols-2 gap-3">
        {BRANCH_ORDER.map((id) => {
          const b = byId.get(id);
          if (!b) return null;
          const style = BRANCH_STYLE[id];
          const Icon = style.icon;
          const delta = deltas[id];
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onOpenBranch(id)}
                className="relative flex h-full min-h-[118px] w-full flex-col rounded-[22px] border bg-white/90 p-3.5 text-left shadow-[0_6px_20px_rgba(74,67,54,0.07)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                style={{ borderColor: delta ? style.hue : "rgba(92,78,52,0.12)" }}
              >
                <span className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full" style={{ background: style.tint, color: style.hue }}>
                    <Icon className="h-[15px] w-[15px]" strokeWidth={1.8} />
                  </span>
                  <span className="text-[15px] font-semibold text-label-primary">{b.title}</span>
                </span>
                <span className="mt-2 line-clamp-3 text-[12.5px] leading-snug text-label-secondary">{b.summary}</span>
                <span className="mt-auto pt-2">
                  <TileMini branch={b} answers={answers} />
                </span>
                {delta && (
                  <span className="absolute -top-2.5 right-3 max-w-[80%] truncate rounded-full px-2 py-0.5 text-[11px] font-medium text-white" style={{ background: style.ink }}>
                    {delta}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <section aria-labelledby="mobile-futures" className="mt-10">
        <h2 id="mobile-futures" className="font-display text-[24px] text-label-primary">
          What if you…
        </h2>
        <p className="mt-1 text-[13.5px] text-label-secondary">Each one is worked out before you choose it.</p>
        <ul className="-mx-5 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none]">
          {ordered.map((row) => {
            const [primary, secondary] = row.computed?.change.headline ?? [];
            const selected = row.id === selectedId;
            return (
              <li key={row.id} className="w-[72%] max-w-[17rem] shrink-0 snap-start">
                <button
                  type="button"
                  disabled={!row.computed}
                  aria-pressed={selected}
                  onClick={() => onSelectFuture(row.id)}
                  className={`flex h-full min-h-[112px] w-full flex-col rounded-[20px] border border-dashed p-3.5 text-left ${selected ? "border-solid border-label-primary bg-label-primary text-white" : "border-label-quaternary bg-white/70 text-label-primary"}`}
                >
                  {row.id === leadId && <span className={`text-[10.5px] font-semibold uppercase tracking-[0.07em] ${selected ? "text-white/80" : "text-accent-600"}`}>Your question</span>}
                  <span className="flex items-center gap-1.5 text-[15px] font-medium">
                    <Plus className="h-3.5 w-3.5 shrink-0" /> {shortWhatIf(row.id, row.phrase)}
                  </span>
                  <span className={`mt-auto pt-3 text-[13px] tabular-nums ${selected ? "text-white/90" : primary?.tone === "better" ? "text-positive-700" : primary?.tone === "worse" ? "text-negative-600" : "text-label-secondary"}`}>
                    {row.computed ? primary?.text : <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  </span>
                  {secondary && <span className={`text-[12px] ${selected ? "text-white/70" : "text-label-tertiary"}`}>{secondary.text}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
