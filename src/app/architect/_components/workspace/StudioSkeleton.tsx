/**
 * Practice Architect before its practice is worked out, as the server sends
 * it: the page at the size it will have (so the footer and everything below
 * it never move when the workspace arrives), the model's ring with the five
 * domains and the room already in place (the largest thing on the first
 * screen, painted with the page rather than after the catalog loads), and,
 * with JavaScript off, a plain statement with somewhere to go instead of a
 * skeleton that never resolves.
 *
 * The geometry is the model's own (`layoutModel`) at a typical size, scaled
 * to the space the page gives it; the workspace then lays it out exactly.
 */

import Link from "next/link";
import { layoutModel, type ModelGeometry } from "@/components/practice-canvas/geometry";
import { RING } from "@/domains/architect/plan";
import { PRACTICE_ENVIRONMENTS } from "@/lib/illustrations/practice-environments";
import { MODEL_NOTE } from "./CalculationView";
import { DOMAIN_ANGLE, STAGE_UI } from "./stage-ui";

const ITEMS = RING.map((id) => ({ id, angle: DOMAIN_ANGLE[id], label: STAGE_UI[id].title }));
const WIDE = layoutModel({ width: 700, maxHeight: 660, items: ITEMS, compact: false, centreLabel: "Your practice", legendWidth: 300 });
const PHONE = layoutModel({ width: 358, maxHeight: 352, items: ITEMS, compact: true, centreLabel: null, legendWidth: 0 });
/** Every room but online-only care is the consulting room: the first visit's example practice has it. */
const ROOM = PRACTICE_ENVIRONMENTS["solo-therapy"].art!;
const RING_STROKE = "rgba(73,122,98,0.42)";

// Rounded, so the server's and the browser's floating point agree on every attribute (hydration).
const r2 = (v: number) => Math.round(v * 100) / 100;
const pct = (v: number, of: number) => `${r2((v / of) * 100)}%`;

