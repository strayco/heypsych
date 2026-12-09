"use client";

/**
 * Saved scenarios (signed-in, HeyPsych Professional).
 *
 * Each scenario is recomputed against today's catalog and compared with the
 * snapshot taken when it was saved, so a published price change shows up on
 * the scenarios it affects. Opening one replaces the current tools and
 * numbers, with undo in Practice Architect.
 */

import { useEffect, useState } from "react";
import type { PracticeProject } from "@/domains/architect/schemas/practice-project";
import type { ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import { derivePracticeModel } from "@/domains/architect/services/practice-model";
import { changesSince, parseScenarioPayload, type ScenarioChange } from "@/domains/decision/scenario";
import { formatDollars } from "@/domains/practice-economics";
import type { UseWorkspaceResult } from "@/components/workspace/useWorkspace";

interface Loaded {
  id: string;
  project: PracticeProject;
  change: ScenarioChange | null;
  softwareCents: number;
  profitCents: number | null;
}

export function SavedScenarios({
  workspace,
  metadataMap,
  catalogVersion,
  onOpen,
  onSaveCurrent,
}: {
  workspace: UseWorkspaceResult;
  metadataMap: Map<string, ProductArchitectureMetadata>;
  catalogVersion: string;
  onOpen: (project: PracticeProject, name: string) => void;
  /** Save the practice as it is now (Numbers perspective). */
  onSaveCurrent?: () => void;
}) {
  const [loaded, setLoaded] = useState<Map<string, Loaded>>(new Map());
  const [analysis, setAnalysis] = useState<string | null>(null);
  const { scenarios, loadScenario } = workspace;

  useEffect(() => {
    if (metadataMap.size === 0) return;
    let cancelled = false;
    (async () => {
      const next = new Map<string, Loaded>();
      for (const s of scenarios.slice(0, 12)) {
        const r = await loadScenario(s.id);
        if (!r || cancelled) continue;
        const model = derivePracticeModel(r.project, metadataMap);
        const payload = parseScenarioPayload(r.decision);
        next.set(s.id, {
          id: s.id,
          project: r.project,
          change: payload ? changesSince(payload.snapshot, model, catalogVersion) : null,
          softwareCents: model.technology.knownMonthlyCents,
          profitCents: model.economics.status === "complete" ? model.economics.figures.annual.operatingProfitCents : null,
        });
      }
      if (!cancelled) setLoaded(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [scenarios, loadScenario, metadataMap, catalogVersion]);

  if (!workspace.account) {
    return (
      <p className="text-[13px] text-label-tertiary">Sign in to keep this practice on any device. Saved scenarios come with HeyPsych Professional.</p>
    );
  }
  if (!workspace.can.scenarios) {
    return <p className="text-[13px] text-label-tertiary">Your practice is saved to your account. Saved scenarios are part of HeyPsych Professional, which is not offered yet.</p>;
  }

  return (
    <section aria-labelledby="scenarios-title" className="border-t border-separator pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 id="scenarios-title" className="text-[16px] font-semibold text-label-primary">Saved scenarios</h3>
        <div className="flex flex-wrap gap-3 text-[13px]">
          {onSaveCurrent && (
            <button type="button" onClick={onSaveCurrent} className="font-medium text-label-primary underline underline-offset-2">
              Save the practice as it is now
            </button>
          )}
          {workspace.can.analysis && (
            <button
              type="button"
              onClick={async () => {
                setAnalysis("Building…");
                const r = await workspace.generateAnalysis();
                setAnalysis(r.ok ? r.url : r.error);
              }}
              className="font-medium text-label-primary underline underline-offset-2"
            >
              Build a current analysis
            </button>
          )}
        </div>
      </div>
      {analysis && (
        <p role="status" className="mt-2 text-[13px] text-label-secondary">
          {analysis.startsWith("/") ? (
            <a href={analysis} className="font-medium text-label-primary underline underline-offset-2">
              Open your current analysis
            </a>
          ) : (
            analysis
          )}
        </p>
      )}
      {scenarios.length === 0 ? (
        <p className="mt-2 text-[13px] text-label-tertiary">None yet. Save a setup from Setups, or your numbers from here.</p>
      ) : (
        <ul className="mt-2 divide-y divide-separator">
          {scenarios.map((s) => {
            const l = loaded.get(s.id);
            return (
              <li key={s.id} className="flex flex-wrap items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-label-primary">{s.name}</p>
                  <p className="text-[12px] text-label-tertiary">
                    Saved {new Date(s.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    {l && (
                      <>
                        {" · "}
                        {formatDollars(l.softwareCents)}/mo software{l.profitCents !== null && ` · ${formatDollars(l.profitCents)}/yr operating profit`}
                      </>
                    )}
                  </p>
                  {l?.change?.changed && <p className="mt-0.5 text-[13px] text-caution-900">{l.change.summary}</p>}
                </div>
                <div className="flex shrink-0 gap-3 text-[13px]">
                  {l && (
                    <button type="button" onClick={() => onOpen(l.project, s.name)} className="font-medium text-label-primary underline underline-offset-2">
                      Open
                    </button>
                  )}
                  <button type="button" onClick={() => workspace.deleteScenario(s.id)} className="text-label-secondary hover:text-negative">
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
