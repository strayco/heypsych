"use client";

/**
 * The practice as a living map. The practice sits at the centre (never a
 * vendor); its six branches around it say what it holds now; the futures it
 * could grow into hang from them as dashed branches. Opening a branch slides
 * the map to it and fans out its parts. Choosing a future previews the
 * whole practice as it would become: every branch reads the new practice,
 * the ones that change are marked, and a pulse runs from the practice out
 * along each branch the change reaches, in the order the engines work it out
 * (the work, then the tools, then the money).
 *
 * Presentation only: branches, leaves and changes come from the plan domain.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Loader2, Plus } from "lucide-react";
import type { BranchId, BranchLeaf, PracticeAnswers, PracticeBranch } from "@/domains/architect/plan";
import { BRANCH_ORDER, shortWhatIf } from "@/domains/architect/plan";
import { monogram } from "@/components/tools/ToolMark";
import { formatSessions } from "@/domains/practice-economics";
import type { WhatIfRow } from "../useWhatIfs";
import { BRANCH_ANGLE, BRANCH_STYLE, STATE_DOT } from "./branch-style";
import { PracticeDisc } from "./PracticeDisc";

const NODE_W = 236;
const NODE_H = 104;
const LEAF_W = 212;
const LEAF_GAP = 62;
const PILL_W = 252;

type Point = { x: number; y: number };

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setSize({ w: Math.round(el.clientWidth), h: Math.round(el.clientHeight) });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, ...size };
}

function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(mq.matches);
    const on = () => setReduce(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduce;
}

/** A branch's curve from the practice: leaves the centre level, arrives at the branch. */
function curve(a: Point, b: Point): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return `M${a.x.toFixed(1)},${a.y.toFixed(1)} C${(a.x + dx * 0.55).toFixed(1)},${(a.y + dy * 0.08).toFixed(1)} ${(b.x - dx * 0.12).toFixed(1)},${(b.y - dy * 0.45).toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
}

/** "$45,215 less a year" → "$45.2k less/yr", for the narrow futures on the map. */
function compact(text: string | undefined): string {
  if (!text) return "";
  return text
    .replace(/\$(\d{1,3}(?:,\d{3})+)/g, (_, n: string) => {
      const v = Number(n.replace(/,/g, ""));
      return v >= 1000 ? `$${(v / 1000).toFixed(v >= 100000 ? 0 : 1)}k` : `$${n}`;
    })
    .replace(" a year", "/yr");
}

/** A level curve between two points, for a branch to its parts. */
function level(a: Point, b: Point): string {
  const mx = (a.x + b.x) / 2;
  return `M${a.x.toFixed(1)},${a.y.toFixed(1)} C${mx.toFixed(1)},${a.y.toFixed(1)} ${mx.toFixed(1)},${b.y.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
}