/** The model at a typical size, scaled to its box: ring, nodes, their names and the room. */
function ModelSketch({ g, width }: { g: ModelGeometry; width: string }) {
  const outer = g.room + 2 * g.rim;
  return (
    <div className="relative mx-auto" style={{ width, aspectRatio: `${r2(g.width)} / ${r2(g.height)}` }}>
      <svg viewBox={`0 0 ${r2(g.width)} ${r2(g.height)}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <circle cx={r2(g.cx)} cy={r2(g.cy)} r={r2(g.r)} fill="none" stroke={RING_STROKE} strokeWidth={r2(g.stroke)} />
        {g.nodes.map((n) => (
          <text key={n.id} x={r2(n.label.x + n.label.w / 2)} y={r2(n.label.y + n.label.h * 0.78)} textAnchor="middle" fontSize={g.labelSize} className="fill-label-primary font-semibold">
            {ITEMS.find((i) => i.id === n.id)?.label}
          </text>
        ))}
      </svg>
      {g.nodes.map((n) => {
        const Icon = STAGE_UI[n.id as (typeof RING)[number]].icon;
        return (
          <div
            key={n.id}
            aria-hidden="true"
            className="absolute flex items-center justify-center rounded-full bg-paper text-label-primary shadow-[0_12px_28px_rgba(74,67,54,0.13),0_2px_6px_rgba(74,67,54,0.08),inset_0_0_0_1px_rgba(92,78,52,0.07)]"
            style={{ left: pct(n.x - g.node / 2, g.width), top: pct(n.y - g.node / 2, g.height), width: pct(g.node, g.width), aspectRatio: "1 / 1" }}
          >
            <Icon aria-hidden="true" strokeWidth={g.node > 80 ? 1.35 : 1.5} style={{ width: "40%", height: "40%" }} />
          </div>
        );
      })}
      <div
        className="absolute overflow-hidden rounded-full bg-paper shadow-[0_18px_40px_rgba(74,67,54,0.14),0_3px_10px_rgba(74,67,54,0.08)]"
        style={{ left: pct(g.cx - outer / 2, g.width), top: pct(g.cy - outer / 2, g.height), width: pct(outer, g.width), aspectRatio: "1 / 1", padding: pct(g.rim, outer) }}
      >
        <picture>
          <source srcSet={ROOM.webp} type="image/webp" />
          <img src={ROOM.png} width={ROOM.width} height={ROOM.height} alt="" fetchPriority="high" decoding="async" draggable={false} className="block h-auto w-full select-none rounded-full" />
        </picture>
      </div>
    </div>
  );
}

const bar = "animate-pulse rounded bg-fill-quaternary motion-reduce:animate-none";

/** The title's line at the workspace's own size (`hp-title`, line height 1.06), never shorter than its 44px details button. */
const TITLE_LINE = "max(36px, calc(clamp(1.9rem, 1.35rem + 2.4vw, 3.5rem) * 1.06))";

/**
 * The header's place, at the header's own heights: the eyebrow as it will
 * read, the title and the practice's facets still to come. `phone`: small
 * type below 640px, as the workspace's compact header.
 */
function HeaderSketch({ phone }: { phone: boolean }) {
  return (
    <div>
      <p className={`font-semibold uppercase leading-none text-evergreen-800 ${phone ? "text-[11px] tracking-[0.28em] sm:text-[13px] sm:tracking-[0.3em]" : "text-[12px] tracking-[0.3em] sm:text-[13px]"}`}>Practice Architect</p>
      <div data-skeleton className={`flex items-center ${phone ? "mt-1 h-9 sm:mt-2 sm:h-[var(--sk-title)]" : "mt-1.5 h-[var(--sk-title)] sm:mt-2"}`}>
        <div className={`${bar} h-[78%] ${phone ? "w-[72%]" : "w-[min(560px,70%)]"}`} />
      </div>
      <div data-skeleton className={`flex h-11 items-center ${phone ? "sm:mt-1" : "mt-1 lg:h-[34px]"}`}>
        <div className={`${bar} h-[18px] ${phone ? "w-[60%]" : "w-[min(380px,50%)]"}`} />
      </div>
    </div>
  );
}

/** With JavaScript off the workspace cannot run: say so, and offer what can be read without it. */
function NoScript() {
  return (
    <noscript>
      <style>{"[data-architect-skeleton] [data-skeleton]{display:none!important}"}</style>
      <div className="mt-5 max-w-[560px] rounded-[16px] border border-separator bg-canvas-elevated px-5 py-5 sm:px-7">
        <h2 className="font-display text-[22px] font-semibold leading-tight text-label-primary">Practice Architect needs JavaScript</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">It works out a practice in your browser: what it would earn, what it takes to open and what each change would do. Without JavaScript you can read what it produces, or compare the software practices use.</p>
        <ul className="mt-3 space-y-1 text-[15px]">
          <li>
            <Link href="/blueprint/example" className="font-semibold text-evergreen-800 underline decoration-evergreen-700/50 underline-offset-4">
              An example Blueprint
            </Link>
          </li>
          <li>
            <Link href="/tools/for-clinicians" className="font-semibold text-evergreen-800 underline decoration-evergreen-700/50 underline-offset-4">
              Practice software for clinicians
            </Link>
          </li>
        </ul>
      </div>
    </noscript>
  );
}

export function StudioSkeleton() {
  return (
    <div className="bg-canvas" data-architect-skeleton aria-busy="true" style={{ ["--sk-title" as string]: TITLE_LINE }}>
      <h1 className="sr-only">Practice Architect</h1>
      {/* Tablets and wider: the model beside the panel, at the workspace's own heights (the model's box is the
          window less the site header, this header and the gaps, never under 500px). */}
      <div
        className="mx-auto hidden min-h-[calc(100dvh-68px)] max-w-[1320px] flex-col px-6 pb-6 pt-5 [--sk-head:173px] md:flex lg:px-8 lg:[--sk-head:163px]"
        style={{ ["--sk-model" as string]: "max(500px, calc(100dvh - var(--sk-head) - var(--sk-title)))" }}
      >
        <HeaderSketch phone={false} />
        <NoScript />
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(320px,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1.42fr)_minmax(380px,1fr)] lg:gap-8 xl:gap-12">
          <div className="flex h-[var(--sk-model)] items-center">
            <ModelSketch g={WIDE} width={`min(100%, calc(var(--sk-model) * ${(WIDE.width / WIDE.height).toFixed(4)}))`} />
          </div>
          <div data-skeleton className="min-h-[592px] rounded-[16px] border border-separator bg-canvas-elevated px-7 py-6 xl:min-h-[568px] xl:px-8">
            <div className={`${bar} h-3 w-36`} />
            <div className={`${bar} mt-5 h-4 w-44`} />
            <div className={`${bar} mt-3 h-12 w-56`} />
            <div className={`${bar} mt-4 h-4 w-full`} />
            <div className={`${bar} mt-2 h-4 w-4/5`} />
            <div className="mt-8 space-y-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className={`${bar} h-11 w-full`} />
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* Phones: the model above the sheet at rest, sized as the workspace sizes them to share the screen
          (the model never under 330px; a short screen shortens the sheet instead). */}
      <div
        className="flex min-h-[calc(100dvh-68px)] flex-col [--sk-top:176px] sm:[--sk-top:217px] md:hidden"
        style={{ ["--sk-ring" as string]: "max(330px, calc(100dvh - var(--sk-top) - 322px))", ["--sk-rest" as string]: "clamp(156px, calc(100dvh - var(--sk-top) - 384px), 268px)" }}
      >
        <div className="px-4 pt-2.5 sm:px-8 sm:pt-6">
          <HeaderSketch phone />
          <NoScript />
        </div>
        <div className="mt-0.5 flex h-[var(--sk-ring)] items-center px-4 sm:mt-4 sm:px-8">
          <ModelSketch g={PHONE} width={`min(100%, calc(var(--sk-ring) * ${(PHONE.width / PHONE.height).toFixed(4)}))`} />
        </div>
        <div data-skeleton className="sticky bottom-0 z-10 mt-auto">
          <div className="mx-auto max-w-[680px] rounded-t-[26px] bg-paper shadow-[0_-12px_36px_rgba(74,67,54,0.13),0_-1px_0_rgba(92,78,52,0.08)]">
            <div className="flex h-11 items-center justify-center">
              <span aria-hidden className="h-[5px] w-11 rounded-full bg-label-quaternary/80" />
            </div>
            <div className="h-[var(--sk-rest)] overflow-hidden px-5">
              <div className="flex items-baseline justify-between">
                <div className={`${bar} h-4 w-40`} />
                <div className={`${bar} h-7 w-28`} />
              </div>
              <div className={`${bar} mt-2 h-3 w-56`} />
              <div className={`${bar} mt-6 h-3 w-44`} />
              <div className="mt-4 space-y-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className={`${bar} h-10 w-full`} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <p className="mx-auto max-w-[1320px] px-5 pb-10 pt-4 text-[12.5px] leading-relaxed text-label-tertiary sm:px-8">{MODEL_NOTE}</p>
    </div>
  );
}
