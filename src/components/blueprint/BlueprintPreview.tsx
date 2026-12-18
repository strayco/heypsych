/**
 * A designed preview of the Blueprint, made from a real document: its cover
 * (the practice, the figures that answer it, the contents) and one inside
 * page (the first two years of cash), set as paper. Every number is the
 * document's own; nothing is drawn by hand. The whole preview opens the
 * complete example.
 */

import Link from "next/link";
import type { Block, BlueprintDocument } from "@/domains/blueprint/types";

type Cashflow = Extract<Block, { type: "cashflow" }>;

function cashflowOf(doc: BlueprintDocument): { index: number; title: string; block: Cashflow } | null {
  for (const [index, s] of doc.sections.entries()) {
    const block = s.blocks.find((b): b is Cashflow => b.type === "cashflow");
    if (block) return { index, title: s.title, block };
  }
  return null;
}

function money(cents: number) {
  const v = Math.round(Math.abs(cents) / 100).toLocaleString("en-US");
  return `${cents < 0 ? "−" : ""}$${v}`;
}

/**
 * The inside page's chart: the running total after one-time startup costs,
 * month by month, as a line over a zero rule. (The full report also draws
 * each month's cash flow as bars; at this size they would read as a dotted
 * line, so the preview keeps the curve and states its facts beneath.)
 */
function MiniCashflow({ block }: { block: Cashflow }) {
  const months = block.months;
  const W = 300;
  const H = 120;
  const pad = { l: 4, r: 4, t: 8, b: 16 };
  const running = (m: (typeof months)[number]) => m.cumulativeCents - block.startupCents;
  const values = months.flatMap((m) => [running(m), 0]);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const y = (v: number) => pad.t + ((max - v) / span) * (H - pad.t - pad.b);
  const step = (W - pad.l - pad.r) / Math.max(1, months.length - 1);
  const x = (i: number) => pad.l + step * i;
  const line = months.map((m, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(running(m)).toFixed(1)}`).join(" ");
  const area = `${line} L${x(months.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" aria-hidden>
      <path d={area} fill="#EEF5F0" />
      <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="#C9C5BA" strokeWidth={1} />
      <path d={line} fill="none" stroke="#17432F" strokeWidth={1.75} />
      {months.map((m, i) =>
        m.month === 1 || m.month % 6 === 0 ? (
          <text key={m.month} x={x(i)} y={H - 3} textAnchor="middle" fontSize={9} fill="#686F6A">
            {m.month}
          </text>
        ) : null
      )}
    </svg>
  );
}

export function BlueprintPreview({ doc, href, label }: { doc: BlueprintDocument; href: string; label: string }) {
  const cover = doc.headline.slice(0, 4);
  const cash = cashflowOf(doc);
  // When the running total, startup costs included, turns positive: the cover's "payback" month.
  const payback = cash?.block.months.find((m) => m.cumulativeCents - cash.block.startupCents >= 0)?.month ?? null;
  const last = cash ? cash.block.months[cash.block.months.length - 1] : null;

  return (
    <Link
      href={href}
      aria-label={label}
      className="group relative block rounded-[10px] pb-[30%] pr-1 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50 focus-visible:ring-offset-8 focus-visible:ring-offset-canvas sm:pb-[22%] sm:pr-3"
    >
      <span aria-hidden className="block">
        {/* The cover, as it prints. */}
        <span className="relative block w-[88%] -rotate-[1.2deg] rounded-[6px] bg-white px-5 pb-6 pt-5 shadow-[0_22px_48px_rgba(74,67,54,0.13),0_2px_6px_rgba(74,67,54,0.06)] ring-1 ring-black/[0.06] transition-transform duration-300 group-hover:-rotate-[0.4deg] motion-reduce:transition-none sm:w-[80%] sm:px-8 sm:pb-8 sm:pt-7">
          <span className="flex items-center justify-between gap-3">
            <span className="hp-eyebrow block text-[10.5px] sm:text-[11px]">HeyPsych · Practice Blueprint</span>
            {doc.sample && <span className="rounded-full bg-caution-50 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-caution-800 ring-1 ring-caution-200">Sample</span>}
          </span>
          <span className="mt-3 block font-display text-[24px] font-semibold leading-[1.1] tracking-[-0.02em] text-label-primary sm:text-[30px]">{doc.practiceName}</span>
          <span className="mt-5 grid grid-cols-2 border-y border-label-primary/70">
            {cover.map((h, i) => (
              <span key={h.label} className={`block py-3 sm:py-3.5 ${i % 2 === 1 ? "border-l border-separator pl-3 sm:pl-4" : "pr-3"} ${i < 2 ? "border-b border-separator" : ""}`}>
                <span className="block text-[11px] text-label-secondary sm:text-[11.5px]">{h.label}</span>
                <span className="mt-1 block font-display text-[19px] font-semibold leading-none tabular-nums text-label-primary sm:text-[22px]">{h.value}</span>
              </span>
            ))}
          </span>
          <span className="mt-4 block text-[11px] font-semibold text-label-tertiary">Contents</span>
          {/* One column: the lower right of the cover stays paper, where the inside page rests. */}
          <span className="mt-1.5 grid w-[46%] gap-y-0.5 text-[11.5px] leading-snug text-label-secondary sm:text-[12px]">
            {doc.sections.slice(0, 6).map((s, i) => (
              <span key={s.id} className="flex gap-2">
                <span className="w-3.5 shrink-0 text-right tabular-nums text-label-tertiary">{i + 1}</span>
                {s.title}
              </span>
            ))}
          </span>
        </span>

        {/* One inside page: the first two years of cash, from the same document. */}
        {cash && (
          <span className="absolute bottom-0 right-0 z-10 block w-[52%] rotate-[1.6deg] rounded-[6px] bg-white px-4 pb-4 pt-4 shadow-[0_24px_52px_rgba(74,67,54,0.16),0_2px_6px_rgba(74,67,54,0.07)] ring-1 ring-black/[0.06] transition-transform duration-300 group-hover:rotate-[0.6deg] motion-reduce:transition-none sm:w-[50%] sm:px-5 sm:pb-5 sm:pt-5">
            <span className="flex items-baseline gap-2.5 border-t border-label-primary/70 pt-2.5">
              <span className="text-[10.5px] font-semibold tabular-nums text-label-tertiary">{String(cash.index + 1).padStart(2, "0")}</span>
              <span className="font-display text-[14px] font-medium leading-tight text-label-primary sm:text-[16px]">{cash.title}</span>
            </span>
            <span className="mt-2.5 block">
              <MiniCashflow block={cash.block} />
            </span>
            <span className="mt-1.5 block text-[11px] leading-snug text-label-secondary sm:text-[11.5px]">
              {payback ? `Startup costs recovered in month ${payback}` : "Startup costs not recovered in these months"}
              {last ? `; ${money(last.cumulativeCents - cash.block.startupCents)} after ${last.month} months.` : "."}
            </span>
          </span>
        )}
      </span>
    </Link>
  );
}
