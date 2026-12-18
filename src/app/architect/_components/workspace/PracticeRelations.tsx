"use client";

/**
 * What connects the stages of the practice, drawn in the stages' own
 * columns: each tool as one band across the stages it carries (a platform
 * running Intake to Payment is one band, a directory one dot), the people
 * who do the work where they do it, and the money where it arises: fees
 * collected in Payment, marketing in Access, rent and cover in Operations,
 * software on the tools that cost it. While a change is previewed, a tool
 * that joins is marked, one that leaves stays as a dashed outline, and a
 * figure that moves shows what it is now.
 *
 * Every value is the engines' own (practice map, cost engine, economics
 * engine); placing each line in the stage it belongs to is the only thing
 * this component decides.
 */

import { formatDollars, formatSessions, type EconomicsAssumptions, type EconomicsFigures } from "@/domains/practice-economics";
import type { JourneyStageId, PracticeMap } from "@/domains/architect/world/practice-map";
import type { ProjectCostSummary } from "@/domains/architect/services/project-summary-service";
import { ProductMonogram } from "@/components/catalog/ProductChip";

/** Where each of the engine's expense lines arises. Software is on the tools. */
function stageOfExpense(id: string): JourneyStageId | null {
  if (id === "technology") return null;
  if (id === "marketing") return "found";
  if (id.startsWith("pay:")) return "care";
  if (id === "billing-service" || id === "card-processing") return "paid";
  return "run";
}

interface Line {
  label: string;
  cents: number;
  sign: "in" | "out";
  was?: number;
}

function moneyLines(f: EconomicsFigures, ghost: EconomicsFigures | null): Record<JourneyStageId, Line[]> {
  const out: Record<JourneyStageId, Line[]> = { found: [], welcome: [], care: [], paid: [], run: [] };
  const ghostExpense = (id: string) => ghost?.annual.expenses.find((e) => e.id === id)?.annualCents ?? 0;
  if (f.annual.lateFeeCents > 0 || (ghost?.annual.lateFeeCents ?? 0) > 0) out.welcome.push({ label: "Late-cancellation fees", cents: f.annual.lateFeeCents, sign: "in", was: ghost?.annual.lateFeeCents });
  out.paid.push({ label: "Collected", cents: f.annual.collectedCents, sign: "in", was: ghost?.annual.collectedCents });
  const ids = new Set([...f.annual.expenses.map((e) => e.id), ...(ghost?.annual.expenses.map((e) => e.id) ?? [])]);
  for (const id of ids) {
    const stage = stageOfExpense(id);
    if (!stage) continue;
    const e = f.annual.expenses.find((x) => x.id === id) ?? ghost?.annual.expenses.find((x) => x.id === id);
    if (!e) continue;
    out[stage].push({ label: e.label, cents: f.annual.expenses.find((x) => x.id === id)?.annualCents ?? 0, sign: "out", was: ghost ? ghostExpense(id) : undefined });
  }
  return out;
}

const money = (l: Line) => `${l.sign === "in" ? "+" : "−"}${formatDollars(l.cents)}`;

