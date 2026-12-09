"use client";

/**
 * The practice, as one composed object.
 *
 * At the centre sits the foundation: the product that carries most of what
 * the practice does. Around it sit the practice's five operating domains, in
 * the order a client meets them. A line from the foundation to a domain means
 * the foundation carries outcomes there, and its weight is how many.
 * Specialist products sit just outside the domain they serve, tied to it.
 * An outcome nothing carries is an open mark inside its domain.
 *
 * Every line, position and mark is read from the PracticeMap: nothing here is
 * decorative and nothing is computed. A phone gets the same object turned
 * into a spine: the foundation on top, the domains hanging from it.
 */

import { useMemo, useState, type CSSProperties } from "react";
import { Building2, CalendarCheck, Compass, CreditCard, HeartHandshake, type LucideIcon } from "lucide-react";
import type { JourneyStageId, MapDiff, MapLane, MapStation, PracticeMap } from "@/domains/architect/world/practice-map";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import { LaneMark } from "./PracticeMap";

const DOMAIN: Record<JourneyStageId, { icon: LucideIcon; x: number; y: number }> = {
  found: { icon: Compass, x: 50, y: 15 },
  welcome: { icon: CalendarCheck, x: 83, y: 39 },
  care: { icon: HeartHandshake, x: 70, y: 79 },
  paid: { icon: CreditCard, x: 30, y: 79 },
  run: { icon: Building2, x: 17, y: 39 },
};

/** Where specialists serving each domain sit: beside it, outside the ring. */
const BERTH: Record<JourneyStageId, { x: number; y: number; step: number }> = {
  found: { x: 79, y: 9, step: 7 },
  welcome: { x: 85, y: 61, step: 7 },
  care: { x: 89, y: 95, step: -7 },
  paid: { x: 11, y: 95, step: -7 },
  run: { x: 15, y: 61, step: 7 },
};

// Organic, slightly different shapes so the domains read as places, not cards.
const SHAPES: Record<JourneyStageId, string> = {
  found: "46% 54% 50% 50% / 44% 46% 54% 56%",
  welcome: "52% 48% 44% 56% / 50% 56% 44% 50%",
  care: "48% 52% 56% 44% / 54% 48% 52% 46%",
  paid: "54% 46% 48% 52% / 46% 52% 48% 54%",
  run: "50% 50% 54% 46% / 52% 44% 56% 48%",
};

const ASPECT = 0.74; // height / width of the composition

export interface ConstellationProps {
  map: PracticeMap;
  colors: Record<string, string>;
  displayMap: Map<string, ArchitectProductDisplay>;
  diff?: MapDiff | null;
  leaving?: MapLane[];
  /** Before anything is chosen: the practice's shape, waiting for products. */
  empty?: boolean;
  foundationPrice?: string | null;
  /** One line of what the practice adds up to, shown under the foundation on a phone. */
  summary?: string | null;
  selectedDomain?: JourneyStageId | null;
  selectedProduct?: string | null;
  onSelectDomain: (id: JourneyStageId) => void;
  onSelectProduct: (slug: string) => void;
  onChangeFoundation?: () => void;
}

const isCarried = (s: MapStation) => s.state === "supported" || s.state === "partial";

export function PracticeConstellation(props: ConstellationProps) {
  return (
    <>
      <div className="hidden md:block">
        <Spatial {...props} />
      </div>
      <div className="md:hidden">
        <Spine {...props} />
      </div>
    </>
  );
}

function useComposition(map: PracticeMap) {
  return useMemo(() => {
    const foundation = map.lanes[0]?.role === "foundation" ? map.lanes[0] : null;
    const specialists = map.lanes.filter((l) => l !== foundation);
    const stageOf = new Map(map.stations.map((s) => [s.objectId, s.stageId]));
    // Each specialist sits by the domain where it carries most.
    const home = new Map<string, JourneyStageId>();
    for (const l of specialists) {
      const tally = new Map<JourneyStageId, number>();
      for (const id of l.carries) tally.set(stageOf.get(id)!, (tally.get(stageOf.get(id)!) ?? 0) + 1);
      const best = [...tally].sort((a, b) => b[1] - a[1])[0];
      if (best) home.set(l.slug, best[0]);
    }
    const carriedIn = (lane: MapLane, stage: JourneyStageId) => lane.carries.filter((id) => stageOf.get(id) === stage).length;
    return { foundation, specialists, home, carriedIn };
  }, [map]);
}

