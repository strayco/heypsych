"use client";

/**
 * Practice Architect: a decision, worked out.
 *
 * The clinician says what they are deciding. The decision sheet opens with
 * the answer for their practice, then the practice as planned beside the
 * versions of it they are weighing (an honest range for opening, the change
 * itself for a change, the options for one tool), in the terms a practice's
 * books use, then what each version changes, the details, and the plan.
 * Their situation sits beside it: every assumption, marked as theirs or an
 * example, editable in place. The sheet prints.
 *
 * Orchestration only. Needs, tools, money, comparisons and explanations all
 * come from the domain: the plan module over the relevance engine, the
 * architecture optimizer, the recommendation engine, the cost and economics
 * engines and the setup plan.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Printer } from "lucide-react";
import { useArchitectProducts } from "@/domains/architect/hooks/useArchitectProducts";
import type { ClinicalRole } from "@/domains/architect/schemas/fingerprint";
import type { CapabilityId } from "@/domains/architect/schemas/lifecycle";
import type { PlanIntention, PracticeProfile, PracticeProject, ToolAssignment } from "@/domains/architect/schemas/practice-project";
import { WORLD_OBJECTS, type WorldObjectId } from "@/domains/architect/world/object-registry";
import { isCapabilityApplicable } from "@/domains/architect/adapters/profile-to-fingerprint";
import { deriveWorldState } from "@/domains/architect/world/world-state";
import { gapFillCapabilities, reconcileCoverage } from "@/domains/architect/world/coverage";
import { composeMove, withProductSet, type ArchitectureMove } from "@/domains/architect/services/architecture-moves";
import type { ProductOption } from "@/domains/architect/services/capability-recommendation-service";
import { previewSelectionCost, type SelectionPlan } from "@/domains/architect/services/selection-preview";
import {
  answerPractice,
  bestVersionId,
  bucketFor,
  CHOOSABLE_JOBS,
  choiceRows,
  priceRangeText,
  compareScenarios,
  explainChange,
  intention as intentionOf,
  shortWhatIf,
  snapshotOf,
  startingProfile,
  toolOptions,
  withHeadcount,
  withProfile,
  workName,
  type PracticeAnswers,
  type PracticeChange,
  type PracticeSnapshot,
  type WhatIfKind,
} from "@/domains/architect/plan";
import { trackArchitectEvent } from "@/domains/architect/analytics";
import { markFirstInteraction } from "@/components/path/analytics";
import { confirmAssumption, formatDollars, type EconomicsAssumptions } from "@/domains/practice-economics";
import { useFlag } from "@/lib/live/client";
import { usePracticeProject } from "../world/usePracticeProject";
import { ObjectInspector } from "../world/ObjectInspector";
import { PracticeOnboarding } from "../world/PracticeOnboarding";
import { EconomicsPanel } from "../world/EconomicsPanel";
import { SetupsPerspective } from "../world/SetupsPerspective";
import { SetupPlan } from "../world/SetupPlan";
import { PracticeMap } from "../studio/PracticeMap";
import { ProductInspector } from "../studio/ProductInspector";
import { assignLaneColors } from "../studio/lane-colors";
import type { ArchitectLive } from "../studio/live";
import { IntentionEntry } from "./IntentionEntry";
import { approx, CapacitySection, ModelNote, PracticeHead, RunwaySection, StepsSection, ToolsSection, type SheetId } from "./PracticeView";
import { DepthSheet } from "./DepthSheet";
import { SoftwareIntake } from "./SoftwareIntake";
import { ScenarioTable, type ScenarioHead } from "./ScenarioTable";
import { ScenarioPicker, type PickerItem } from "./ScenarioPicker";
import { SituationRail } from "./SituationRail";
import { ChangeStory } from "./ChangeStory";
import { useWhatIfs, type WhatIfRow } from "./useWhatIfs";

const ALL_OBJECT_CAPABILITIES: ReadonlySet<string> = new Set(Object.values(WORLD_OBJECTS).flatMap((o) => o.capabilityIds));

const sameTools = (a: ToolAssignment[], b: ToolAssignment[]) => {
  const key = (list: ToolAssignment[]) => [...new Set(list.map((x) => x.productSlug))].sort().join("+");
  return key(a) === key(b);
};

type Saved = Pick<PracticeProject, "profile" | "assignments" | "economics" | "decisions" | "plan">;

const STAGE_INTENTION: Record<string, PlanIntention> = { new: "start", expanding: "add-clinician", updating: "software", established: "start" };

const SHEET_TITLES: Record<string, string> = {
  numbers: "Every number in the model",
  setups: "Every complete setup for this practice",
  plan: "The setup plan",
  coverage: "Which tool does which part of the work",
  details: "The practice’s details",
  current: "Tools you already have",
  compare: "Compare another version",
};

const GROUP_OF: Record<WhatIfKind, string> = {
  payment: "How clients pay",
  delivery: "How you see clients",
  service: "What you offer",
  team: "Who works here",
  tools: "Which tools",
  pace: "How sure it is",
};

const MAX_COMPARED = 3;

interface Scenario {
  id: string;
  /** Figures from before the practice's last change, shown while it is worked out again. */
  stale?: boolean;
  kind: WhatIfKind | "option";
  name: string;
  phrase: string;
  group: string;
  detail?: string;
  project: PracticeProject;
  after: PracticeSnapshot;
  change: PracticeChange;
}

function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-5 py-12 sm:px-8">
      <h1 className="sr-only">Practice Architect</h1>
      <div className="h-4 w-40 animate-pulse rounded bg-fill-quaternary" />
      <div className="mt-4 h-11 w-2/3 animate-pulse rounded-lg bg-fill-quaternary" />
      <div className="mt-10 h-16 w-1/3 animate-pulse rounded-lg bg-fill-quaternary" />
      <div className="mt-12 h-48 w-full animate-pulse rounded-2xl bg-fill-quaternary" />
    </div>
  );
}