function Mini({ branch, answers }: { branch: PracticeBranch; answers: PracticeAnswers }) {
  if (branch.id === "tools") {
    return (
      <span className="flex -space-x-1.5" aria-hidden>
        {answers.roster.slice(0, 5).map((t) => (
          <span key={t.slug} className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white bg-[#EEF2F4] text-[9.5px] font-semibold text-[#3A5C6C]">
            {monogram(t.name)}
          </span>
        ))}
      </span>
    );
  }
  if (branch.id === "opening" && answers.runway) {
    const months = answers.runway.months.slice(0, 12);
    const max = Math.max(1, ...months.map((m) => Math.abs(m.netCents)), answers.runway.oneTimeCents);
    return (
      <span className="flex h-6 items-end gap-[2px]" aria-hidden>
        <span className="w-[4px] rounded-[1px] bg-[#C69E58]/70" style={{ height: `${Math.max(2, (answers.runway.oneTimeCents / max) * 24)}px` }} />
        {months.map((m) => (
          <span key={m.month} className={`w-[4px] rounded-[1px] ${m.netCents < 0 ? "bg-[#C69E58]/70" : "bg-[#5E8F75]/60"}`} style={{ height: `${Math.max(2, (Math.abs(m.netCents) / max) * 24)}px` }} />
        ))}
      </span>
    );
  }
  if (branch.id === "money" && answers.capacity) {
    const be = answers.capacity.breakEven;
    const pct = be === null ? 100 : Math.min(100, (be / Math.max(answers.capacity.perWeek, 0.001)) * 100);
    return (
      <span className="relative block h-1.5 w-28 overflow-hidden rounded-full bg-[#5E8F75]/30" aria-hidden>
        <span className="absolute inset-y-0 left-0 bg-[#C69E58] transition-[width] duration-700" style={{ width: `${pct}%` }} />
      </span>
    );
  }
  if (branch.id === "team") {
    return (
      <span className="flex -space-x-1.5" aria-hidden>
        {Array.from({ length: Math.min(answers.headcount, 6) }).map((_, i) => (
          <span key={i} className="inline-block h-5 w-5 rounded-full border border-white" style={{ background: i === 0 ? "#82677F" : "rgba(130,103,127,0.45)" }} />
        ))}
        {answers.headcount > 6 && <span className="pl-2.5 text-[11px] text-label-tertiary">+{answers.headcount - 6}</span>}
      </span>
    );
  }
  if (branch.marks.length) {
    return (
      <span className="flex gap-1" aria-hidden>
        {branch.marks.map((m, i) => (
          <span key={i} className="h-2 w-2 rounded-full" style={{ background: STATE_DOT[m] }} />
        ))}
      </span>
    );
  }
  return null;
}

export interface PracticeCanvasProps {
  title: { eyebrow: string; title: string; facets: string[] };
  branches: PracticeBranch[];
  /** The current practice's branches while a future is previewed. */
  ghostBranches: PracticeBranch[] | null;
  answers: PracticeAnswers;
  ghostAnswers: PracticeAnswers | null;
  deltas: Partial<Record<BranchId, string>>;
  futures: Record<BranchId, WhatIfRow[]>;
  focused: BranchId | null;
  selectedId: string | null;
  previewKey: string | null;
  onFocus: (id: BranchId | null) => void;
  onSelectFuture: (id: string | null) => void;
  onOpenLeaf: (leaf: BranchLeaf) => void;
  onEditDetails: () => void;
  discMode?: "profit" | "job";
}

export function PracticeCanvas({
  title,
  branches,
  ghostBranches,
  answers,
  ghostAnswers,
  deltas,
  futures,
  focused,
  selectedId,
  previewKey,
  onFocus,
  onSelectFuture,
  onOpenLeaf,
  onEditDetails,
  discMode = "profit",
}: PracticeCanvasProps) {
  const { ref, w, h } = useSize<HTMLDivElement>();
  const reduce = usePrefersReducedMotion();
  const byId = useMemo(() => new Map(branches.map((b) => [b.id, b])), [branches]);

  const C: Point = { x: w / 2, y: h / 2 + 34 };
  const rx = Math.min(w * 0.36, 400);
  const ry = Math.min(h * 0.31, 262);
  const clampX = (x: number) => Math.max(NODE_W / 2 + 18, Math.min(w - NODE_W / 2 - 18, x));
  const ring = (id: BranchId): Point => {
    const t = (BRANCH_ANGLE[id] * Math.PI) / 180;
    return { x: clampX(C.x + rx * Math.cos(t)), y: C.y + ry * Math.sin(t) };
  };
  const pillAt = (id: BranchId): Point => {
    const p = ring(id);
    return { x: Math.max(PILL_W / 2 + 18, Math.min(w - PILL_W / 2 - 18, p.x)), y: p.y + (id === "clients" || id === "care" ? -NODE_H / 2 - 34 : NODE_H / 2 + 34) };
  };

  // Opening a branch draws a tree left to right: the practice, the branch, its parts.
  const focusDisc: Point = { x: Math.max(118, w * 0.13), y: h / 2 + 24 };
  const focusNode: Point = { x: Math.max(focusDisc.x + 230, w * 0.42), y: h / 2 + 24 };
  const pos = (id: BranchId): Point => (focused === id ? focusNode : focused ? { x: C.x, y: C.y } : ring(id));
  const disc: Point & { scale: number } = focused ? { ...focusDisc, scale: 0.6 } : { ...C, scale: 1 };

  const focusedBranch = focused ? byId.get(focused) : undefined;
  const leaves: { leaf?: BranchLeaf; future?: WhatIfRow; ghost?: boolean; at: Point }[] = [];
  if (focused && focusedBranch) {
    const ghostLeaves = ghostBranches?.find((b) => b.id === focused)?.leaves ?? [];
    const gone = ghostLeaves.filter((g) => !focusedBranch.leaves.some((l) => l.id === g.id));
    const items: { leaf?: BranchLeaf; future?: WhatIfRow; ghost?: boolean }[] = [
      ...focusedBranch.leaves.slice(0, 7).map((leaf) => ({ leaf })),
      ...gone.slice(0, 2).map((leaf) => ({ leaf, ghost: true })),
      ...(futures[focused] ?? []).slice(0, 3).map((future) => ({ future })),
    ];
    const x = Math.min(w - LEAF_W / 2 - 24, focusNode.x + NODE_W / 2 + 80 + LEAF_W / 2);
    const gap = Math.min(LEAF_GAP, (h - 120) / Math.max(1, items.length));
    items.forEach((it, i) => leaves.push({ ...it, at: { x, y: focusNode.y + (i - (items.length - 1) / 2) * gap } }));
  }

  const changed = new Set(Object.keys(deltas) as BranchId[]);
  const pulseOrder: BranchId[] = ["clients", "care", "team", "tools", "opening", "money"];
  const ghostOf = (id: BranchId) => ghostBranches?.find((b) => b.id === id);

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Your practice as a map"
      className="relative w-full overflow-hidden rounded-[28px] border border-separator/70 bg-[#FBFAF7]"
      style={{ height: "clamp(640px, calc(100vh - 150px), 860px)" }}
    >
      {/* Paper: a faint grid that fades toward the edges, and light behind the practice. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(rgba(92,78,52,0.13) 1px, transparent 1px)",
          backgroundSize: "26px 26px",
          maskImage: "radial-gradient(ellipse at center, black 30%, transparent 78%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, black 30%, transparent 78%)",
        }}
      />
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(circle at 50% 54%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 42%)" }} />

      {/* The title block, as on a drawing. */}
      <div className="absolute left-7 top-6 z-20 max-w-[24rem]">
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.09em] text-label-tertiary">{title.eyebrow}</p>
        <h1 className="mt-1.5 font-display text-[30px] leading-[1.06] tracking-[-0.015em] text-label-primary">{title.title}</h1>
        <p className="mt-1.5 text-[13.5px] leading-snug text-label-secondary">
          {title.facets.join(" · ")}{" "}
          <button type="button" onClick={onEditDetails} className="font-medium text-accent-700 underline decoration-accent-border underline-offset-4 hover:decoration-accent">
            Change
          </button>
        </p>
        {focused && (
          <button
            type="button"
            onClick={() => onFocus(null)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-separator bg-white/80 px-3.5 py-1.5 text-[13px] font-medium text-label-primary shadow-subtle backdrop-blur hover:bg-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> The whole practice
          </button>
        )}
      </div>

      {focused && (
        <nav aria-label="Branches" className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 gap-1.5 rounded-full border border-separator/70 bg-white/80 p-1 shadow-subtle backdrop-blur">
          {BRANCH_ORDER.map((id) => {
            const st = BRANCH_STYLE[id];
            const Icon = st.icon;
            const on = id === focused;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => onFocus(id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium transition-colors ${on ? "bg-label-primary text-white" : "text-label-secondary hover:bg-fill-quaternary hover:text-label-primary"}`}
              >
                <Icon className="h-3.5 w-3.5" style={{ color: on ? "white" : st.hue }} strokeWidth={1.9} />
                {byId.get(id)?.title}
                {deltas[id] && !on && <span className="h-1.5 w-1.5 rounded-full" style={{ background: st.hue }} />}
              </button>
            );
          })}
        </nav>
      )}

      {w > 0 && (
        <div className="absolute inset-0">
          <svg width={w} height={h} className="absolute inset-0 overflow-visible" aria-hidden>
            {(focused ? [focused] : BRANCH_ORDER).map((id, i) => (
              <path
                key={`${focused ?? "all"}-${id}`}
                d={curve(focused ? { x: disc.x, y: disc.y } : C, pos(id))}
                fill="none"
                stroke={BRANCH_STYLE[id].hue}
                strokeOpacity={focused === id || changed.has(id) ? 0.7 : 0.34}
                strokeWidth={focused === id || changed.has(id) ? 2.2 : 1.6}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray="1 1"
                className="transition-[stroke-opacity,stroke-width] duration-500 motion-safe:animate-[mapDraw_900ms_cubic-bezier(0.2,0.8,0.2,1)_both]"
                style={{ animationDelay: focused ? "250ms" : `${120 + i * 70}ms` }}
              />
            ))}
            {!focused &&
              BRANCH_ORDER.filter((id) => futures[id]?.length).map((id) => {
                const p = pos(id);
                const q = pillAt(id);
                const up = q.y < p.y;
                return <line key={`f-${id}`} x1={p.x} y1={p.y + (up ? -NODE_H / 2 : NODE_H / 2)} x2={q.x} y2={q.y + (up ? 17 : -17)} stroke={BRANCH_STYLE[id].hue} strokeOpacity={0.4} strokeDasharray="3 4" strokeWidth={1.4} />;
              })}
            {focused &&
              leaves.map((l, i) => {
                const p = pos(focused);
                return (
                  <path
                    key={`l-${focused}-${i}`}
                    d={level({ x: p.x + NODE_W / 2, y: p.y }, { x: l.at.x - LEAF_W / 2, y: l.at.y })}
                    fill="none"
                    stroke={BRANCH_STYLE[focused].hue}
                    strokeOpacity={l.future ? 0.35 : l.ghost ? 0.18 : 0.42}
                    strokeDasharray={l.future || l.ghost ? "3 4" : undefined}
                    strokeWidth={1.4}
                  />
                );
              })}
          </svg>

          {/* Cause and effect: a pulse from the practice out to each branch a previewed change reaches. */}
          {previewKey && !reduce && (
            <div key={previewKey} aria-hidden className="pointer-events-none absolute inset-0">
              {pulseOrder
                .filter((id) => changed.has(id))
                .map((id, k) => (
                  <span
                    key={id}
                    className="absolute left-0 top-0 h-2.5 w-2.5 rounded-full shadow-[0_0_0_4px_rgba(255,255,255,0.7)]"
                    style={{
                      background: BRANCH_STYLE[id].hue,
                      offsetPath: `path('${curve(C, pos(id))}')`,
                      offsetRotate: "0deg",
                      animation: `mapPulse 950ms cubic-bezier(0.2,0.8,0.2,1) ${k * 140}ms both`,
                    }}
                  />
                ))}
            </div>
          )}
          {/* The practice. */}
          <button
            type="button"
            onClick={() => onFocus(null)}
            aria-label="Your practice"
            className="absolute left-0 top-0 rounded-full transition-transform duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 motion-reduce:transition-none"
            style={{ transform: `translate(${disc.x - 125}px, ${disc.y - 125}px) scale(${disc.scale})` }}
          >
            <PracticeDisc answers={answers} ghost={ghostAnswers} size={250} mode={discMode} />
          </button>

          {/* The branches. */}
          {BRANCH_ORDER.map((id, i) => {
            const b = byId.get(id);
            if (!b) return null;
            const p = pos(id);
            const style = BRANCH_STYLE[id];
            const Icon = style.icon;
            const dim = focused !== null && focused !== id;
            const delta = deltas[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => onFocus(focused === id ? null : id)}
                aria-expanded={focused === id}
                aria-label={`${b.title}: ${b.summary}${delta ? `. Would change: ${delta}` : ""}`}
                tabIndex={dim ? -1 : 0}
                aria-hidden={dim || undefined}
                className={`group absolute left-0 top-0 flex flex-col rounded-[22px] border bg-white/85 px-4 py-3.5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_12px_32px_rgba(74,67,54,0.09),0_1px_3px_rgba(74,67,54,0.06)] backdrop-blur-xl transition-[opacity,box-shadow,border-color,transform] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:shadow-[0_16px_40px_rgba(74,67,54,0.13)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none ${
                  dim ? "pointer-events-none opacity-0" : "opacity-100"
                }`}
                style={{
                  transform: `translate(${p.x - NODE_W / 2}px, ${p.y - NODE_H / 2}px) scale(${dim ? 0.6 : 1})`,
                  width: NODE_W,
                  minHeight: NODE_H,
                  transitionDelay: focused && !dim ? "60ms" : `${i * 25}ms`,
                  borderColor: delta ? style.hue : focused === id ? style.hue : "rgba(92,78,52,0.14)",
                }}
              >
                <span className="flex items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full" style={{ background: style.tint, color: style.hue }}>
                    <Icon className="h-[15px] w-[15px]" strokeWidth={1.8} />
                  </span>
                  <span className="text-[15px] font-semibold tracking-[-0.005em] text-label-primary">{b.title}</span>
                  <span className="ml-auto">
                    <Mini branch={b} answers={answers} />
                  </span>
                </span>
                <span className="mt-2 line-clamp-2 text-[13px] leading-snug text-label-secondary">{b.summary}</span>
                {delta && (
                  <span className="absolute -top-3 right-4 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium text-white shadow-subtle" style={{ background: style.ink }}>
                    {delta}
                  </span>
                )}
              </button>
            );
          })}

          {/* Futures, hanging from their branch. */}
          {!focused &&
            BRANCH_ORDER.map((id) => {
              const row = futures[id]?.[0];
              if (!row) return null;
              const q = pillAt(id);
              const selected = row.id === selectedId;
              const head = row.computed?.change.headline[0];
              return (
                <button
                  key={`pill-${id}`}
                  type="button"
                  disabled={!row.computed}
                  aria-pressed={selected}
                  onClick={() => onSelectFuture(selected ? null : row.id)}
                  className={`absolute flex h-[34px] items-center gap-2 rounded-full border border-dashed px-3 text-[12.5px] backdrop-blur transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent motion-safe:animate-[mapNodeIn_600ms_cubic-bezier(0.2,0.8,0.2,1)_both] ${
                    selected ? "border-solid bg-label-primary text-white" : "bg-white/70 text-label-primary hover:bg-white"
                  }`}
                  style={{ left: q.x - PILL_W / 2, top: q.y - 17, width: PILL_W, borderColor: selected ? "transparent" : BRANCH_STYLE[id].hue, animationDelay: "650ms" }}
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" style={{ color: selected ? "white" : BRANCH_STYLE[id].hue }} />
                  <span className="truncate font-medium">{shortWhatIf(row.id, row.phrase)}</span>
                  <span className={`ml-auto shrink-0 tabular-nums ${selected ? "text-white/80" : head?.tone === "better" ? "text-positive-700" : head?.tone === "worse" ? "text-negative-600" : "text-label-tertiary"}`}>
                    {row.computed ? compact(head?.text) : <Loader2 className="h-3 w-3 animate-spin" />}
                  </span>
                </button>
              );
            })}

          {/* An opened branch's parts and futures. */}
          {focused &&
            leaves.map((l, i) => {
              const style = BRANCH_STYLE[focused];
              const box = "absolute flex flex-col justify-center rounded-[16px] px-3.5 text-left motion-safe:animate-[mapLeafIn_480ms_cubic-bezier(0.2,0.8,0.2,1)_both]";
              const at = { left: l.at.x - LEAF_W / 2, top: l.at.y - 25, width: LEAF_W, height: 50, animationDelay: `${i * 35}ms` };
              if (l.future) {
                const selected = l.future.id === selectedId;
                const head = l.future.computed?.change.headline[0];
                return (
                  <button
                    key={`fl-${l.future.id}`}
                    type="button"
                    disabled={!l.future.computed}
                    aria-pressed={selected}
                    onClick={() => onSelectFuture(selected ? null : l.future!.id)}
                    className={`${box} border border-dashed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${selected ? "border-solid bg-label-primary text-white" : "bg-white/60 text-label-primary hover:bg-white"}`}
                    style={{ ...at, borderColor: selected ? "transparent" : style.hue }}
                  >
                    <span className="flex items-center gap-1.5 text-[13px] font-medium">
                      <Plus className="h-3.5 w-3.5" style={{ color: selected ? "white" : style.hue }} /> {shortWhatIf(l.future.id, l.future.phrase)}
                    </span>
                    <span className={`text-[11.5px] tabular-nums ${selected ? "text-white/80" : head?.tone === "better" ? "text-positive-700" : head?.tone === "worse" ? "text-negative-600" : "text-label-tertiary"}`}>
                      {l.future.computed ? head?.text : "working it out…"}
                    </span>
                  </button>
                );
              }
              const leaf = l.leaf!;
              const isNew = !!ghostBranches && !l.ghost && !(ghostOf(focused)?.leaves ?? []).some((g) => g.id === leaf.id);
              const interactive = leaf.id.startsWith("tool:") || leaf.id.startsWith("work:");
              const inner = (
                <>
                  <span className={`flex items-center gap-1.5 text-[13px] font-medium ${l.ghost ? "text-label-tertiary line-through" : "text-label-primary"}`}>
                    {leaf.state !== "fact" && <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: STATE_DOT[leaf.state] }} />}
                    <span className="truncate">{leaf.label}</span>
                    {isNew && <span className="ml-auto text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: style.hue }}>new</span>}
                  </span>
                  {leaf.value && <span className="truncate text-[11.5px] text-label-tertiary">{leaf.value}</span>}
                </>
              );
              const cls = `${box} border bg-white/90 shadow-[0_4px_14px_rgba(74,67,54,0.07)] ${l.ghost ? "opacity-60" : ""}`;
              const border = { borderColor: isNew ? style.hue : "rgba(92,78,52,0.12)" };
              return interactive ? (
                <button key={`leaf-${leaf.id}-${i}`} type="button" onClick={() => onOpenLeaf(leaf)} className={`${cls} hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent`} style={{ ...at, ...border }}>
                  {inner}
                </button>
              ) : (
                <div key={`leaf-${leaf.id}-${i}`} className={cls} style={{ ...at, ...border }}>
                  {inner}
                </div>
              );
            })}

        </div>
      )}

      {/* What the ring means, once. */}
      <p className={`pointer-events-none absolute bottom-5 left-7 z-10 max-w-[22rem] text-[11.5px] leading-snug text-label-tertiary transition-opacity ${focused ? "opacity-0" : "opacity-100"}`}>
        The ring is a full caseload ({answers.capacity ? `${formatSessions(answers.capacity.perWeek)} sessions a week` : "—"}); the amber part only covers costs. Dashed branches are changes you can try.
      </p>
    </div>
  );
}