const CHANGE_MARK: Record<string, { text: string; tone: string }> = {
  gained: { text: "now carried", tone: "text-positive-700" },
  lost: { text: "would open", tone: "text-negative-700" },
  thinner: { text: "partly now", tone: "text-caution-800" },
  deeper: { text: "fuller now", tone: "text-positive-700" },
  appears: { text: "new here", tone: "text-accent-700" },
};

function OutcomeMark({ s, color }: { s: MapStation; color?: string }) {
  const c = color ?? "var(--color-label-primary)";
  if (s.state === "supported") return <span aria-hidden className="mt-[5px] h-2 w-2 shrink-0 rounded-full" style={{ background: c }} />;
  if (s.state === "partial")
    return <span aria-hidden className="mt-[5px] h-2 w-2 shrink-0 rounded-full" style={{ boxShadow: `inset 0 0 0 1.5px ${c}`, backgroundImage: `linear-gradient(90deg, ${c} 50%, transparent 50%)` }} />;
  if (s.state === "open") return <span aria-hidden className="mt-[5px] h-2 w-2 shrink-0 rounded-full border-[1.5px] border-dashed border-negative-600" />;
  return <span aria-hidden className="mt-[8px] h-[1.5px] w-2 shrink-0 bg-label-quaternary" />;
}

function stateWord(s: MapStation): string {
  return { supported: "carried", partial: "partly carried", open: "open", elsewhere: "handled outside software", "not-needed": "not needed", external: "arranged with an insurer" }[s.state];
}

// ============================================================================
// DESKTOP / TABLET
// ============================================================================

