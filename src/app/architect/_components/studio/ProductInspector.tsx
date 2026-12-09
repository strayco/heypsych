"use client";

/**
 * A product, inspected in the context of this practice.
 *
 * Level 2: what it carries here, what it costs at this headcount, how it
 * connects to the other products, what else it could carry, and what
 * replacing or removing it would do. Level 3 and 4 (each capability's
 * strength, limitations, provenance and sources) are one disclosure down.
 *
 * Replacement options come from the optimizer with every other product kept
 * (architecture-moves.ts); choosing one previews it on the map.
 */

import { useEffect, useMemo, useRef } from "react";
import { X } from "lucide-react";
import type { MapLane, PracticeMap } from "@/domains/architect/world/practice-map";
import { diffPracticeMaps, derivePracticeMap } from "@/domains/architect/world/practice-map";
import type { PracticeProject } from "@/domains/architect/schemas/practice-project";
import { getCapability } from "@/domains/architect/schemas/lifecycle";
import { CAPABILITY_STRENGTH_LABELS, type ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import { basisText } from "@/domains/architect/services/cost-explanation";
import { derivePracticeModel, type DerivedPracticeModel } from "@/domains/architect/services/practice-model";
import { consequencesOf, replacementMoves, type ArchitectureMove } from "@/domains/architect/services/architecture-moves";
import { formatDollars } from "@/domains/practice-economics";
import { LaneMark } from "./PracticeMap";

const INTEGRATION_WORDS: Record<string, string> = {
  native: "built-in connection",
  api: "connects through an API",
  "third-party": "connects through a third-party connector",
  "browser-extension": "works through a browser extension",
  "import-export": "file import and export only",
  manual: "data moved by hand",
  incompatible: "recorded as not working together",
  unknown: "connection status unknown",
};

const PROVENANCE_WORDS: Record<string, string> = {
  verified: "verified by HeyPsych",
  vendor_provided: "vendor's claim",
  public_source: "vendor's public documentation",
  unverified: "not yet verified",
  unknown: "source not recorded",
};

export function ProductInspector({
  lane,
  map,
  project,
  model,
  metadataMap,
  displayMap,
  color,
  now,
  previewingId,
  onPreview,
  onClose,
}: {
  lane: MapLane;
  map: PracticeMap;
  project: PracticeProject;
  model: DerivedPracticeModel;
  metadataMap: Map<string, ProductArchitectureMetadata>;
  displayMap: Map<string, ArchitectProductDisplay>;
  color: string;
  now: string;
  previewingId: string | null;
  onPreview: (move: ArchitectureMove) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const display = displayMap.get(lane.slug);
  const metadata = metadataMap.get(lane.slug);
  const line = model.cost.lines.find((l) => l.productSlug === lane.slug);
  const nameOf = (slug: string) => displayMap.get(slug)?.name ?? slug;
  const stationName = (id: string) => map.stations.find((s) => s.objectId === id);

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      back?.focus?.();
    };
  }, [lane.slug, onClose]);

  // What replacing or removing it would do, from the optimizer and the model.
  const options = useMemo(() => {
    const moves = replacementMoves(project, { metadataMap, displayMap }, lane.slug, now);
    return moves.map((move) => {
      const after = derivePracticeModel(move.project, metadataMap);
      const diff = diffPracticeMaps(map, derivePracticeMap(move.project, metadataMap));
      return { move, c: consequencesOf(model, after), diff };
    });
  }, [project, metadataMap, displayMap, lane.slug, now, model, map]);

  const others = map.lanes.filter((l) => l.slug !== lane.slug);
  const connection = (other: string) => {
    const there = metadata?.integrations.find((i) => i.targetSlug === other) ?? metadataMap.get(other)?.integrations.find((i) => i.targetSlug === lane.slug);
    return there ? INTEGRATION_WORDS[there.type] ?? there.type : null;
  };
  const capable = map.stations.filter((s) => lane.cells[s.objectId] === "capable");

  const price =
    line === undefined
      ? "Not priced"
      : line.requiresQuote
        ? "Priced by quote"
        : line.monthlyCents === null
          ? "No published price"
          : `${formatDollars(line.monthlyCents)} a month`;

  return (
    <aside
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-label={`${lane.name} in your practice`}
      className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85vh] flex-col rounded-t-2xl border-t border-separator bg-surface shadow-floating focus:outline-none motion-safe:animate-[sheetIn_200ms_ease-out] md:inset-x-auto md:right-0 md:top-16 md:max-h-none md:w-[26rem] md:rounded-none md:border-l md:border-t-0"
    >
      <header className="flex items-start gap-3 border-b border-separator px-5 py-4">
        <LaneMark name={lane.name} color={color} large />
        <div className="min-w-0 flex-1">
          <h2 className="text-[18px] font-semibold leading-tight text-label-primary">{lane.name}</h2>
          <p className="mt-0.5 text-[13px] leading-snug text-label-secondary">{display?.tagline || display?.categoryLabel}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 rounded-full p-2 text-label-secondary hover:bg-fill-quaternary">
          <X className="h-4 w-4" />
        </button>
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 text-[14px]">
        <section>
          <p className="text-[15px] leading-relaxed text-label-primary">
            {lane.carries.length === 0
              ? "In this practice it carries nothing another product does not already carry better."
              : lane.role === "foundation"
                ? `The foundation of this practice: it carries ${lane.carries.length} of the ${map.counts.stations} things your practice does.`
                : `A specialist here: it carries ${lane.carries.length === 1 ? "one thing" : `${lane.carries.length} things`} your practice does.`}
          </p>
          <ul className="mt-3 space-y-1.5">
            {lane.carries.map((id) => {
              const s = stationName(id)!;
              return (
                <li key={id} className="flex items-start gap-2.5">
                  <span
                    aria-hidden
                    className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={lane.cells[id] === "full" ? { background: color } : { boxShadow: `inset 0 0 0 1.5px ${color}`, backgroundImage: `linear-gradient(135deg, ${color} 50%, transparent 50%)` }}
                  />
                  <span>
                    <span className="text-label-primary">{s.outcome}</span>
                    {lane.cells[id] === "partial" && <span className="text-caution-800"> · partly</span>}
                    {s.overlap && <span className="text-caution-800"> · also carried by {s.carriers.filter((c) => c !== lane.slug).map(nameOf).join(", ")}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="border-t border-separator pt-4">
          <h3 className="text-[12px] font-medium uppercase tracking-[0.08em] text-label-tertiary">Cost here</h3>
          <p className="mt-1 text-[16px] font-semibold tabular-nums text-label-primary">{price}</p>
          <p className="text-[13px] text-label-secondary">
            {line ? `${basisText(line.basis)}${line.basis.startsWith("per-provider") ? `, for ${model.headcount} ${model.headcount === 1 ? "clinician" : "clinicians"}` : ""}` : ""}
            {display?.priceVerifiedOn ? ` · price checked ${display.priceVerifiedOn}` : " · price not yet checked by HeyPsych"}
          </p>
          {line?.priceDisplayText && line.monthlyCents === null && <p className="mt-1 text-[13px] text-label-secondary">Vendor says: {line.priceDisplayText}</p>}
        </section>

        {others.length > 0 && (
          <section className="border-t border-separator pt-4">
            <h3 className="text-[12px] font-medium uppercase tracking-[0.08em] text-label-tertiary">With the rest of your practice</h3>
            <ul className="mt-2 space-y-1.5">
              {others.map((o) => {
                const c = connection(o.slug);
                return (
                  <li key={o.slug} className="text-label-secondary">
                    <span className="font-medium text-label-primary">{o.name}</span>: {c ?? "no connection recorded (unknown, not confirmed unsupported)"}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {capable.length > 0 && (
          <section className="border-t border-separator pt-4">
            <h3 className="text-[12px] font-medium uppercase tracking-[0.08em] text-label-tertiary">It could also carry</h3>
            <ul className="mt-2 space-y-1 text-label-secondary">
              {capable.map((s) => (
                <li key={s.objectId}>
                  <span className="text-label-primary">{s.outcome}</span>
                  {s.carriers.length > 0 ? `, now carried by ${s.carriers.map(nameOf).join(" and ")}` : ""}
                </li>
              ))}
            </ul>
          </section>
        )}

        {lane.needsReview && (
          <p className="rounded-lg bg-caution-50 px-3 py-2 text-[13px] text-caution-900">Check before you sign: {lane.reviewReason ?? "an open question about this product"}.</p>
        )}

        <section className="border-t border-separator pt-4">
          <h3 className="text-[12px] font-medium uppercase tracking-[0.08em] text-label-tertiary">Try it another way</h3>
          <ul className="mt-2 space-y-2">
            {options.map(({ move, c, diff }) => {
              const active = previewingId === move.id;
              const facts: string[] = [];
              if (c.softwareDeltaCents !== 0) facts.push(`${c.softwareDeltaCents < 0 ? "−" : "+"}${formatDollars(Math.abs(c.softwareDeltaCents))}/mo`);
              if (c.unpricedAfter !== c.unpricedBefore) facts.push(`${c.unpricedAfter > c.unpricedBefore ? "+" : "−"}${Math.abs(c.unpricedAfter - c.unpricedBefore)} unpriced`);
              if (diff.lost) facts.push(`${diff.lost} would open`);
              if (diff.gained) facts.push(`${diff.gained} newly carried`);
              if (c.vendorsAfter !== c.vendorsBefore) facts.push(`${c.vendorsAfter} ${c.vendorsAfter === 1 ? "product" : "products"}`);
              return (
                <li key={move.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onPreview(move)}
                    className={`w-full rounded-xl border px-3.5 py-3 text-left transition-colors ${active ? "border-label-primary bg-fill-quaternary" : "border-separator hover:border-label-tertiary"}`}
                  >
                    <span className="block text-[14px] font-medium text-label-primary">{move.label}</span>
                    <span className="mt-0.5 block text-[13px] tabular-nums text-label-secondary">{facts.length ? facts.join(" · ") : "No change in cost or coverage"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[12px] text-label-tertiary">Options keep every other product and are found by the setup optimizer. Nothing changes until you choose.</p>
        </section>

        <details className="group border-t border-separator pt-4">
          <summary className="cursor-pointer text-[13px] font-medium text-label-primary">Capabilities, limits and sources</summary>
          <ul className="mt-3 space-y-3">
            {(metadata?.capabilities ?? [])
              .filter((c) => Object.values(lane.capabilitiesByStation).some((ids) => ids?.includes(c.capabilityId)))
              .map((c) => (
                <li key={c.capabilityId} className="text-[13px]">
                  <span className="font-medium text-label-primary">{getCapability(c.capabilityId).name}</span>
                  <span className="text-label-secondary"> · {CAPABILITY_STRENGTH_LABELS[c.requiresAddon ? "addon" : c.strength]}</span>
                  {c.limitation && <span className="block text-label-secondary">Limit: {c.limitation}</span>}
                  <span className="block text-label-tertiary">
                    {PROVENANCE_WORDS[c.provenance] ?? c.provenance}
                    {c.lastVerified ? `, ${c.lastVerified}` : ""}
                    {c.sourceUrl && (
                      <>
                        {" · "}
                        <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                          source
                        </a>
                      </>
                    )}
                  </span>
                </li>
              ))}
          </ul>
          {metadata?.fitEvidence && (
            <p className="mt-3 text-[13px] text-label-secondary">
              {metadata.fitEvidence.implementationComplexity && `Setup effort: ${metadata.fitEvidence.implementationComplexity}. `}
              {metadata.fitEvidence.dataExportSupported !== undefined && `Data export ${metadata.fitEvidence.dataExportSupported ? "supported" : "not supported"}. `}
            </p>
          )}
          {display?.websiteUrl && (
            <a href={display.websiteUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-[13px] underline underline-offset-2">
              {lane.name} website
            </a>
          )}
        </details>
      </div>
    </aside>
  );
}
