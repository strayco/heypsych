"use client";

/**
 * The changes worth trying on the current practice, computed a little at a
 * time so the practice itself paints first and the page never stalls on a
 * phone: each "what if" is known by its phrase at once, then becomes a
 * whole practice (optimizer, cost and economics engines) and an explained
 * change, one per task.
 */

import { useEffect, useRef, useState } from "react";
import type { PracticeProject } from "@/domains/architect/schemas/practice-project";
import type { MoveContext } from "@/domains/architect/services/architecture-moves";
import { EQUAL_PRIORITIES } from "@/domains/architect/engines/architecture-optimizer";
import { buildArchitectureDecision, type ArchitectureDecision } from "@/domains/decision/architecture-decision";
import {
  bestVersionId,
  explainChange,
  planWhatIfs,
  snapshotOf,
  type PracticeChange,
  type PracticeSnapshot,
  type WhatIf,
  type WhatIfKind,
} from "@/domains/architect/plan";

export interface WhatIfRow {
  id: string;
  kind: WhatIfKind;
  phrase: string;
  /** Present once computed. */
  computed?: { whatIf: WhatIf; after: PracticeSnapshot; change: PracticeChange };
}

export interface WhatIfState {
  key: string;
  decision: ArchitectureDecision | null;
  rows: WhatIfRow[];
  /** The rows worked out for the practice before its last change: for showing while they are worked out again, never for applying. */
  previous: WhatIfRow[];
  pending: boolean;
}

const EMPTY: WhatIfState = { key: "", decision: null, rows: [], previous: [], pending: true };

export function useWhatIfs({
  project,
  before,
  ctx,
  catalogVersion,
  compose,
  first = [],
}: {
  project: PracticeProject | null;
  before: PracticeSnapshot | null;
  ctx: MoveContext;
  catalogVersion: string;
  compose: boolean;
  /** What-ifs to work out before the others (the ones on screen); "tools:best" names the best-balanced tools. */
  first?: string[];
}): WhatIfState {
  const [state, setState] = useState<WhatIfState>(EMPTY);
  const firstRef = useRef(first);
  useEffect(() => {
    firstRef.current = first;
  });

  useEffect(() => {
    if (!project || !before || ctx.metadataMap.size === 0 || !project.onboardingComplete) return;
    const key = `${project.id}:${project.updatedAt}:${catalogVersion}`;
    // The practice changed: nothing computed for the old one may be applied.
    setState((prev) => (prev.key === key ? prev : { key, decision: prev.decision, rows: [], previous: prev.rows.some((r) => r.computed) ? prev.rows : prev.previous, pending: true }));
    let cancelled = false;
    const timers: number[] = [];
    const later = (fn: () => void) => {
      timers.push(window.setTimeout(() => !cancelled && fn(), 0));
    };

    later(() => {
      const decision = buildArchitectureDecision({
        project,
        metadataMap: ctx.metadataMap,
        displayMap: ctx.displayMap,
        catalogVersion,
        now: project.updatedAt,
        priorities: EQUAL_PRIORITIES,
      });
      const best = bestVersionId(decision);
      const wanted = new Set(firstRef.current.map((id) => (id === "tools:best" ? best : id)));
      const all = planWhatIfs({ project, ctx, decision, opts: { compose, now: project.updatedAt } });
      // The versions on screen are worked out first, so a comparison updates before the rest.
      const plans = [...all.filter((p) => wanted.has(p.id)), ...all.filter((p) => !wanted.has(p.id))];
      let rows: WhatIfRow[] = plans.map((p) => ({ id: p.id, kind: p.kind, phrase: p.phrase }));
      setState((prev) => ({ key, decision, rows, previous: prev.previous, pending: plans.length > 0 }));
      const step = (i: number) => {
        if (i >= plans.length) return;
        later(() => {
          const whatIf = plans[i].build();
          const after = snapshotOf(whatIf.project, ctx.metadataMap);
          const change = explainChange(before, after, whatIf.kind);
          // A change that leaves the model as it is (seeing clients online too
          // when the tools already do video) is kept: saying that nothing
          // changes, and why, is an answer. Lists that rank changes skip it.
          rows = rows.map((r) => (r.id === whatIf.id ? { ...r, computed: { whatIf, after, change } } : r));
          setState((prev) => ({ key, decision, rows, previous: prev.previous, pending: i < plans.length - 1 }));
          step(i + 1);
        });
      };
      step(0);
    });

    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [project, before, ctx, catalogVersion, compose]);

  return state;
}