function Spatial({ map, colors, displayMap, diff, leaving = [], empty, foundationPrice, selectedDomain, selectedProduct, onSelectDomain, onSelectProduct, onChangeFoundation }: ConstellationProps) {
  const { foundation, specialists, home, carriedIn } = useComposition(map);
  const [hover, setHover] = useState<string | null>(null);
  const focus = hover ?? selectedProduct ?? null;
  const fColor = foundation ? (colors[foundation.slug] ?? "#2F4C59") : "#A3A69F";
  const stages = map.stages;

  // Satellite positions: a fixed berth beside each domain, on the outside of
  // the composition, stacked if several specialists serve the same domain.
  const satellites = specialists.map((lane) => {
    const stage = home.get(lane.slug) ?? "run";
    const siblings = specialists.filter((l) => (home.get(l.slug) ?? "run") === stage);
    const k = siblings.indexOf(lane);
    const berth = BERTH[stage];
    return { lane, stage, x: berth.x, y: berth.y + k * berth.step };
  });

  const tied = (slug: string) => !focus || focus === slug;

  return (
    <div className="relative mx-auto w-full max-w-[56rem]" style={{ aspectRatio: `${1 / ASPECT}` }}>
      {/* Ground: a soft field that gives the practice a centre of gravity */}
      <div aria-hidden className="absolute inset-[6%] rounded-full" style={{ background: "radial-gradient(closest-side, rgba(214,196,168,0.32), rgba(214,196,168,0.12) 60%, transparent)" }} />
      <svg aria-hidden viewBox={`0 0 100 ${100 * ASPECT}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <ellipse cx="50" cy={50 * ASPECT} rx="36" ry={34 * ASPECT} fill="none" stroke="rgba(120,104,76,0.16)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {foundation &&
          stages.map((st) => {
            const n = carriedIn(foundation, st.id);
            if (!n) return null;
            const d = DOMAIN[st.id];
            const partial = st.stations.every((s) => foundation.cells[s.objectId] !== "full");
            return (
              <line
                key={`${foundation.slug}-${st.id}`}
                x1="50"
                y1={50 * ASPECT}
                x2={d.x}
                y2={d.y * ASPECT}
                stroke={fColor}
                strokeOpacity={tied(foundation.slug) ? 0.75 : 0.15}
                strokeWidth={2 + n * 2.2}
                strokeDasharray={partial ? "6 6" : undefined}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="transition-all duration-500 motion-safe:animate-[fadeIn_500ms_ease-out]"
              />
            );
          })}
        {satellites.map(({ lane, x, y }) =>
          stages
            .filter((st) => carriedIn(lane, st.id) > 0)
            .map((st) => (
              <line
                key={`${lane.slug}-${st.id}`}
                x1={x}
                y1={y * ASPECT}
                x2={DOMAIN[st.id].x}
                y2={DOMAIN[st.id].y * ASPECT}
                stroke={colors[lane.slug] ?? "#4F5D66"}
                strokeOpacity={tied(lane.slug) ? 0.7 : 0.12}
                strokeWidth={2 + carriedIn(lane, st.id) * 1.6}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="transition-all duration-500"
              />
            ))
        )}
      </svg>

      {/* Domains */}
      {stages.map((st) => {
        const d = DOMAIN[st.id];
        const Icon = d.icon;
        const open = st.stations.filter((s) => s.state === "open").length;
        const carried = st.stations.filter(isCarried).length;
        const changes = diff ? st.stations.map((s) => diff.stations[s.objectId]).filter((c) => c && CHANGE_MARK[c]) : [];
        const lost = changes.filter((c) => c === "lost").length;
        const active = selectedDomain === st.id;
        return (
          <button
            key={st.id}
            type="button"
            onClick={() => onSelectDomain(st.id)}
            aria-pressed={active}
            aria-label={`${st.name}: ${carried} of ${st.stations.length} carried${open ? `, ${open} open` : ""}. ${st.stations.map((s) => `${s.name} ${stateWord(s)}`).join("; ")}`}
            className={`group absolute flex w-[25%] -translate-x-1/2 -translate-y-1/2 flex-col items-center border bg-[#FFFDF9]/95 px-4 pb-4 pt-3.5 text-center shadow-[0_18px_40px_-18px_rgba(74,67,54,0.35)] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-[calc(50%+3px)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent ${
              active ? "border-label-primary" : lost ? "border-negative-300" : open ? "border-dashed border-caution-400" : "border-[rgba(120,104,76,0.18)]"
            }`}
            style={{ left: `${d.x}%`, top: `${d.y}%`, borderRadius: SHAPES[st.id] } as CSSProperties}
          >
            <Icon aria-hidden className="h-5 w-5 text-[#8A6326]" strokeWidth={1.5} />
            <span className="mt-1 font-display text-[21px] leading-tight text-label-primary lg:text-[23px]">{st.name}</span>
            <span className="mt-2 flex flex-col items-start gap-0.5 text-left">
              {st.stations.slice(0, 6).map((s) => {
                const ch = diff?.stations[s.objectId];
                const mark = ch ? CHANGE_MARK[ch] : undefined;
                return (
                  <span key={s.objectId} className="flex items-start gap-1.5 text-[12.5px] leading-snug text-label-secondary">
                    <OutcomeMark s={s} color={s.carriers[0] ? colors[s.carriers[0]] : undefined} />
                    <span>
                      {s.name}
                      {mark && <span className={`ml-1 font-medium ${mark.tone}`}>· {mark.text}</span>}
                    </span>
                  </span>
                );
              })}
            </span>
            {!empty && open > 0 && !diff && <span className="mt-2 text-[12px] font-medium text-negative-700">{open} open</span>}
          </button>
        );
      })}

      {/* The foundation */}
      <div
        className="absolute left-1/2 top-1/2 flex w-[27%] -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-full text-center"
        style={{ aspectRatio: "1" }}
      >
        <div
          className={`relative flex h-full w-full flex-col items-center justify-center rounded-full border p-5 transition-colors duration-500 ${foundation ? "" : "border-dashed border-label-quaternary"}`}
          style={
            foundation
              ? { background: `radial-gradient(circle at 35% 30%, #FFFDF9, #F6EFE4 70%)`, borderColor: fColor, boxShadow: `0 0 0 6px ${fColor}14, 0 30px 60px -30px rgba(74,67,54,0.55)` }
              : { background: "rgba(255,253,249,0.7)" }
          }
        >
          {foundation ? (
            <button
              type="button"
              onClick={() => onSelectProduct(foundation.slug)}
              onMouseEnter={() => setHover(foundation.slug)}
              onMouseLeave={() => setHover(null)}
              aria-label={`${foundation.name}, the foundation: carries ${foundation.carries.length} of ${map.counts.stations}. Inspect`}
              className="flex flex-col items-center rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            >
              <span className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-label-tertiary">
                {diff?.lanesAdded.includes(foundation.slug) ? "New foundation" : "Foundation"}
              </span>
              <span className="mt-2">
                <LaneMark name={foundation.name} color={fColor} large />
              </span>
              <span className="mt-2 font-display text-[24px] leading-tight text-label-primary lg:text-[28px]">{foundation.name}</span>
              <span className="mt-1 text-[13px] text-label-secondary">
                carries {foundation.carries.length} of {map.counts.stations}
                {foundationPrice ? ` · ${foundationPrice}` : ""}
              </span>
            </button>
          ) : (
            <span className="px-2">
              <span className="block font-display text-[22px] leading-tight text-label-primary">{empty ? "Your practice" : "No foundation"}</span>
              <span className="mt-1 block text-[13px] leading-snug text-label-secondary">
                {empty ? "Its foundation will sit here, with everything it carries." : "No single product carries three or more parts of this practice."}
              </span>
            </span>
          )}
          {foundation && onChangeFoundation && !diff && (
            <button type="button" onClick={onChangeFoundation} className="mt-3 rounded-full border border-separator bg-surface/80 px-3 py-1 text-[12px] font-medium text-label-primary hover:bg-surface">
              Try another foundation
            </button>
          )}
        </div>
      </div>

      {/* Specialists */}
      {satellites.map(({ lane, x, y }) => {
        const joining = diff?.lanesAdded.includes(lane.slug);
        const color = colors[lane.slug] ?? "#4F5D66";
        return (
          <button
            key={lane.slug}
            type="button"
            onClick={() => onSelectProduct(lane.slug)}
            onMouseEnter={() => setHover(lane.slug)}
            onMouseLeave={() => setHover(null)}
            aria-label={`${lane.name}, a specialist: carries ${lane.carries.map((id) => map.stations.find((s) => s.objectId === id)?.name).join(", ")}${joining ? ". Joins in this version" : ""}. Inspect`}
            className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full border bg-surface py-1 pl-1 pr-3 shadow-[0_10px_24px_-12px_rgba(74,67,54,0.45)] transition-[transform,opacity] duration-500 hover:scale-[1.04] motion-safe:animate-[scaleIn_400ms_ease-out] ${selectedProduct === lane.slug ? "border-label-primary" : "border-separator"}`}
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <LaneMark name={lane.name} color={color} />
            <span className="text-left leading-tight">
              <span className="block whitespace-nowrap text-[13px] font-semibold text-label-primary">{lane.name}</span>
              <span className={`block whitespace-nowrap text-[11px] ${joining ? "font-medium text-positive-700" : "text-label-secondary"}`}>
                {joining ? "Joins" : (displayMap.get(lane.slug)?.categoryLabel ?? "Specialist")}
              </span>
            </span>
          </button>
        );
      })}

      {/* Leaving, in a preview */}
      {leaving.length > 0 && (
        <div className="absolute left-0 top-0 rounded-2xl border border-dashed border-separator bg-surface/80 px-3 py-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-label-tertiary">Leaves</p>
          <ul className="mt-1 space-y-1">
            {leaving.map((l) => (
              <li key={l.slug} className="flex items-center gap-2 text-[13px] text-label-secondary">
                <LaneMark name={l.name} color="#6F746E" />
                <span className="line-through">{l.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// PHONE
// ============================================================================

function Spine({ map, colors, displayMap, diff, leaving = [], empty, foundationPrice, summary, selectedDomain, onSelectDomain, onSelectProduct, onChangeFoundation }: ConstellationProps) {
  const { foundation, specialists, home, carriedIn } = useComposition(map);
  const fColor = foundation ? (colors[foundation.slug] ?? "#2F4C59") : "#A3A69F";
  return (
    <div>
      <div
        className="relative mx-auto flex w-full flex-col items-center rounded-[2rem] border px-5 py-6 text-center"
        style={foundation ? { background: "radial-gradient(circle at 35% 25%, #FFFDF9, #F6EFE4 75%)", borderColor: fColor } : { borderStyle: "dashed" }}
      >
        {foundation ? (
          <button type="button" onClick={() => onSelectProduct(foundation.slug)} aria-label={`${foundation.name}, the foundation: carries ${foundation.carries.length} of ${map.counts.stations}. Inspect`} className="flex flex-col items-center">
            <span className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-label-tertiary">{diff?.lanesAdded.includes(foundation.slug) ? "New foundation" : "Foundation"}</span>
            <span className="mt-2">
              <LaneMark name={foundation.name} color={fColor} large />
            </span>
            <span className="mt-2 font-display text-[26px] leading-tight text-label-primary">{foundation.name}</span>
            <span className="mt-1 text-[13px] text-label-secondary">
              carries {foundation.carries.length} of {map.counts.stations}
              {foundationPrice ? ` · ${foundationPrice}` : ""}
            </span>
          </button>
        ) : (
          <span className="font-display text-[22px] text-label-primary">{empty ? "Your practice" : "No foundation"}</span>
        )}
        {foundation && onChangeFoundation && !diff && (
          <button type="button" onClick={onChangeFoundation} className="mt-3 rounded-full border border-separator bg-surface px-3 py-1.5 text-[13px] font-medium text-label-primary">
            Try another foundation
          </button>
        )}
      </div>

      {summary && <p className="mt-3 text-center text-[14px] tabular-nums text-label-secondary">{summary}</p>}
      <ol className="relative mt-2 pl-7">
        <span aria-hidden className="absolute bottom-6 left-3 top-0 w-[3px] rounded-full" style={{ background: fColor, opacity: foundation ? 0.6 : 0.25 }} />
        {map.stages.map((st) => {
          const Icon = DOMAIN[st.id].icon;
          const n = foundation ? carriedIn(foundation, st.id) : 0;
          const sats = specialists.filter((l) => home.get(l.slug) === st.id);
          const open = st.stations.filter((s) => s.state === "open").length;
          return (
            <li key={st.id} className="relative mt-3">
              {n > 0 && <span aria-hidden className="absolute -left-4 top-8 h-[3px] w-4 rounded-full" style={{ background: fColor, opacity: 0.6 }} />}
              <button
                type="button"
                onClick={() => onSelectDomain(st.id)}
                aria-pressed={selectedDomain === st.id}
                className={`w-full rounded-[1.75rem] border bg-[#FFFDF9] px-4 py-3.5 text-left shadow-[0_12px_28px_-18px_rgba(74,67,54,0.4)] ${open && !empty ? "border-dashed border-caution-400" : "border-[rgba(120,104,76,0.18)]"}`}
              >
                <span className="flex items-center gap-2">
                  <Icon aria-hidden className="h-4 w-4 text-[#8A6326]" strokeWidth={1.6} />
                  <span className="font-display text-[20px] text-label-primary">{st.name}</span>
                  {!empty && open > 0 && <span className="ml-auto text-[12px] font-medium text-negative-700">{open} open</span>}
                </span>
                <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5">
                  {st.stations.map((s) => {
                    const ch = diff?.stations[s.objectId];
                    const mark = ch ? CHANGE_MARK[ch] : undefined;
                    return (
                      <span key={s.objectId} className="flex items-start gap-1.5 text-[13px] text-label-secondary">
                        <OutcomeMark s={s} color={s.carriers[0] ? colors[s.carriers[0]] : undefined} />
                        {s.name}
                        {mark && <span className={`font-medium ${mark.tone}`}>· {mark.text}</span>}
                      </span>
                    );
                  })}
                </span>
                {sats.length > 0 && (
                  <span className="mt-2.5 flex flex-wrap gap-2">
                    {sats.map((l) => (
                      <span key={l.slug} className="flex items-center gap-1.5 rounded-full border border-separator bg-surface py-0.5 pl-0.5 pr-2.5 text-[12px] font-medium text-label-primary">
                        <LaneMark name={l.name} color={colors[l.slug] ?? "#4F5D66"} />
                        {l.name}
                        {diff?.lanesAdded.includes(l.slug) && <span className="text-positive-700">· joins</span>}
                      </span>
                    ))}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      {leaving.length > 0 && (
        <p className="mt-3 text-[13px] text-label-secondary">
          Leaves: <span className="line-through">{leaving.map((l) => l.name).join(", ")}</span>
        </p>
      )}
      {/* Specialist names in context are enough on a phone; a product opens from its chip via the domain. */}
      <span className="sr-only">{specialists.map((l) => displayMap.get(l.slug)?.name ?? l.name).join(", ")}</span>
    </div>
  );
}