export function PracticeRelations({
  map,
  before,
  cost,
  figures,
  ghost,
  assumptions,
  withheld,
  onTool,
  onStage,
  onMoney,
}: {
  map: PracticeMap;
  /** The practice as it is, while a change is previewed: what leaves is drawn from it. */
  before: PracticeMap | null;
  cost: ProjectCostSummary;
  figures: EconomicsFigures | null;
  ghost: EconomicsFigures | null;
  assumptions: EconomicsAssumptions;
  withheld: boolean;
  onTool: (slug: string) => void;
  onStage: (id: JourneyStageId) => void;
  onMoney: () => void;
}) {
  const stageIds = map.stages.map((s) => s.id);
  const col = (id: JourneyStageId) => stageIds.indexOf(id) + 1;
  const stageOfStation = new Map(map.stations.map((s) => [s.objectId, s.stageId]));
  const beforeStageOf = new Map((before?.stations ?? []).map((s) => [s.objectId, s.stageId]));
  const lanes = map.lanes.map((l) => ({ lane: l, leaving: false, joining: !!before && !before.lanes.some((b) => b.slug === l.slug) }));
  const leaving = (before?.lanes ?? []).filter((b) => !map.lanes.some((l) => l.slug === b.slug)).map((l) => ({ lane: l, leaving: true, joining: false }));
  const price = (slug: string) => {
    const line = cost.lines.find((l) => l.productSlug === slug);
    if (!line) return "";
    if (line.requiresQuote) return "Quote";
    if (line.monthlyCents === null) return "Price not published";
    return `${line.maxMonthlyCents && line.maxMonthlyCents > line.monthlyCents ? "from " : ""}${formatDollars(line.monthlyCents)}/mo`;
  };
  const lines = figures && !withheld ? moneyLines(figures, ghost) : null;
  const people: Partial<Record<JourneyStageId, string[]>> = {
    care: assumptions.clinicians.map((g) => `${g.pay.kind === "owner" ? (g.count === 1 ? "You" : g.label) : `${g.count} ${g.label.toLowerCase()}`} · ${formatSessions(g.sessionsPerWeek)} sessions a week${g.count > 1 && g.pay.kind !== "owner" ? " each" : ""}`),
    ...(assumptions.fixedMonthly.staff ? { run: [`Administrative staff · ${formatDollars(assumptions.fixedMonthly.staff)} a month`] } : {}),
  };

  return (
    <div className="relative hidden md:block" aria-label="How the stages connect" role="group">
      {/* Each stage's column carries down through its tools, people and money. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-5 gap-x-3 lg:gap-x-4">
        {stageIds.map((id) => (
          <span key={id} className="mx-auto h-full w-px bg-[linear-gradient(to_bottom,var(--hp-separator)_50%,transparent_50%)] bg-[length:1px_6px]" />
        ))}
      </div>
      {/* Tools: one band per tool across the stages it carries. */}
      <p className="mt-6 text-[12.5px] font-semibold text-label-tertiary">The tools that carry each stage</p>
      <ul className="mt-2 grid grid-cols-5 gap-x-3 gap-y-1 lg:gap-x-4">
        {[...lanes, ...leaving].map(({ lane, leaving: gone, joining }) => {
          const stagesOf = (gone ? lane.carries.map((id) => beforeStageOf.get(id)) : lane.carries.map((id) => stageOfStation.get(id))).filter((s): s is JourneyStageId => !!s);
          if (!stagesOf.length) return null;
          const idx = stagesOf.map((s) => col(s)).filter((n) => n > 0);
          if (!idx.length) return null;
          const from = Math.min(...idx);
          const to = Math.max(...idx);
          const carried = new Set(stagesOf);
          return (
            <li key={`${lane.slug}${gone ? "-gone" : ""}`} className="contents">
              <button
                type="button"
                onClick={() => onTool(lane.slug)}
                disabled={gone}
                style={{ gridColumn: `${from} / ${to + 1}` }}
                aria-label={`${lane.name}${gone ? ", leaves with this change" : joining ? ", joins with this change" : ""}: carries ${[...carried].map((s) => map.stages.find((x) => x.id === s)?.name ?? s).join(", ")}${gone ? "" : `; ${price(lane.slug) || "price unknown"}`}`}
                className={`group block rounded-2xl px-2.5 pb-2 pt-1.5 text-left transition-[background-color,box-shadow] duration-300 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50 ${
                  gone ? "cursor-default" : joining ? "bg-sky-50 ring-2 ring-sky-400" : "hover:bg-white hover:ring-1 hover:ring-separator"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <ProductMonogram slug={lane.slug} name={lane.name} size={22} />
                  <span className={`truncate text-[13.5px] font-semibold ${gone ? "text-label-tertiary line-through" : "text-label-primary"}`}>{lane.name}</span>
                  {!gone && <span className="shrink-0 text-[12.5px] tabular-nums text-label-secondary">{price(lane.slug)}</span>}
                  {joining && <span className="shrink-0 rounded-full bg-sky-600 px-1.5 py-0.5 text-[11px] font-semibold text-white">New</span>}
                  {gone && <span className="shrink-0 text-[11.5px] font-medium text-label-tertiary">Leaves</span>}
                </span>
                {/* The stages it carries, as dots on one rail: a stage it passes over stays open. */}
                <span aria-hidden className="relative mt-1.5 grid h-3 items-center" style={{ gridTemplateColumns: `repeat(${to - from + 1}, minmax(0, 1fr))` }}>
                  {to > from && <span className={`absolute top-1/2 h-0.5 -translate-y-1/2 ${gone ? "border-t-2 border-dashed border-stone-300 bg-transparent" : joining ? "bg-sky-300" : "bg-evergreen-200"}`} style={{ left: `${50 / (to - from + 1)}%`, right: `${50 / (to - from + 1)}%` }} />}
                  {Array.from({ length: to - from + 1 }, (_, k) => {
                    const sid = stageIds[from - 1 + k] as JourneyStageId;
                    return (
                      <span key={sid} className="relative flex justify-center">
                        <span className={`h-3 w-3 rounded-full ring-2 ring-canvas ${carried.has(sid) ? (gone ? "bg-stone-400" : joining ? "bg-sky-500" : "bg-evergreen-600") : "bg-canvas ring-1 ring-label-quaternary"}`} />
                      </span>
                    );
                  })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* People: who does the work, where. */}
      <p className="mt-5 text-[12.5px] font-semibold text-label-tertiary">Who does the work</p>
      <div className="mt-2 grid grid-cols-5 gap-x-3 lg:gap-x-4">
        {stageIds.map((id) => (
          <div key={id} className="min-w-0">
            {(people[id] ?? []).map((p) => (
              <button key={p} type="button" onClick={() => onStage(id)} className="block w-full rounded-lg px-2 py-1 text-left text-[13px] leading-snug text-label-primary hover:bg-white">
                {p}
              </button>
            ))}
          </div>
        ))}
      </div>

      {/* Money: where it comes in and goes out, a year at a full caseload. */}
      {lines && (
        <>
          <p className="mt-5 text-[12.5px] font-semibold text-label-tertiary">Where the money comes in and goes out, a year at a full caseload</p>
          <div className="mt-2 grid grid-cols-5 gap-x-3 lg:gap-x-4">
            {stageIds.map((id) => (
              <ul key={id} className="min-w-0 space-y-0.5">
                {lines[id].map((l) => (
                  <li key={l.label}>
                    <button type="button" onClick={onMoney} className="flex w-full items-baseline justify-between gap-2 rounded-lg px-2 py-1 text-left text-[13px] hover:bg-white">
                      <span className="min-w-0 text-label-secondary">{l.label}</span>
                      <span className={`shrink-0 tabular-nums font-medium ${l.sign === "in" ? "text-evergreen-800" : "text-label-primary"}`}>
                        {money(l)}
                        {l.was !== undefined && Math.abs(l.was - l.cents) >= 100 && <span className="block text-right text-[11.5px] font-normal text-sky-800">{l.was === 0 ? "new" : `now ${l.sign === "in" ? "+" : "−"}${formatDollars(l.was)}`}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ))}
          </div>
          {figures && (
            <p className="mt-2 px-2 text-[13px] text-label-secondary">
              Software, {formatDollars(figures.annual.expenses.find((e) => e.id === "technology")?.annualCents ?? 0)} a year, sits on the tools above. What is left:{" "}
              <button type="button" onClick={onMoney} className="font-semibold text-label-primary underline decoration-separator underline-offset-4 hover:decoration-evergreen-500">
                {formatDollars(figures.annual.operatingProfitCents)} operating profit
              </button>
              {ghost && Math.abs(ghost.annual.operatingProfitCents - figures.annual.operatingProfitCents) >= 100 && <span className="text-sky-800"> (now {formatDollars(ghost.annual.operatingProfitCents)})</span>}, before your own pay and before income and self-employment tax.
            </p>
          )}
        </>
      )}
    </div>
  );
}
