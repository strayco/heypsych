"use client";

/**
 * Setups: the practice seen as complete tool setups.
 *
 * Renders the architecture decision artifact (src/domains/decision) and
 * nothing else: every number, label, trade-off and unknown comes from it.
 * Controls change the decision's inputs (priorities, functions compared,
 * constraints); the artifact is rebuilt and the view follows.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { gapIdFor } from "@/domains/intelligence/ids";
import { reportGapsSeen } from "@/domains/intelligence/client";
import { GAP_SIGNALS_ENABLED } from "@/lib/config/launch";
import { Check } from "lucide-react";
import { neededFunctions, type ArchitecturePriorities } from "@/domains/architect/engines/architecture-optimizer";
import { fitFloorText } from "@/domains/architect/engines/architecture-optimizer";
import type { PracticeProject, ToolAssignment } from "@/domains/architect/schemas/practice-project";
import type { ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import { trackArchitectEvent } from "@/domains/architect/analytics";
import { buildArchitectureDecision, type ArchitectureDecision, type DecisionAlternative } from "@/domains/decision/architecture-decision";
import { formatDollars } from "@/domains/practice-economics";
import { SoftwareWhy } from "./EconomicsPanel";

type PriorityKey = keyof ArchitecturePriorities | "stability";

const PRIORITY_CHOICES: { key: PriorityKey; label: string }[] = [
  { key: "cost", label: "Lower cost" },
  { key: "simplicity", label: "Fewer vendors" },
  { key: "coverage", label: "Deeper coverage" },
  { key: "fit", label: "Better fit" },
  { key: "certainty", label: "Known prices" },
  { key: "stability", label: "Fewer changes" },
];

const VISIBLE = 8;


export function SetupsPerspective({
  project,
  metadataMap,
  displayMap,
  catalogVersion,
  onApply,
  onSave,
}: {
  project: PracticeProject;
  metadataMap: Map<string, ProductArchitectureMetadata>;
  displayMap: Map<string, ArchitectProductDisplay>;
  catalogVersion: string;
  onApply: (assignments: ToolAssignment[], label: string) => void;
  /** Present when the clinician can save scenarios; receives the decision. */
  onSave?: (decision: ArchitectureDecision, name: string) => void;
}) {
  const [emphasis, setEmphasis] = useState<PriorityKey[]>([]);
  const [exclude, setExclude] = useState<string[]>([]);
  const [keepChosen, setKeepChosen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const detailRef = useRef<HTMLDivElement>(null);

  const allFunctions = useMemo(() => neededFunctions(project), [project]);
  const chosenByClinician = useMemo(
    () => [...new Set(project.assignments.filter((a) => !a.suggested).map((a) => a.productSlug))],
    [project.assignments]
  );

  const decision = useMemo(() => {
    if (metadataMap.size === 0) return null;
    const w = (k: PriorityKey) => (emphasis.includes(k) ? 3 : 1);
    return buildArchitectureDecision({
      project,
      metadataMap,
      displayMap,
      catalogVersion,
      now: project.updatedAt,
      priorities: { cost: w("cost"), simplicity: w("simplicity"), coverage: w("coverage"), fit: w("fit"), certainty: w("certainty") },
      stability: emphasis.includes("stability") ? 3 : 0,
      exclude,
      mustInclude: keepChosen ? chosenByClinician : [],
      selectedId,
    });
  }, [project, metadataMap, displayMap, catalogVersion, emphasis, exclude, keepChosen, chosenByClinician, selectedId]);

  // Tell the foundry which knowledge gaps limited this comparison: catalog
  // identifiers only (product slugs), never anything about the practice.
  useEffect(() => {
    if (!decision || !GAP_SIGNALS_ENABLED) return;
    const ids = new Set<string>();
    for (const a of decision.alternatives.slice(0, VISIBLE)) {
      for (const p of a.products) if (p.monthlyCents === null) ids.add(gapIdFor.price(p.slug, p.requiresQuote));
    }
    for (const l of decision.selected?.links ?? []) if (!l.recorded) ids.add(gapIdFor.integration(l.a, l.b));
    if (ids.size) reportGapsSeen([...ids].slice(0, 20));
  }, [decision]);

  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  const nameOf = (slug: string) => displayMap.get(slug)?.name ?? slug;

  if (!decision) {
    return <p className="mx-auto max-w-[1600px] px-5 py-6 text-[14px] text-label-secondary">Loading the catalog…</p>;
  }

  const alternatives = showAll ? decision.alternatives : decision.alternatives.slice(0, VISIBLE);
  const selected = decision.alternatives.find((a) => a.id === decision.selected?.id) ?? null;
  const current = decision.current;

  return (
    <div className="mx-auto w-full max-w-[1600px] px-2 py-4 sm:px-5">
      <div className="mb-4">
        <h2 className="font-display text-[28px] leading-tight tracking-[-0.01em] text-label-primary">Complete setups</h2>
        <p className="mt-1 max-w-3xl text-[15px] text-label-secondary">
          Every setup covers every function below. One is shown only if no other is at least as good on every count. {decision.search.claim}
        </p>
      </div>

      <div className="mb-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="What matters most">
          <span className="text-[13px] text-label-secondary">What matters most:</span>
          {PRIORITY_CHOICES.filter((p) => p.key !== "stability" || project.assignments.length > 0).map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={emphasis.includes(p.key)}
              onClick={() => setEmphasis((e) => toggle(e, p.key))}
              className={`rounded-full border px-3 py-1 text-[13px] font-medium ${
                emphasis.includes(p.key) ? "border-label-primary bg-label-primary text-white" : "border-separator bg-surface text-label-secondary hover:text-label-primary"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Functions compared">
          <span className="text-[13px] text-label-secondary">Functions compared{exclude.length ? ` (${exclude.length} left out)` : ""}:</span>
          {allFunctions.map((f) => {
            const included = !exclude.includes(f.objectId);
            return (
              <button
                key={f.objectId}
                type="button"
                aria-pressed={included}
                onClick={() => setExclude((e) => toggle(e, f.objectId))}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[12px] ${
                  included ? "border-separator bg-surface text-label-primary" : "border-dashed border-separator text-label-tertiary line-through"
                }`}
              >
                {included && <Check aria-hidden className="h-3 w-3" />}
                {f.name}
              </button>
            );
          })}
          {chosenByClinician.length > 0 && (
            <label className="inline-flex items-center gap-2 text-[13px] text-label-secondary sm:ml-auto">
              <input type="checkbox" checked={keepChosen} onChange={(e) => setKeepChosen(e.target.checked)} className="h-4 w-4" />
              Keep the tools I chose myself
            </label>
          )}
        </div>
      </div>

      {current?.beatenOnEveryCount && (
        <p className="mb-4 text-[14px] text-caution-900">
          At least one setup below is as good as your current tools on every count and better on one.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
        <div>
          {decision.alternatives.length === 0 ? (
            <p className="text-[14px] text-label-secondary">
              {decision.search.outcome === "nothing-to-cover"
                ? decision.search.claim
                : "No complete setup fits these constraints. Leave a function out of the comparison, or stop keeping your chosen tools."}
            </p>
          ) : (
            <ol aria-label="Setups, ranked by what matters most" className="divide-y divide-separator border-y border-separator">
              {alternatives.map((a) => (
                <AlternativeRow
                  key={a.id}
                  alt={a}
                  active={selected?.id === a.id}
                  onSelect={() => {
                    setSelectedId(a.id);
                    if (window.matchMedia("(max-width: 1023px)").matches) {
                      requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: "start" }));
                    }
                  }}
                />
              ))}
            </ol>
          )}
          {decision.alternatives.length > VISIBLE && (
            <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-2 text-[13px] font-medium text-label-primary underline underline-offset-2">
              {showAll ? "Show the top setups only" : `Show all ${decision.alternatives.length} setups`}
            </button>
          )}
          <p className="mt-3 text-[12px] text-label-tertiary">
            {decision.search.setupsFound.toLocaleString("en-US")} complete setups evaluated; {decision.search.frontierSize} are not beaten on every count.
            {decision.functions.uncoverable.length > 0 && ` Nothing in the catalog covers: ${decision.functions.uncoverable.map((u) => u.name).join(", ")}.`} Commercial relationships are
            not an input.
          </p>
        </div>

        <div ref={detailRef} className="scroll-mt-32 space-y-4 lg:sticky lg:top-36">
          {current && current.uncovered.length > 0 && (
            <p className="text-[14px] text-label-secondary">
              Your current tools leave {current.uncovered.length === 1 ? "1 function" : `${current.uncovered.length} functions`} open: {current.uncovered.join(", ")}.
            </p>
          )}
          {selected && decision.selected && (
            <>
              <div>
                <h3 className="text-[18px] font-semibold text-label-primary">{selected.products.map((p) => p.name).join(" + ")}</h3>
                <p className="text-[13px] text-label-secondary">{current ? "Against your current tools" : "You have not chosen any tools yet"}</p>
              </div>
              {selected.tradeoffs.length > 0 ? (
                <ul className="space-y-1 text-[15px] text-label-primary">
                  {selected.tradeoffs.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              ) : current && selected.isCurrent ? (
                <p className="text-[15px] text-label-primary">This is your current setup.</p>
              ) : null}
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 border-y border-separator py-3 text-[14px] sm:grid-cols-3">
                {[
                  ["Software", `${formatDollars(selected.objectives.knownMonthlyCents)}/mo${selected.objectives.unpricedCount ? ` + ${selected.objectives.unpricedCount} unpriced` : ""}`],
                  ["Vendors", String(selected.objectives.vendorCount)],
                  ["Fully covered", `${selected.coverage.full} of ${selected.coverage.needed}`],
                  ["Fit", fitFloorText(selected.objectives.fitFloor)],
                  ["Operating profit", selected.operatingProfitCents === null ? "—" : `${formatDollars(selected.operatingProfitCents)}/yr`],
                  ["Changes to your tools", String(selected.changesFromCurrent)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[12px] text-label-tertiary">{k}</dt>
                    <dd className="font-semibold tabular-nums text-label-primary">{v}</dd>
                  </div>
                ))}
              </dl>

              {decision.selected.costChange.lines.length > 0 && <SoftwareWhy why={decision.selected.costChange} />}

              <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Tools by function">
                <table className="w-full min-w-[26rem] text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-separator text-[12px] text-label-tertiary">
                      <th scope="col" className="py-1.5 pr-3 font-medium">Function</th>
                      <th scope="col" className="py-1.5 pr-3 font-medium">Now</th>
                      <th scope="col" className="py-1.5 font-medium">This setup</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-separator">
                    {decision.selected.functions.map((f) => (
                      <tr key={f.name}>
                        <th scope="row" className="py-1.5 pr-3 font-normal text-label-secondary">{f.name}</th>
                        <td className={`py-1.5 pr-3 ${f.now === "Open" ? "text-negative-700" : "text-label-secondary"}`}>{f.now}</td>
                        <td className={`py-1.5 ${f.now !== f.next ? "font-medium text-label-primary" : "text-label-secondary"}`}>{f.next}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {decision.selected.links.length > 0 && (
                <div className="text-[13px] text-label-secondary">
                  <p className="font-medium text-label-primary">Connections between these tools</p>
                  <ul className="mt-1 space-y-0.5">
                    {decision.selected.links.map((l) => (
                      <li key={`${l.a}-${l.b}`}>
                        {nameOf(l.a)} ↔ {nameOf(l.b)}: {l.recorded ? "integration recorded in the catalog" : "no integration recorded (unknown, not confirmed unsupported)"}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={selected.isCurrent}
                  onClick={() => {
                    trackArchitectEvent("architect_setup_applied", { productsCount: selected.objectives.vendorCount, recommendationPosition: selected.rank });
                    onApply(decision.selected!.assignments, selected.products.map((p) => p.name).join(" + "));
                  }}
                  className="inline-flex min-h-11 items-center rounded-full bg-label-primary px-5 text-[15px] font-medium text-white hover:bg-accent disabled:opacity-40"
                >
                  {selected.isCurrent ? "This is your current setup" : "Use this setup"}
                </button>
                {onSave && (
                  <button
                    type="button"
                    onClick={() => onSave(decision, selected.products.map((p) => p.name).join(" + "))}
                    className="inline-flex min-h-11 items-center rounded-full border border-separator bg-surface px-5 text-[15px] font-medium text-label-primary hover:bg-fill-quaternary"
                  >
                    Save as scenario
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function AlternativeRow({ alt, active, onSelect }: { alt: DecisionAlternative; active: boolean; onSelect: () => void }) {
  return (
    <li>
      <button type="button" aria-pressed={active} onClick={onSelect} className={`w-full px-3 py-3 text-left ${active ? "bg-accent-tint" : "hover:bg-fill-quaternary"}`}>
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-[15px] font-semibold text-label-primary">{alt.products.map((p) => p.name).join(" + ")}</span>
          {alt.isCurrent && <span className="text-[12px] font-medium text-label-secondary">· your current setup</span>}
          {alt.labels.length > 0 && <span className="text-[12px] text-label-secondary">· {alt.labels.join(", ")}</span>}
        </span>
        <span className="mt-0.5 flex flex-wrap gap-x-4 text-[13px] tabular-nums text-label-secondary">
          <span>
            {formatDollars(alt.objectives.knownMonthlyCents)}/mo
            {alt.objectives.unpricedCount > 0 && <span className="text-caution-800"> + {alt.objectives.unpricedCount} unpriced</span>}
          </span>
          <span>{alt.objectives.vendorCount === 1 ? "1 vendor" : `${alt.objectives.vendorCount} vendors`}</span>
          <span>{alt.coverage.full} of {alt.coverage.needed} fully covered</span>
          <span>{fitFloorText(alt.objectives.fitFloor)}</span>
          {alt.operatingProfitCents !== null && <span>{formatDollars(alt.operatingProfitCents)}/yr profit</span>}
        </span>
      </button>
    </li>
  );
}