export function PlanStudio({ live }: { live: ArchitectLive }) {
  const compose = useFlag(live.draftFlag, "architect.draft-stack");
  const {
    project,
    isHydrated,
    saveStatus,
    replacePractice,
    setEconomics,
    setTaskStatus,
    reset,
    assignProduct,
    removeProductFromCapabilities,
    recordDecision,
    clearDecision,
    confirmSuggestion,
    extendCoverage,
  } = usePracticeProject({ catalogVersion: live.catalogVersion });
  const { metadataMap, displayMap, isInitialLoading, error } = useArchitectProducts(live.catalogVersion);
  const ready = metadataMap.size > 0;
  const ctx = useMemo(() => ({ metadataMap, displayMap }), [metadataMap, displayMap]);

  const [compared, setCompared] = useState<string[]>([]);
  const [adhocs, setAdhocs] = useState<Record<string, { phrase: string; name: string; project: PracticeProject }>>({});
  const [history, setHistory] = useState<{ phrase: string; saved: Saved }[]>([]);
  const [lastChange, setLastChange] = useState<{ phrase: string } | null>(null);
  const [sheet, setSheet] = useState<SheetId | "compare" | null>(null);
  const [station, setStation] = useState<WorldObjectId | null>(null);
  const [intakeNote, setIntakeNote] = useState<string | null>(null);
  const [checkoutCancelled, setCheckoutCancelled] = useState(false);
  const pendingPlan = useRef<{ id: PlanIntention; profile: Partial<PracticeProfile> } | null>(null);
  const comparedFor = useRef<string | null>(null);

  // --- The plan and the practice ----------------------------------------------
  const active = !!project && project.onboardingComplete && ready;
  const intentionId: PlanIntention = project?.plan?.intention ?? STAGE_INTENTION[project?.profile.stage ?? "new"] ?? "start";
  const contract = intentionOf(intentionId);
  const heading = intentionId === "start" && project?.profile.stage === "established" ? { ...contract, heading: "Your practice" } : contract;
  const before = useMemo(() => (active && project ? snapshotOf(project, metadataMap) : null), [active, project, metadataMap]);
  const answers = useMemo(() => (before ? answerPractice(before.project, before.model, before.map) : null), [before]);
  const world = useMemo(() => (project ? deriveWorldState(project) : null), [project]);
  const now = project?.updatedAt ?? "";

  const whatIfs = useWhatIfs({ project: active ? project : null, before, ctx, catalogVersion: live.catalogVersion, compose, first: compared });

  // Choosing one tool: the part of the work, and the options for it.
  const applicableJobs = useMemo(() => (world ? CHOOSABLE_JOBS.filter((id) => world.byId.has(id)) : []), [world]);
  const job: WorldObjectId | null = intentionId === "choose-tool" ? ((project?.plan?.job as WorldObjectId | undefined) && applicableJobs.includes(project!.plan!.job as WorldObjectId) ? (project!.plan!.job as WorldObjectId) : (applicableJobs[0] ?? null)) : null;
  const tools = useMemo(() => (intentionId === "choose-tool" && project && active && job ? toolOptions(project, ctx, job, project.updatedAt) : null), [intentionId, project, active, job, ctx]);

  // Every version of the practice there is to compare.
  const scenarios = useMemo(() => {
    const out = new Map<string, Scenario>();
    if (!before) return out;
    const add = (r: WhatIfRow, stale: boolean) => {
      if (!r.computed || out.has(r.id)) return;
      out.set(r.id, { id: r.id, stale, kind: r.kind, name: shortWhatIf(r.id, r.phrase), phrase: r.phrase, group: GROUP_OF[r.kind], project: r.computed.whatIf.project, after: r.computed.after, change: r.computed.change });
    };
    for (const r of whatIfs.rows) add(r, false);
    // While the practice is worked out again, a version on screen keeps its last figures, marked as such.
    if (whatIfs.pending) for (const r of whatIfs.previous) add(r, true);
    for (const o of tools?.options ?? []) {
      const after = snapshotOf(o.project, metadataMap);
      out.set(o.id, { id: o.id, kind: "option", name: o.name, phrase: o.phrase, group: "Options for this work", detail: o.reasons[0], project: o.project, after, change: explainChange(before, after, "tools") });
    }
    for (const [id, a] of Object.entries(adhocs)) {
      const after = snapshotOf(a.project, metadataMap);
      out.set(id, { id, kind: "tools", name: a.name, phrase: a.phrase, group: "From a tool’s page", project: a.project, after, change: explainChange(before, after, "tools") });
    }
    return out;
  }, [before, whatIfs.rows, whatIfs.previous, whatIfs.pending, tools, adhocs, metadataMap]);

  const resolve = useCallback((id: string) => (id === "tools:best" ? bestVersionId(whatIfs.decision) : id), [whatIfs.decision]);

  // What the sheet compares on arrival: an honest range for opening, the change itself for a change.
  const planKey = project ? `${project.id}:${project.plan?.startedAt ?? ""}:${job ?? ""}` : null;
  useEffect(() => {
    if (!planKey || comparedFor.current === planKey || (whatIfs.pending && whatIfs.rows.length === 0)) return;
    const live = (id: string) => {
      const s = scenarios.get(resolve(id) ?? "");
      return !!s && !s.stale;
    };
    // A prescribing practice's money waits for its visits and fees, so a slower start has nothing to show yet.
    const wanted = contract.compareFirst.filter((id) => resolve(id) !== null && !(answers?.withheld && id.startsWith("pace:")));
    if (whatIfs.pending && !wanted.every(live)) return;
    comparedFor.current = planKey;
    setCompared(wanted.filter(live).slice(0, MAX_COMPARED));
  }, [planKey, contract, resolve, scenarios, whatIfs.pending, whatIfs.rows.length, answers?.withheld]);

  const columns = useMemo(() => {
    if (!before || !answers) return [];
    const extra = compared
      .map((id) => scenarios.get(resolve(id) ?? ""))
      .filter((s): s is Scenario => !!s)
      .map((s) => ({ scenario: s, answers: answerPractice(s.after.project, s.after.model, s.after.map) as PracticeAnswers }));
    return [{ scenario: null as Scenario | null, answers }, ...extra];
  }, [before, answers, compared, scenarios, resolve]);
  const rows = useMemo(() => {
    if (!before) return [];
    const figures = compareScenarios(columns.map((c) => ({ snapshot: c.scenario?.after ?? before, answers: c.answers })));
    // Choosing one tool: how each column does that part of the work comes first.
    return tools ? [...choiceRows(tools, columns.map((c) => c.scenario?.id ?? null), columns.map((c) => (c.scenario?.after ?? before).model.cost)), ...figures] : figures;
  }, [before, columns, tools]);

  // --- Changes ------------------------------------------------------------------
  const saveOf = (p: PracticeProject): Saved => ({ profile: p.profile, assignments: p.assignments, economics: p.economics, decisions: p.decisions, plan: p.plan });

  const become = useCallback(
    (phrase: string, next: PracticeProject, source: string) => {
      if (!project) return;
      setHistory((h) => [...h.slice(-11), { phrase, saved: saveOf(project) }]);
      replacePractice({ profile: next.profile, assignments: next.assignments, economics: next.economics, decisions: next.decisions });
      setLastChange({ phrase });
      setAdhocs({});
      comparedFor.current = null;
      markFirstInteraction("architect");
      trackArchitectEvent("architect_setup_applied", { source, productsCount: new Set(next.assignments.map((a) => a.productSlug)).size });
    },
    [project, replacePractice]
  );

  /** Record an edit before making it; rapid edits of the same kind are one step. */
  const lastEdit = useRef<{ phrase: string; at: number } | null>(null);
  const record = useCallback(
    (phrase: string) => {
      if (!project) return;
      const t = Date.now();
      const same = lastEdit.current && lastEdit.current.phrase === phrase && t - lastEdit.current.at < 2500;
      if (!same) setHistory((h) => [...h.slice(-11), { phrase, saved: saveOf(project) }]);
      lastEdit.current = { phrase, at: t };
      setLastChange({ phrase });
    },
    [project]
  );

  /** One headcount everywhere: when the numbers add or remove clinicians, the practice's size follows. */
  const editNumbers = useCallback(
    (next: EconomicsAssumptions, phrase = "changed the numbers") => {
      if (!project) return;
      record(phrase);
      const count = next.clinicians.reduce((t, g) => t + g.count, 0);
      const profileCount = project.profile.providerCount ?? (project.profile.size === "solo" ? 1 : undefined);
      if (profileCount !== undefined && count !== profileCount) replacePractice({ economics: next, profile: withHeadcount(project.profile, count) });
      else setEconomics(next);
      trackArchitectEvent("architect_economics_edit", { source: phrase });
    },
    [project, record, replacePractice, setEconomics]
  );

  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    replacePractice(last.saved);
    setHistory((h) => h.slice(0, -1));
    setLastChange(null);
    lastEdit.current = null;
    comparedFor.current = null;
    trackArchitectEvent("architect_stack_undo", { source: "plan" });
  };

  const startPlan = useCallback(
    (id: PlanIntention, role: ClinicalRole, shape: Partial<PracticeProfile> = {}) => {
      if (!project) return;
      const stamp = new Date().toISOString();
      const profile = { ...startingProfile(id, role), ...shape };
      const base: PracticeProject = { ...project, profile, assignments: [], decisions: [], economics: undefined, setupTasks: [], onboardingComplete: true, plan: { intention: id, startedAt: stamp } };
      const composed = compose ? (composeMove(base, ctx, stamp)?.project ?? base) : base;
      replacePractice({ profile, assignments: composed.assignments, decisions: [], economics: undefined, setupTasks: [], onboardingComplete: true, plan: base.plan });
      setHistory([]);
      setLastChange(null);
      setAdhocs({});
      comparedFor.current = null;
      window.scrollTo({ top: 0 });
      markFirstInteraction("architect");
      trackArchitectEvent("architect_blueprint_generated", { mode: "build-for-me", source: `plan:${id}`, productsCount: new Set(composed.assignments.map((a) => a.productSlug)).size });
    },
    [project, compose, ctx, replacePractice]
  );

  const newPlan = () => {
    if (!window.confirm("Start a new decision? This clears this practice and its numbers from this browser.")) return;
    reset();
    setHistory([]);
    setLastChange(null);
    setAdhocs({});
    setCompared([]);
    comparedFor.current = null;
    setSheet(null);
  };

  const setSalary = (cents: number | null) => {
    if (!before) return;
    const a = before.model.assumptions;
    editNumbers(
      cents === null ? { ...a, ownerTargetAnnualCents: null, confirmed: a.confirmed.filter((k) => k !== "ownerIncome") } : confirmAssumption({ ...a, ownerTargetAnnualCents: cents }, "ownerIncome"),
      cents === null ? "removed the salary" : "set your salary"
    );
  };

  const changeDetails = (profile: PracticeProfile) => {
    if (!project) return;
    setSheet(null);
    become("changed the practice’s details", withProfile(project, profile, ctx, { compose, now: new Date().toISOString() }), "details");
  };

  const chooseJob = (id: WorldObjectId) => {
    if (!project?.plan) return;
    replacePractice({ plan: { ...project.plan, job: id } });
    comparedFor.current = null;
    trackArchitectEvent("architect_area_view", { source: `choose-tool:${id}` });
  };

  // The tools the practice uses today.
  const setCurrentTools = (slugs: string[]) => {
    if (!project) return;
    const stamp = new Date().toISOString();
    const bound = slugs.length ? withProductSet(project, ctx, slugs, stamp).assignments.map((a): ToolAssignment => ({ ...a, source: "existing", suggested: false })) : [];
    // A tool that does none of the work this practice needs is still one the
    // clinician pays for: it stays, with what it does, and its cost counts.
    const extra = slugs
      .filter((slug) => !bound.some((a) => a.productSlug === slug))
      .map(
        (slug): ToolAssignment => ({
          productSlug: slug,
          productName: displayMap.get(slug)?.name ?? slug,
          capabilityIds: (metadataMap.get(slug)?.capabilities ?? []).map((c) => c.capabilityId).filter((c) => ALL_OBJECT_CAPABILITIES.has(c)),
          source: "existing",
          suggested: false,
          assignedAt: stamp,
          needsReview: false,
        })
      );
    setIntakeNote(extra.length ? `${extra.map((a) => a.productName).join(" and ")} ${extra.length === 1 ? "does" : "do"} none of the work this practice needs; ${extra.length === 1 ? "it stays in your tools and its" : "they stay in your tools and their"} cost is counted.` : null);
    const current = [...bound, ...extra];
    const plan = { ...(project.plan ?? { intention: "software" as const, startedAt: stamp }), current };
    const adopted = (project.plan?.current?.length ?? 0) > 0 && !sameTools(project.assignments, project.plan?.current ?? []);
    if (adopted) {
      // A version has been made the plan since: this edits only what it is compared with.
      replacePractice({ plan });
      return;
    }
    const assignments = current.length ? current : compose ? (composeMove({ ...project, assignments: [] }, ctx, stamp)?.project.assignments ?? []) : [];
    replacePractice({ assignments, plan });
    setHistory([]);
    setLastChange(null);
    comparedFor.current = null;
  };

  // --- Deep links, legacy projects, funnel -------------------------------------
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const step = params.get("step");
    if (step === "numbers" || step === "plan" || step === "setups") setSheet(step);
    if (params.get("blueprint") === "cancelled") {
      setSheet("numbers");
      setCheckoutCancelled(true);
    }
    const plan = params.get("plan");
    if (plan === "start" || plan === "leave-job" || plan === "add-clinician" || plan === "software" || plan === "choose-tool") {
      // A practice shape carried from Explore, when there is one.
      const shape: Partial<PracticeProfile> = {};
      const size = params.get("size");
      if (size === "group") Object.assign(shape, { size: bucketFor(3), providerCount: 3 });
      const payment = params.get("payment");
      if (payment === "cash" || payment === "both" || payment === "insurance") shape.payment = payment;
      const delivery = params.get("delivery");
      if (delivery === "in-person" || delivery === "hybrid" || delivery === "telehealth") shape.delivery = delivery;
      const services = params.get("services");
      if (services === "meds") Object.assign(shape, { roles: ["psychiatrist"], services: ["medication-management", "psychotherapy"] });
      if (services === "testing") Object.assign(shape, { roles: ["psychologist"], services: ["psychotherapy", "psychological-testing"] });
      pendingPlan.current = { id: plan, profile: shape };
      // Used once: a later "New decision" must not start it again.
      for (const k of ["plan", "size", "payment", "delivery", "services"]) params.delete(k);
      const rest = params.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
    }
  }, []);
  useEffect(() => {
    if (!project || !ready || project.onboardingComplete || !pendingPlan.current) return;
    const p = pendingPlan.current;
    pendingPlan.current = null;
    startPlan(p.id, (p.profile.roles?.[0] as ClinicalRole | undefined) ?? "therapist", p.profile);
  }, [project, ready, startPlan]);

  // Saved practices from before automatic coverage: fill what each chosen product already covers.
  const applicable = useMemo(
    () =>
      new Set<CapabilityId>(
        world && project ? world.objects.filter((o) => !o.definition.isExternal).flatMap((o) => o.definition.capabilityIds.filter((c) => isCapabilityApplicable(c, project.profile))) : []
      ),
    [world, project]
  );
  const reconciled = useRef<string | null>(null);
  useEffect(() => {
    if (!project || !world || !ready || reconciled.current === project.id || !project.onboardingComplete) return;
    reconciled.current = project.id;
    extendCoverage(reconcileCoverage(project, metadataMap, applicable));
  }, [project, world, ready, metadataMap, applicable, extendCoverage]);

  const funnel = useRef<{ started?: boolean; visit?: boolean }>({});
  useEffect(() => {
    if (!isHydrated || !project) return;
    if (!project.onboardingComplete && !funnel.current.started) {
      funnel.current.started = true;
      trackArchitectEvent("architect_fingerprint_start", { source: "plan" });
    }
    if (project.onboardingComplete && !funnel.current.visit) {
      funnel.current.visit = true;
      trackArchitectEvent("architect_stack_load", { source: `plan:${project.plan?.intention ?? "legacy"}`, productsCount: project.assignments.length });
    }
  }, [isHydrated, project]);

  // --- Choosing a product for one function (the function inspector) ------------
  const stationState = station && world ? (world.byId.get(station) ?? null) : null;
  const planSelection = useCallback(
    (option: ProductOption): (SelectionPlan & { additional: CapabilityId[] }) | null => {
      if (!stationState || !project) return null;
      const requested = option.coversRequested.map((c) => c.capabilityId);
      if (requested.length === 0) return null;
      const additional = gapFillCapabilities({ project, productSlug: option.productSlug, metadata: metadataMap.get(option.productSlug), applicable, claimed: new Set(requested) });
      const replaced = stationState.assignments.find((a) => a.suggested && a.productSlug !== option.productSlug);
      return {
        additional,
        replaced: replaced ? { productSlug: replaced.productSlug, capabilityIds: stationState.definition.capabilityIds } : null,
        assignment: {
          productSlug: option.productSlug,
          productName: option.productName,
          capabilityIds: [...requested, ...additional],
          source: "selected",
          suggested: false,
          quotedMonthlyCents: option.cost.minMonthlyCents,
          needsReview: option.uncertainties.length > 0,
          reviewReason: option.uncertainties[0]?.reason,
        },
      };
    },
    [stationState, project, metadataMap, applicable]
  );
  const previewSelection = useCallback(
    (option: ProductOption) => {
      const plan = planSelection(option);
      if (!plan || !project || !before) return null;
      return previewSelectionCost(project, plan, before.model.fingerprint, metadataMap);
    },
    [planSelection, project, before, metadataMap]
  );
  const stationTargets = () => (stationState ? (stationState.definition.isExternal ? [stationState.definition.objectId as unknown as never] : stationState.definition.capabilityIds) : []);

  // Product colors for the coverage detail and a tool's inspector (stable for the session).
  const colorsRef = useRef<Record<string, string>>({});
  const colors = useMemo(() => {
    colorsRef.current = assignLaneColors(colorsRef.current, before?.map.lanes.map((l) => l.slug) ?? []);
    return colorsRef.current;
  }, [before]);

  const closeSheet = useCallback(() => setSheet(null), []);
  const openSheet = useCallback((s: SheetId) => setSheet(s), []);

  // --- Render -------------------------------------------------------------------
  if (!isHydrated || !project) return <Loading />;
  if (!project.onboardingComplete) return <IntentionEntry ready={ready} failed={!!error && !ready} onChoose={startPlan} />;
  if (error && !ready) {
    return (
      <div className="mx-auto max-w-[720px] px-5 py-16 text-[15px] text-label-secondary">
        <h1 className="font-display text-[28px] text-label-primary">The catalog did not load</h1>
        <p className="mt-2">Your practice is saved in this browser. Reload the page to try again.</p>
      </div>
    );
  }
  if (!answers || !before || isInitialLoading) return <Loading />;

  const decision = whatIfs.decision;
  const toolsNote =
    !decision || !decision.current || decision.search.setupsFound === 0
      ? null
      : decision.current.uncovered.length > 0
        ? `HeyPsych compared ${decision.search.setupsFound.toLocaleString("en-US")} complete setups for this practice. This one leaves some work uncovered; complete ones can be compared above.`
        : decision.current.beatenOnEveryCount
          ? `HeyPsych compared ${decision.search.setupsFound.toLocaleString("en-US")} complete setups for this practice; at least one is as good on every count and better on one.`
          : decision.alternatives[0]?.isCurrent
            ? `The best balance of the ${decision.search.setupsFound.toLocaleString("en-US")} complete setups HeyPsych compared for this practice (cost, vendors, coverage, fit and known prices weighed equally).`
            : `One of ${decision.search.setupsFound.toLocaleString("en-US")} complete setups HeyPsych compared for this practice; no other is better on every count.`;
  const toolSlug = typeof sheet === "string" && sheet.startsWith("tool:") ? sheet.slice(5) : null;
  const toolLane = toolSlug ? (before.map.lanes.find((l) => l.slug === toolSlug) ?? null) : null;
  const current = (project.plan?.current ?? []).map((a) => ({ slug: a.productSlug, name: a.productName }));
  const currentNames = current.length ? current.map((c) => c.name) : project.assignments.filter((a) => a.source === "existing").map((a) => a.productName);

  const baseName =
    intentionId === "add-clinician" ? "Your practice today" : intentionId === "software" || intentionId === "choose-tool" ? (current.length ? "What you use now" : "Starting setup") : "Your plan";
  const heads: ScenarioHead[] = [{ id: "base", name: baseName, isBase: true }, ...columns.slice(1).map((c) => ({ id: c.scenario!.id, name: c.scenario!.name, isBase: false, stale: c.scenario!.stale }))];
  const shown = new Set(columns.slice(1).map((c) => c.scenario!.id));
  // While a prescribing practice's money waits for its visits and fees, a version is described by what is not money.
  const headlineOf = (s: Scenario) => {
    if (!answers.withheld) return s.change.headline;
    const rest = s.change.headline.filter((h) => !h.text.includes("$") && !/a year|to open|breaks even/.test(h.text));
    return rest.length ? rest : [{ text: "money once you set visits and fees", tone: "neutral" as const }];
  };
  const pickerItems: PickerItem[] = [...scenarios.values()]
    .filter((s) => !s.stale && !shown.has(s.id) && !(answers.withheld && s.kind === "pace"))
    .map((s) => ({ id: s.id, label: s.name, group: s.group, headline: headlineOf(s), detail: s.detail }));
  const canAdd = shown.size < MAX_COMPARED && pickerItems.length > 0;
  const useScenario = (id: string) => {
    const s = scenarios.get(id);
    if (s && !s.stale) become(s.phrase, s.project, `compare:${id}`);
  };
  const stopComparing = (id: string) => setCompared((c) => c.filter((x) => resolve(x) !== id));
  const startComparing = (id: string) => setCompared((c) => [...c.filter((x) => resolve(x) !== id), id].slice(-MAX_COMPARED));
  // Adding a clinician answers with what the clinician adds, and says what that leaves out.
  const addLead = (() => {
    if (intentionId !== "add-clinician" || answers.withheld) return undefined;
    const s = scenarios.get("team:+1");
    if (!s || s.stale) return undefined;
    const fb = before.model.economics.status === "complete" ? before.model.economics.figures : null;
    const fa = s.after.model.economics.status === "complete" ? s.after.model.economics.figures : null;
    if (!fb || !fa) return undefined;
    const delta = fa.annual.operatingProfitCents - fb.annual.operatingProfitCents;
    const examples = answers.certainty.examples.length > 0;
    const added = s.after.model.assumptions.clinicians.find((c) => c.pay.kind !== "owner");
    const pay = added?.pay;
    const payText = !pay ? "their pay" : pay.kind === "percent-of-collections" ? `${Math.round(pay.rate * 100)}% of what their sessions collect` : pay.kind === "per-session" ? `${formatDollars(pay.cents)} a session` : pay.kind === "salary" ? `a ${formatDollars(pay.annualCents)} salary with its payroll costs` : "their pay";
    const payIsExample = s.after.model.economics.status === "complete" && s.after.model.economics.examples.includes("clinicians");
    const contractor = pay?.kind !== "salary";
    return (
      <>
        <p className="font-display text-[52px] leading-none tracking-[-0.02em] text-label-primary tabular-nums sm:text-[64px]">
          {approx(Math.abs(delta), examples)} {delta >= 0 ? "more" : "less"}
        </p>
        <p className="mt-3 max-w-[38rem] text-[17px] leading-relaxed text-label-secondary">
          a year for the practice at full caseloads, after paying the new clinician {payText}
          {payIsExample ? " (an example)" : ""}, before tax.
        </p>
        <p className="mt-3 max-w-[38rem] text-[15px] leading-relaxed text-label-secondary">
          That counts them fully booked from their first month{contractor ? ", paid as a contractor would be" : ""}. Not included: the months a new caseload takes to fill
          {contractor ? ", the payroll tax and benefits of hiring an employee instead" : ""}, another room, and your time to supervise and manage. Each lowers the figure.
        </p>
      </>
    );
  })();

  const viewProps = {
    intention: heading,
    profile: before.project.profile,
    answers,
    ghost: null,
    previewPhrase: null,
    lastChange,
    onAdoptPreview: () => undefined,
    onCancelPreview: () => undefined,
    onUndo: undo,
    onDismissChange: () => setLastChange(null),
    onSalary: setSalary,
    onOpen: openSheet,
    lead: addLead,
  };
  const printedOn = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });


  // Choosing one tool: the answer, from the recommendation engine's fit and the cost engine's published prices.
  const choiceAnswer = (() => {
    if (!tools) return null;
    if (!tools.options.length) return "No other product in HeyPsych’s catalog does this for a practice like yours.";
    const RANK = { strong: 3, good: 2, possible: 1, weak: 0 } as const;
    const fitWord = (t: keyof typeof RANK) => ({ strong: "a strong", good: "a good", possible: "a possible", weak: "a weak" })[t];
    const compared = tools.options.slice(0, 2);
    // Software only, at each tool's lowest published plan: that is all a tool changes, and it holds for any caseload.
    const money = compared
      .map((o) => {
        const after = scenarios.get(o.id)?.after;
        if (!after) return null;
        const unpriced = (snap: PracticeSnapshot) => snap.model.cost.unknownCount + snap.model.cost.quoteCount;
        if (unpriced(after) > unpriced(before)) return `${o.name}’s price is not published`;
        const d = (after.model.cost.knownMonthlyCents - before.model.cost.knownMonthlyCents) * 12;
        return Math.abs(d) < 100 ? `${o.name} costs about the same` : `${o.name} ${d > 0 ? `costs ${formatDollars(d)} more` : `saves ${formatDollars(-d)}`} a year`;
      })
      .filter((x): x is string => !!x);
    const ranged = [...new Set([...tools.current, ...compared.map((o) => o.slug)])]
      .map((slug) => {
        const line = [before, ...compared.map((o) => scenarios.get(o.id)?.after)].flatMap((snap) => snap?.model.cost.lines ?? []).find((l) => l.productSlug === slug);
        return line && line.monthlyCents !== null && (line.maxMonthlyCents ?? 0) > line.monthlyCents ? `${line.productName} ${priceRangeText(line).replace(/ a month$/, "")}` : null;
      })
      .filter((x): x is string => !!x);
    const moneyText = money.length
      ? ` At each tool’s lowest published plan, ${money.join("; ")}.${ranged.length ? ` Plans differ in what they include (${ranged.join(", ")} a month), and which plan this work needs is not in HeyPsych’s records, so the real difference can be larger or the other way.` : ""}`
      : "";
    const how = (o: (typeof compared)[number]) => (o.replaces.length ? `in place of ${o.replaces.map((slug) => displayMap.get(slug)?.name ?? slug).join(" and ")}` : tools.current.length ? `beside ${tools.currentFit.map((f) => f.name).join(" and ")}` : "");
    const options = compared.map((o) => `${o.name} (${fitWord(o.fitTier).replace(/^an? /, "")} fit${how(o) ? `, ${how(o)}` : ""})`).join(" and ");
    if (tools.current.length === 0) return `The closest options for your practice: ${options}.${moneyText}`;
    const top = [...tools.options].sort((a, b) => RANK[b.fitTier] - RANK[a.fitTier])[0];
    const currentTier = Math.max(-1, ...tools.currentFit.map((f) => (f.fitTier ? RANK[f.fitTier] : -1)));
    const names = tools.currentFit.map((f) => f.name).join(" and ");
    const lead = RANK[top.fitTier] > currentTier ? `${top.name} fits this practice better than ${names}.` : `No alternative here fits better than ${names}.`;
    return `${lead} Compared below: ${options}.${moneyText}`;
  })();

  return (
    <div className="bg-canvas" data-decision-print>
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-5 pt-5 text-[13px] text-label-tertiary sm:px-8 print:hidden">
        <span className="min-w-0">
          <span className="max-sm:hidden">
            Practice Architect <span aria-hidden>·</span>{" "}
          </span>
          {saveStatus === "saving" ? "Saving…" : saveStatus === "error" ? "Not saved: storage is blocked" : (
            <>
              Saved<span className="max-sm:hidden"> in this browser</span>
            </>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1 whitespace-nowrap">
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-label-secondary hover:bg-fill-quaternary hover:text-label-primary">
            <Printer className="h-3.5 w-3.5" aria-hidden /> Print<span className="max-sm:hidden"> the decision</span>
          </button>
          <button type="button" onClick={newPlan} className="rounded-full px-3 py-1.5 font-medium text-label-secondary hover:bg-fill-quaternary hover:text-label-primary">
            New decision
          </button>
        </span>
      </div>

      {/* On paper: what this is, when it was worked out, and what it is not. */}
      <div className="mx-auto hidden max-w-[1320px] print:block print:pb-4">
        <p className="text-[11px] uppercase tracking-[0.08em] text-label-tertiary">HeyPsych Practice Architect · decision sheet · {printedOn}</p>
        <p className="mt-1 text-[11px] text-label-tertiary">A model, not a forecast. Figures marked as examples are HeyPsych’s, not yours. Worked out at heypsych.com/architect.</p>
      </div>

      <div className="mx-auto grid max-w-[1320px] grid-cols-[minmax(0,1fr)] gap-x-14 px-5 pb-24 pt-6 [grid-template-areas:'main'_'rail'] sm:px-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:[grid-template-areas:'main_rail'] print:block print:px-0">
        <div className="min-w-0 [grid-area:main]">
          {intentionId === "software" && (
            <div className="print:hidden">
              <SoftwareIntake displayMap={displayMap} current={current} note={intakeNote} onAdd={(slug) => setCurrentTools([...current.map((c) => c.slug), slug])} onRemove={(slug) => setCurrentTools(current.map((c) => c.slug).filter((s) => s !== slug))} />
            </div>
          )}

          {intentionId === "choose-tool" ? (
            <div>
              {lastChange && (
                <div role="status" className="mb-6 flex items-center justify-between gap-3 border-b border-separator pb-3 text-[14px] text-label-secondary print:hidden">
                  <p>You {lastChange.phrase}. Everything has been worked out again.</p>
                  <button type="button" onClick={undo} className="rounded-full px-3 py-1.5 font-medium text-label-primary hover:bg-fill-quaternary">
                    Undo
                  </button>
                </div>
              )}
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">{heading.heading}</p>
              <h1 className="mt-2 font-display text-[34px] leading-[1.08] tracking-[-0.015em] text-label-primary sm:text-[42px]">
                {job ? `A tool for ${workName(job, project.profile)}` : "Choose a part of the work"}
              </h1>
              <p className="mt-2 text-[15px] text-label-secondary">
                {answers.identity.title}, {answers.identity.facets.join(" · ").toLowerCase()}.{" "}
                <button type="button" onClick={() => setSheet("details")} className="font-medium text-accent-700 underline decoration-accent-border underline-offset-4 print:hidden">
                  Change
                </button>
              </p>
              <div role="radiogroup" aria-label="Part of the work" className="mt-6 flex flex-wrap gap-2 print:hidden">
                {applicableJobs.map((id) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={id === job}
                    onClick={() => chooseJob(id)}
                    className={`rounded-full border px-3.5 py-1.5 text-[14px] transition-colors ${id === job ? "border-label-primary bg-label-primary text-white" : "border-separator bg-white text-label-primary hover:border-label-tertiary"}`}
                  >
                    {workName(id, project.profile).replace(/^./, (c) => c.toUpperCase())}
                  </button>
                ))}
              </div>
              {tools && job && (
                <p className="mt-6 max-w-[42rem] text-[16.5px] leading-relaxed text-label-primary">
                  {tools.current.length ? (
                    <>
                      {current.length ? "Today" : "In the setup HeyPsych starts from,"} {tools.current.map((s) => displayMap.get(s)?.name ?? s).join(" and ")} {tools.current.length === 1 ? "does" : "do"} this.{" "}
                    </>
                  ) : (
                    <>Nothing in {current.length ? "your tools" : "the setup HeyPsych starts from"} does this yet. </>
                  )}
                  {choiceAnswer}
                </p>
              )}
              {!current.length && (
                <p className="mt-3 text-[14px] text-label-secondary print:hidden">
                  <button type="button" onClick={() => setSheet("current")} className="font-medium text-accent-700 underline decoration-accent-border underline-offset-4">
                    Add the tools you use now
                  </button>{" "}
                  to compare against them rather than against the setup HeyPsych would start from.
                </p>
              )}
            </div>
          ) : (
            <PracticeHead {...viewProps} />
          )}

          {/* Side by side ---------------------------------------------------- */}
          <section aria-labelledby="compare-title" className="mt-14">
            <h2 id="compare-title" className="font-display text-[28px] leading-tight text-label-primary">
              {columns.length > 1 ? "Side by side" : "The figures"}
            </h2>
            <p className="mt-1.5 max-w-[42rem] text-[14px] leading-relaxed text-label-secondary">
              {answers.withheld
                ? "Each column is the whole practice worked out again. Until you set your visits and fees, it compares what runs the practice, not its money."
                : columns.length > 1
                  ? "Each column is the whole practice worked out again: its work, its tools and its money."
                  : "Add a version of the practice to compare: another way of being paid, another clinician, other tools, or a slower start."}
            </p>
            <div className="mt-6">
              <ScenarioTable heads={heads} rows={rows} onRemove={stopComparing} onUse={useScenario} onAdd={() => setSheet("compare")} canAdd={canAdd} />
            </div>
            <p className="mt-4 text-[12.5px] leading-relaxed text-label-tertiary">
              A model, not a forecast. Not modeled: income and self-employment tax, benefits you would pay yourself, how fast demand fills, and the wait to be credentialed with insurers.
            </p>
          </section>

          {/* What each version changes ------------------------------------------- */}
          {columns.length > 1 && (
            <section aria-labelledby="changes-title" className="mt-14">
              <h2 id="changes-title" className="font-display text-[28px] leading-tight text-label-primary">
                What each one changes
              </h2>
              <div className="mt-6 space-y-8">
                {columns.slice(1).map((c) => (
                  <div key={c.scenario!.id} className="border-t border-separator pt-5">
                    <h3 data-heading="sans" className="text-[16px] font-semibold text-label-primary">
                      If you {c.scenario!.phrase}
                    </h3>
                    {headlineOf(c.scenario!).length > 0 && (
                      <p className="mt-1 text-[14.5px] tabular-nums">
                        {headlineOf(c.scenario!).map((h, k) => (
                          <span key={h.text} className={h.tone === "better" ? "text-positive-700" : h.tone === "worse" ? "text-negative-600" : "text-label-secondary"}>
                            {k > 0 && <span className="text-label-quaternary"> · </span>}
                            {h.text}
                          </span>
                        ))}
                      </p>
                    )}
                    <div className="mt-3">
                      {/* The money is in the table; a slower start is all money, so its story says it in words. */}
                      <ChangeStory change={c.scenario!.change} compact topics={c.scenario!.kind === "pace" ? ["money", "unknowns", "steps"] : ["work", "tools", "unknowns", "steps"]} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* The practice, in detail ----------------------------------------------- */}
          <h2 className="mt-16 font-display text-[28px] leading-tight text-label-primary">{baseName === "Your plan" ? "Your plan, in detail" : `${baseName}, in detail`}</h2>
          <div className="mt-8 space-y-14">
            {/* On paper the table already carries capacity; the scale is for the screen. */}
            <div className="print:hidden">
              <CapacitySection answers={answers} ghost={null} />
            </div>
            <RunwaySection profile={before.project.profile} answers={answers} ghost={null} />
            <ToolsSection profile={before.project.profile} answers={answers} ghost={null} onOpen={openSheet} toolsNote={toolsNote} />
            <StepsSection profile={before.project.profile} answers={answers} onOpen={openSheet} />
            <div className="border-t border-separator pt-4">
              <ModelNote answers={answers} />
            </div>
          </div>
        </div>

        <aside className="mt-14 [grid-area:rail] lg:sticky lg:top-24 lg:mt-0 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:pb-8 print:mt-10 print:max-h-none print:overflow-visible">
          <SituationRail profile={before.project.profile} answers={answers} model={before.model} onNumbers={(next) => editNumbers(next, "changed a key number")} onOpen={openSheet} currentTools={currentNames} />
        </aside>
      </div>

      {sheet && !toolSlug && (
        <DepthSheet title={SHEET_TITLES[sheet] ?? ""} onClose={closeSheet} wide={sheet === "coverage" || sheet === "setups"}>
          {sheet === "compare" && (
            <ScenarioPicker
              items={pickerItems}
              onPick={(id) => {
                startComparing(id);
                setSheet(null);
                trackArchitectEvent("architect_setup_compare_open", { source: id });
              }}
            />
          )}
          {sheet === "numbers" && (
            <>
              {checkoutCancelled && <p role="status" className="mb-4 text-[14px] text-label-secondary">Checkout was cancelled and nothing was charged. Your practice and numbers are saved here.</p>}
              <EconomicsPanel project={project} model={before.model} displayMap={displayMap} onChange={(next) => editNumbers(next)} />
            </>
          )}
          {sheet === "setups" && (
            <SetupsPerspective
              project={project}
              metadataMap={metadataMap}
              displayMap={displayMap}
              catalogVersion={live.catalogVersion}
              onApply={(assignments, label) => {
                setSheet(null);
                become(label.replace(/^./, (c) => c.toLowerCase()), { ...project, assignments }, "setups");
              }}
            />
          )}
          {sheet === "plan" && world && <SetupPlan project={project} world={world} cost={before.model.cost} displayMap={displayMap} onSetTaskStatus={setTaskStatus} />}
          {sheet === "coverage" && (
            <PracticeMap
              map={before.map}
              colors={colors}
              displayMap={displayMap}
              onSelectLane={(slug) => setSheet(`tool:${slug}`)}
              onSelectStation={(id) => {
                setSheet(null);
                setStation(id as WorldObjectId);
              }}
            />
          )}
          {sheet === "details" && <PracticeOnboarding initialProfile={project.profile} onComplete={changeDetails} submitLabel="Update my practice" />}
          {sheet === "current" && (
            <SoftwareIntake displayMap={displayMap} current={current} note={intakeNote} onAdd={(slug) => setCurrentTools([...current.map((c) => c.slug), slug])} onRemove={(slug) => setCurrentTools(current.map((c) => c.slug).filter((s) => s !== slug))} />
          )}
        </DepthSheet>
      )}

      {toolLane && (
        <ProductInspector
          lane={toolLane}
          map={before.map}
          project={project}
          model={before.model}
          metadataMap={metadataMap}
          displayMap={displayMap}
          color={colors[toolLane.slug] ?? "#4F5D66"}
          now={now}
          previewingId={null}
          onPreview={(move: ArchitectureMove) => {
            const id = `adhoc:${move.id}`;
            setAdhocs((a) => ({ ...a, [id]: { phrase: move.label.replace(/^./, (c) => c.toLowerCase()), name: move.label, project: move.project } }));
            startComparing(id);
            setSheet(null);
          }}
          onClose={closeSheet}
        />
      )}

      <ObjectInspector
        object={stationState}
        fingerprint={before.model.fingerprint}
        metadataMap={metadataMap}
        displayMap={displayMap}
        consensus={live.consensus}
        isLoadingProducts={isInitialLoading}
        assignedSlugs={project.assignments.map((a) => a.productSlug)}
        onClose={() => setStation(null)}
        onSelectProduct={(option) => {
          const plan = planSelection(option);
          if (!plan) return;
          setHistory((h) => [...h.slice(-11), { phrase: `chose ${option.productName}`, saved: saveOf(project) }]);
          if (plan.replaced) removeProductFromCapabilities(plan.replaced.productSlug, plan.replaced.capabilityIds);
          assignProduct(plan.assignment);
          setLastChange({ phrase: `chose ${option.productName} for ${stationState?.definition.name.toLowerCase()}` });
          trackArchitectEvent(plan.replaced ? "architect_product_replace" : "architect_product_add", { productSlug: option.productSlug, previousProductSlug: plan.replaced?.productSlug });
        }}
        previewSelection={previewSelection}
        onRemoveProduct={(slug) => {
          if (!stationState) return;
          record(`removed a tool from ${stationState.definition.name.toLowerCase()}`);
          removeProductFromCapabilities(slug, stationState.definition.capabilityIds);
        }}
        objectNamesByProduct={new Map(before.map.lanes.map((l) => [l.slug, l.carries.map((id) => before.map.stations.find((s) => s.objectId === id)?.name ?? id)]))}
        onMarkHandledElsewhere={() => {
          record(`marked ${stationState?.definition.name.toLowerCase()} as handled elsewhere`);
          stationTargets().forEach((capabilityId) => recordDecision({ capabilityId, decision: "handled-elsewhere" }));
        }}
        onMarkNotNeeded={() => {
          record(`marked ${stationState?.definition.name.toLowerCase()} as not needed`);
          stationTargets().forEach((capabilityId) => recordDecision({ capabilityId, decision: "not-needed" }));
        }}
        onClearDecision={() => {
          record(`reopened ${stationState?.definition.name.toLowerCase()}`);
          stationTargets().forEach((capabilityId) => clearDecision(capabilityId));
        }}
        onKeepSuggestion={(slug) => {
          confirmSuggestion(slug);
          trackArchitectEvent("architect_recommendation_accepted", { productSlug: slug, recommendationType: "primary" });
        }}
      />
    </div>
  );
}
