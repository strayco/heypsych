"use client";

/**
 * Compare complete setups.
 *
 * Every setup shown covers every function the practice still needs and is
 * not beaten on every count by another (the optimizer's Pareto frontier).
 * The clinician says what matters most; that reorders the list and never
 * hides a setup. Selecting one shows exactly what would change against the
 * current tools: software cost (with the products behind it), vendors,
 * coverage, fit, recorded connections and operating profit, from the same
 * engines as the rest of Architect.
 */

import { useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, X } from "lucide-react";
import { profileToFingerprint } from "@/domains/architect/adapters/profile-to-fingerprint";
import {
  assignmentsForSetup,
  bestOn,
  dominates,
  evaluateProductSet,
  neededFunctions,
  optimizeArchitecture,
  rankByPriorities,
  type ArchitectureCandidate,
  type ArchitecturePriorities,
} from "@/domains/architect/engines/architecture-optimizer";
import type { PracticeProject, ToolAssignment } from "@/domains/architect/schemas/practice-project";
import type { ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import { FIT_TIER_LABELS, toFitTier } from "@/domains/architect/services/capability-recommendation-service";
import { explainCostChange } from "@/domains/architect/services/cost-explanation";
import { calculateProjectCost } from "@/domains/architect/services/project-summary-service";
import { deriveWorldState } from "@/domains/architect/world/world-state";
import { trackArchitectEvent } from "@/domains/architect/analytics";
import { computeEconomics, formatDollars } from "@/domains/practice-economics";
import { assumptionsFor, clinicianHeadcount, technologyFromSummary } from "@/domains/practice-economics/bridge";
import { SoftwareWhy } from "./EconomicsPanel";

type PriorityKey = keyof ArchitecturePriorities;

const PRIORITY_CHOICES: { key: PriorityKey; label: string }[] = [
  { key: "cost", label: "Lower cost" },
  { key: "simplicity", label: "Fewer vendors" },
  { key: "coverage", label: "Deeper coverage" },
  { key: "fit", label: "Better fit" },
  { key: "certainty", label: "Known prices" },
];

const signed = (cents: number, suffix = "") => `${cents > 0 ? "+" : cents < 0 ? "−" : ""}${formatDollars(Math.abs(cents))}${suffix}`;

export function SetupComparison({
  open,
  onOpenChange,
  project,
  metadataMap,
  displayMap,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: PracticeProject;
  metadataMap: Map<string, ProductArchitectureMetadata>;
  displayMap: Map<string, ArchitectProductDisplay>;
  onApply: (assignments: ToolAssignment[], label: string) => void;
}) {
  const [emphasis, setEmphasis] = useState<PriorityKey[]>([]);
  const [exclude, setExclude] = useState<string[]>([]);
  const [keepChosen, setKeepChosen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const economics = useMemo(() => assumptionsFor(project), [project]);
  // Every function still to decide, including any left out of this comparison.
  const allFunctions = useMemo(() => neededFunctions(project), [project]);
  const headcount = clinicianHeadcount(economics);
  const fingerprint = useMemo(() => profileToFingerprint({ ...project.profile, providerCount: headcount }), [project.profile, headcount]);
  const products = useMemo(
    () => [...metadataMap.entries()].map(([slug, metadata]) => ({ metadata, name: displayMap.get(slug)?.name ?? slug, tagline: displayMap.get(slug)?.tagline })),
    [metadataMap, displayMap]
  );
  const currentSlugs = useMemo(() => [...new Set(project.assignments.map((a) => a.productSlug))], [project.assignments]);
  const chosenByClinician = useMemo(
    () => [...new Set(project.assignments.filter((a) => !a.suggested).map((a) => a.productSlug))],
    [project.assignments]
  );

  const result = useMemo(
    () =>
      open && products.length > 0
        ? optimizeArchitecture({ project, fingerprint, products, exclude, mustInclude: keepChosen ? chosenByClinician : [] })
        : null,
    [open, project, fingerprint, products, exclude, keepChosen, chosenByClinician]
  );
  const current = useMemo(
    () => (open && currentSlugs.length ? evaluateProductSet({ project, fingerprint, products, exclude }, currentSlugs) : null),
    [open, project, fingerprint, products, exclude, currentSlugs]
  );

  const priorities: ArchitecturePriorities = useMemo(() => {
    const w = (k: PriorityKey) => (emphasis.includes(k) ? 3 : 1);
    return { cost: w("cost"), simplicity: w("simplicity"), coverage: w("coverage"), fit: w("fit"), certainty: w("certainty") };
  }, [emphasis]);
  const ranked = useMemo(() => (result ? rankByPriorities(result.frontier, priorities) : []), [result, priorities]);

  const highlights = useMemo(() => {
    const map = new Map<string, string[]>();
    if (!result) return map;
    const add = (c: ArchitectureCandidate | null, label: string) => c && map.set(c.id, [...(map.get(c.id) ?? []), label]);
    add(bestOn(result.frontier, "knownMonthlyCents"), "Lowest cost");
    add(bestOn(result.frontier, "vendorCount"), "Fewest vendors");
    add(bestOn(result.frontier, "coverageDepth"), "Deepest coverage");
    add(bestOn(result.frontier, "fit"), "Best fit");
    return map;
  }, [result]);

  const selected = ranked.find((c) => c.id === selectedId) ?? ranked[0] ?? null;

  // Current cost and economics, for deltas.
  const currentCost = useMemo(() => calculateProjectCost(project, fingerprint, metadataMap), [project, fingerprint, metadataMap]);
  const currentEconomics = useMemo(() => computeEconomics(economics, technologyFromSummary(currentCost)), [economics, currentCost]);

  const detail = useMemo(() => {
    if (!selected) return null;
    const assignments = assignmentsForSetup(selected, project.updatedAt);
    const candidateProject = { ...project, assignments };
    const cost = calculateProjectCost(candidateProject, fingerprint, metadataMap);
    const econ = computeEconomics(economics, technologyFromSummary(cost));
    const why = explainCostChange(currentCost, cost, { priceCheckedOn: (s) => displayMap.get(s)?.priceVerifiedOn });
    const profitDelta =
      econ.status === "complete" && currentEconomics.status === "complete"
        ? econ.figures.annual.operatingProfitCents - currentEconomics.figures.annual.operatingProfitCents
        : null;
    const currentWorld = deriveWorldState(project);
    const functions = (result?.needed ?? []).map((n) => ({
      name: n.name,
      now: currentWorld.byId.get(n.objectId as never)?.assignments.map((a) => a.productName).join(" + ") || "Open",
      next: selected.products.filter((p) => p.functions.includes(n.name)).map((p) => p.name).join(" + ") || "—",
    }));
    return { assignments, cost, why, profitDelta, functions };
  }, [selected, project, fingerprint, metadataMap, economics, currentCost, currentEconomics, displayMap, result]);

  const currentIsDominated =
    !!current && current.uncovered.length === 0 && ranked.some((c) => dominates(c.objectives, current.objectives));
  const isCurrent = (c: ArchitectureCandidate) => current?.id === c.id;
  const nameOf = (slug: string) => displayMap.get(slug)?.name ?? slug;

  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-canvas sm:inset-6 sm:rounded-2xl sm:border sm:border-separator sm:shadow-card-1"
          aria-describedby="setup-compare-desc"
          onCloseAutoFocus={(event) => {
            // Opened from a plain button, not a Dialog.Trigger: return focus to it.
            const trigger = document.getElementById("compare-setups-trigger");
            if (trigger) {
              event.preventDefault();
              trigger.focus();
            }
          }}
        >
          <div className="flex items-start justify-between gap-4 border-b border-separator px-5 py-4">
            <div>
              <Dialog.Title className="font-display text-[26px] leading-tight tracking-[-0.01em] text-label-primary">Compare complete setups</Dialog.Title>
              <Dialog.Description id="setup-compare-desc" className="mt-1 max-w-3xl text-[14px] text-label-secondary">
                Each setup covers every function below. A setup appears only if no other is at least as good on every count, priced for {headcount}{" "}
                {headcount === 1 ? "clinician" : "clinicians"}.
              </Dialog.Description>
            </div>
            <Dialog.Close className="rounded-lg p-2 text-label-secondary hover:bg-fill-quaternary" aria-label="Close comparison">
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>

          <div className="space-y-3 border-b border-separator px-5 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] text-label-secondary">What matters most:</span>
              {PRIORITY_CHOICES.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={emphasis.includes(p.key)}
                  onClick={() => setEmphasis((e) => toggle(e, p.key))}
                  className={`rounded-full border px-3 py-1 text-[13px] font-medium transition-colors ${
                    emphasis.includes(p.key) ? "border-label-primary bg-label-primary text-white" : "border-separator bg-surface text-label-secondary hover:text-label-primary"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {result && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] text-label-secondary">
                  Functions compared{exclude.length ? ` (${exclude.length} left out)` : ""}:
                </span>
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
                  <label className="ml-auto inline-flex items-center gap-2 text-[13px] text-label-secondary">
                    <input type="checkbox" checked={keepChosen} onChange={(e) => setKeepChosen(e.target.checked)} className="h-4 w-4" />
                    Keep the tools I chose myself
                  </label>
                )}
              </div>
            )}
          </div>

          {/* Phones: one scrolling column. Large screens: list and detail scroll side by side. */}
          <div className="flex-1 overflow-y-auto lg:grid lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:overflow-hidden">
            {/* Setups */}
            <div className="border-b border-separator lg:min-h-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
              {!result || products.length === 0 ? (
                <p className="p-5 text-[14px] text-label-secondary">Loading the catalog…</p>
              ) : ranked.length === 0 ? (
                <p className="p-5 text-[14px] text-label-secondary">
                  No complete setup of five tools or fewer covers these functions with your constraints. Leave a function out of the comparison, or turn off
                  &ldquo;Keep the tools I chose myself&rdquo;.
                </p>
              ) : (
                <ul aria-label="Setups" className="divide-y divide-separator">
                  {ranked.map((c) => {
                    const active = selected?.id === c.id;
                    return (
                      <li key={c.id}>
                        <button
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedId(c.id);
                            // Phones: the detail is below the list, so bring it into view.
                            if (window.matchMedia("(max-width: 1023px)").matches) {
                              requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: "start" }));
                            }
                          }}
                          className={`w-full px-5 py-3.5 text-left transition-colors ${active ? "bg-accent-tint" : "hover:bg-fill-quaternary"}`}
                        >
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="text-[15px] font-semibold text-label-primary">{c.products.map((p) => p.name).join(" + ")}</span>
                            {isCurrent(c) && <span className="rounded bg-fill-quaternary px-1.5 py-0.5 text-[11px] font-medium text-label-secondary">Your current setup</span>}
                            {(highlights.get(c.id) ?? []).map((h) => (
                              <span key={h} className="rounded bg-surface px-1.5 py-0.5 text-[11px] font-medium text-label-secondary ring-1 ring-separator">
                                {h}
                              </span>
                            ))}
                          </span>
                          <span className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-label-secondary tabular-nums">
                            <span>
                              {formatDollars(c.objectives.knownMonthlyCents)}/mo
                              {c.objectives.unpricedCount > 0 && <span className="text-caution-800"> + {c.objectives.unpricedCount} price unknown</span>}
                            </span>
                            <span>{c.objectives.vendorCount} {c.objectives.vendorCount === 1 ? "vendor" : "vendors"}</span>
                            <span>{c.coverage.covered} of {c.coverage.needed} capabilities</span>
                            <span>{FIT_TIER_LABELS[toFitTier(c.objectives.fit)]}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {result && (
                <p className="px-5 py-3 text-[12px] text-label-tertiary">
                  {result.candidates.length} complete setups found, {result.frontier.length} not beaten on every count.
                  {result.truncated && " The search stopped at its limit, so other setups may exist."}
                  {result.uncoverable.length > 0 && ` Nothing in the catalog covers: ${result.uncoverable.map((u) => u.name).join(", ")}.`} Commercial relationships are not
                  an input.
                </p>
              )}
            </div>

            {/* Detail */}
            <div ref={detailRef} className="scroll-mt-2 space-y-4 p-5 lg:min-h-0 lg:overflow-y-auto">
              {currentIsDominated && (
                <p className="rounded-xl bg-caution-tint px-4 py-3 text-[14px] text-caution-900">
                  At least one setup here is as good or better than your current tools on cost, vendors, coverage, fit and known prices.
                </p>
              )}
              {current && current.uncovered.length > 0 && (
                <p className="text-[14px] text-label-secondary">
                  Your current tools leave {current.uncovered.length} {current.uncovered.length === 1 ? "function" : "functions"} open: {current.uncovered.join(", ")}.
                </p>
              )}
              {selected && detail && (
                <>
                  <div>
                    <h3 className="text-[17px] font-semibold text-label-primary">{selected.products.map((p) => p.name).join(" + ")}</h3>
                    <p className="text-[13px] text-label-secondary">{currentSlugs.length ? "Compared with your current tools" : "You have not chosen any tools yet"}</p>
                  </div>
                  <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {[
                      ["Software / month", formatDollars(detail.cost.knownMonthlyCents), currentSlugs.length ? signed(detail.cost.knownMonthlyCents - currentCost.knownMonthlyCents) : undefined],
                      ["Prices unknown", String(selected.objectives.unpricedCount), current ? `${selected.objectives.unpricedCount - current.objectives.unpricedCount >= 0 ? "+" : "−"}${Math.abs(selected.objectives.unpricedCount - current.objectives.unpricedCount)}` : undefined],
                      ["Vendors", String(selected.objectives.vendorCount), current ? `${selected.objectives.vendorCount - current.objectives.vendorCount >= 0 ? "+" : "−"}${Math.abs(selected.objectives.vendorCount - current.objectives.vendorCount)}` : undefined],
                      ["Capabilities covered", `${selected.coverage.covered} of ${selected.coverage.needed}`, current ? `now ${current.coverage.covered}` : undefined],
                      ["Fit", FIT_TIER_LABELS[toFitTier(selected.objectives.fit)], current ? `now ${FIT_TIER_LABELS[toFitTier(current.objectives.fit)].toLowerCase()}` : undefined],
                      ["Operating profit / year", detail.profitDelta === null ? "—" : signed(detail.profitDelta), "from your numbers"],
                    ].map(([label, value, sub]) => (
                      <div key={label} className="rounded-xl border border-separator bg-surface p-3">
                        <dt className="text-[12px] text-label-secondary">{label}</dt>
                        <dd className="mt-0.5 text-[17px] font-semibold tabular-nums text-label-primary">{value}</dd>
                        {sub && <dd className="text-[12px] text-label-tertiary">{sub}</dd>}
                      </div>
                    ))}
                  </dl>

                  {detail.why.lines.length > 0 && <SoftwareWhy why={detail.why} />}

                  <div className="overflow-x-auto rounded-xl border border-separator bg-surface" tabIndex={0} role="region" aria-label="Tools by function">
                    <table className="w-full min-w-[28rem] text-left text-[14px]">
                      <thead>
                        <tr className="border-b border-separator text-[12px] uppercase tracking-wide text-label-tertiary">
                          <th scope="col" className="px-3 py-2 font-medium">Function</th>
                          <th scope="col" className="px-3 py-2 font-medium">Now</th>
                          <th scope="col" className="px-3 py-2 font-medium">This setup</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-separator">
                        {detail.functions.map((f) => (
                          <tr key={f.name}>
                            <th scope="row" className="px-3 py-2 font-medium text-label-primary">{f.name}</th>
                            <td className={`px-3 py-2 ${f.now === "Open" ? "text-negative-700" : "text-label-secondary"}`}>{f.now}</td>
                            <td className={`px-3 py-2 ${f.now !== f.next ? "font-medium text-label-primary" : "text-label-secondary"}`}>{f.next}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {selected.integrations.pairs > 0 && (
                    <div className="text-[13px] text-label-secondary">
                      <p className="font-medium text-label-primary">Connections between these tools</p>
                      <ul className="mt-1 space-y-0.5">
                        {selected.integrations.links.map((l) => (
                          <li key={`${l.a}-${l.b}`}>
                            {nameOf(l.a)} ↔ {nameOf(l.b)}: {l.recorded ? "integration recorded in the catalog" : "no integration recorded (unknown, not confirmed unsupported)"}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {selected.openQuestions > 0 && (
                    <p className="text-[13px] text-label-secondary">
                      {selected.openQuestions} {selected.openQuestions === 1 ? "question" : "questions"} to settle with these vendors before you sign. Each tool&apos;s inspector lists them.
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      disabled={isCurrent(selected)}
                      onClick={() => {
                        trackArchitectEvent("architect_setup_applied", { productsCount: selected.objectives.vendorCount, recommendationPosition: ranked.indexOf(selected) + 1 });
                        onApply(detail.assignments, selected.products.map((p) => p.name).join(" + "));
                      }}
                      className="inline-flex min-h-11 items-center rounded-full bg-label-primary px-5 text-[15px] font-medium text-white hover:bg-accent disabled:opacity-40"
                    >
                      {isCurrent(selected) ? "This is your current setup" : "Use this setup"}
                    </button>
                    <span className="text-[12px] text-label-tertiary">Replaces your tool choices. You can undo it.</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
