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
import { Armchair, ArrowRight, ChevronDown, Columns3, Laptop, Layers, Printer, Receipt, ShieldCheck, SlidersHorizontal, Users, Video, Wallet, X } from "lucide-react";
import Link from "next/link";
import type { JourneyStageId, MapStation } from "@/domains/architect/world/practice-map";
import { ConsequenceBar, FunctionRow, OptionCards, plainFragment, SalaryInline, STAGE_UI, StageStrip, stageStatus, type OptionCard } from "./Blueprint";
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
import { approx, ModelNote, RunwaySection, StepsSection, type SheetId } from "./PracticeView";
import { DepthSheet } from "./DepthSheet";
import { SoftwareIntake } from "./SoftwareIntake";
import { ScenarioTable, type ScenarioHead } from "./ScenarioTable";
import { ScenarioPicker, type PickerItem } from "./ScenarioPicker";
import { useWhatIfs, type WhatIfRow } from "./useWhatIfs";
import { Wordmark } from "@/components/brand/Wordmark";

const ALL_OBJECT_CAPABILITIES: ReadonlySet<string> = new Set(Object.values(WORLD_OBJECTS).flatMap((o) => o.capabilityIds));

const sameTools = (a: ToolAssignment[], b: ToolAssignment[]) => {
  const key = (list: ToolAssignment[]) => [...new Set(list.map((x) => x.productSlug))].sort().join("+");
  return key(a) === key(b);
};

type Saved = Pick<PracticeProject, "profile" | "assignments" | "economics" | "decisions" | "plan">;

const STAGE_INTENTION: Record<string, PlanIntention> = { new: "start", expanding: "add-clinician", updating: "software", established: "start" };

/** The what-ifs behind each stage's choices (delivery, payment, team), in the order they are offered. */
const STAGE_WHATIFS = {
  care: ["delivery:in-person", "delivery:telehealth", "delivery:hybrid"],
  paid: ["payment:cash", "payment:both", "payment:insurance"],
  run: ["team:+1", "team:-1"],
} as const;

/** How an uncarried function reads on paper. */
const PRINT_STATE: Record<MapStation["state"], string> = {
  supported: "Covered",
  partial: "Partly covered",
  open: "Not decided",
  elsewhere: "Handled outside software",
  "not-needed": "Not needed",
  external: "Arranged outside software",
};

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
  const [stageSel, setStageSel] = useState<JourneyStageId | null>(null);
  const [option, setOption] = useState<string | null>(null);
  const pendingPlan = useRef<{ id: PlanIntention; profile: Partial<PracticeProfile>; job?: WorldObjectId } | null>(null);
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

  // The choices the stages offer are worked out right after anything being compared, so a choice is ready when it is picked.
  const stageFirst = stageSel === "paid" ? STAGE_WHATIFS.paid : stageSel === "run" ? STAGE_WHATIFS.run : STAGE_WHATIFS.care;
  const whatIfs = useWhatIfs({ project: active ? project : null, before, ctx, catalogVersion: live.catalogVersion, compose, first: [...compared, ...stageFirst, ...STAGE_WHATIFS.care, ...STAGE_WHATIFS.paid, ...STAGE_WHATIFS.run] });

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
    (id: PlanIntention, role: ClinicalRole, shape: Partial<PracticeProfile> = {}, job?: WorldObjectId) => {
      if (!project) return;
      const stamp = new Date().toISOString();
      const profile = { ...startingProfile(id, role), ...shape };
      const base: PracticeProject = { ...project, profile, assignments: [], decisions: [], economics: undefined, setupTasks: [], onboardingComplete: true, plan: { intention: id, startedAt: stamp, ...(job ? { job } : {}) } };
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

  // The confirmation with Undo stays long enough to act on, then steps aside so it does not cover the page.
  useEffect(() => {
    if (!lastChange) return;
    const t = window.setTimeout(() => setLastChange(null), 12000);
    return () => window.clearTimeout(t);
  }, [lastChange]);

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
      // The job a tool is for, carried from an area of the landscape (an unknown one falls back to the first job).
      const job = params.get("job");
      pendingPlan.current = { id: plan, profile: shape, ...(plan === "choose-tool" && job && /^[a-z_]{2,40}$/.test(job) ? { job: job as WorldObjectId } : {}) };
      // Used once: a later "New decision" must not start it again.
      for (const k of ["plan", "size", "payment", "delivery", "services", "job"]) params.delete(k);
      const rest = params.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
    }
  }, []);
  useEffect(() => {
    if (!project || !ready || !pendingPlan.current) return;
    const p = pendingPlan.current;
    if (project.onboardingComplete) {
      // A saved practice is kept. On a saved choose-a-tool decision, a link for one job moves the decision to it.
      if (p.job && project.plan?.intention === "choose-tool" && project.plan.job !== p.job) {
        pendingPlan.current = null;
        replacePractice({ plan: { ...project.plan, job: p.job } });
      }
      return;
    }
    pendingPlan.current = null;
    startPlan(p.id, (p.profile.roles?.[0] as ClinicalRole | undefined) ?? "therapist", p.profile, p.job);
  }, [project, ready, startPlan, replacePractice]);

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
  const adoptScenario = (id: string) => {
    const s = scenarios.get(id);
    if (s && !s.stale) become(s.phrase, s.project, `compare:${id}`);
  };
  const stopComparing = (id: string) => setCompared((c) => c.filter((x) => resolve(x) !== id));
  const startComparing = (id: string) => setCompared((c) => [...c.filter((x) => resolve(x) !== id), id].slice(-MAX_COMPARED));
  const numberCard = (big: React.ReactNode, label: string, note?: string, action?: React.ReactNode) => (
    <div className="flex flex-col rounded-[24px] bg-white p-5 ring-1 ring-separator">
      <p className="hp-title text-[34px] tabular-nums sm:text-[40px]">{big}</p>
      <p className="mt-1.5 text-[14.5px] font-medium text-label-primary">{label}</p>
      {note && <p className="mt-1 text-[13px] leading-snug text-label-secondary">{note}</p>}
      {action && <div className="mt-auto pt-3">{action}</div>}
    </div>
  );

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
    const n = s.after.model.headcount;
    const cost = (m: typeof before.model) => (m.cost.knownMaxMonthlyCents > m.cost.knownMonthlyCents ? `${formatDollars(m.cost.knownMonthlyCents)} to ${formatDollars(m.cost.knownMaxMonthlyCents)}` : formatDollars(m.cost.knownMonthlyCents));
    const pace = (x: number | null) => (x === null ? "Never" : `${x.toFixed(1)} a week`);
    // What hiring changes first: the sessions the practice must hold and what its tools cost at the new headcount; the full-caseload year comes last, with what it leaves out.
    return (
      <div className="grid gap-3 md:grid-cols-3">
        {numberCard(pace(fa.breakEven.sessionsPerWeek), `Held sessions to break even with ${n} clinicians`, `${pace(fb.breakEven.sessionsPerWeek)} now, across the practice at this mix of fees and costs.`)}
        {numberCard(cost(s.after.model), `Software a month with ${n} clinicians`, `${cost(before.model)} now. Each tool priced at the new headcount, from its published plans.`)}
        {numberCard(
          `${approx(Math.abs(delta), examples)} ${delta >= 0 ? "more" : "less"}`,
          "A year at full caseloads, for the practice",
          `After paying them ${payText}${payIsExample ? " (an example)" : ""}, before tax, with them fully booked from their first month. Not included: the months a caseload takes to fill${contractor ? ", an employee’s payroll tax and benefits" : ""}, another room, your time to supervise.`
        )}
      </div>
    );
  })();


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

  // --- The blueprint ---------------------------------------------------------------
  const p = before.project.profile;
  const map = before.map;
  const headcount = answers.headcount;
  const stageOfJob = job ? map.stages.find((st) => st.stations.some((x) => x.objectId === job))?.id : undefined;
  const firstOpen = map.stages.find((st) => stageStatus(st).open)?.id;
  const selectedStage: JourneyStageId = stageSel ?? (intentionId === "choose-tool" && stageOfJob ? stageOfJob : intentionId === "add-clinician" ? "run" : (firstOpen ?? "care"));
  const stage = map.stages.find((st) => st.id === selectedStage) ?? map.stages[0];
  const names = new Map(map.lanes.map((l) => [l.slug, l.name]));
  const metaOf = (id: string) => {
    const sc = scenarios.get(id);
    // Everything has been worked out and this version is not among them: say so rather than spin.
    if (!sc && !whatIfs.pending) return "Not offered for this plan";
    if (!sc || sc.stale) return "Working it out…";
    const h = headlineOf(sc)[0];
    return h ? plainFragment(h.text) : undefined;
  };
  const card = (id: string, label: string, note: string, icon: OptionCard["icon"], current: boolean): OptionCard => ({ id, label, note, icon, current, ready: current || (!!scenarios.get(id) && !scenarios.get(id)!.stale), meta: current ? undefined : metaOf(id) });
  const delivery = p.delivery ?? "hybrid";
  const payment = p.payment ?? "cash";
  const stageOptions: { title: string; subtitle?: string; options: OptionCard[] } | null =
    intentionId === "choose-tool" && tools && stage.id === stageOfJob
      ? {
          title: job ? `A tool for ${workName(job, p)}` : "Choose a tool",
          subtitle: "Each option is the whole practice with it, so what it covers, replaces and costs is counted.",
          options: [
            { id: "current-tool", label: tools.currentFit.length ? tools.currentFit.map((f) => f.name).join(" and ") : "Nothing yet", note: current.length ? "What you use now" : "In the setup HeyPsych starts from", current: true, ready: true },
            ...tools.options.slice(0, 2).map((o) => card(o.id, o.name, `${o.fitTier === "strong" ? "Strong" : o.fitTier === "good" ? "Good" : o.fitTier === "possible" ? "Possible" : "Weak"} fit${o.replaces.length ? `, in place of ${o.replaces.map((slug) => displayMap.get(slug)?.name ?? slug).join(" and ")}` : tools.current.length ? ", added beside" : ""}`, undefined, false)),
          ],
        }
      : stage.id === "care"
        ? {
            title: "How you see clients",
            options: [
              card("delivery:in-person", "In person", "See clients in your office", Armchair, delivery === "in-person"),
              card("delivery:telehealth", "Online", "See clients by secure video", Video, delivery === "telehealth"),
              card("delivery:hybrid", "Both", "In person and online", Laptop, delivery === "hybrid"),
            ],
          }
        : stage.id === "paid"
          ? {
              title: "How clients pay",
              options: [
                card("payment:cash", "Private pay", "Clients pay you directly", Wallet, payment === "cash"),
                card("payment:both", "Both", "Private pay and insurance", Receipt, payment === "both"),
                card("payment:insurance", "Insurance", "Insurers pay, at their rates", ShieldCheck, payment === "insurance"),
              ],
            }
          : stage.id === "run"
            ? {
                title: "Who works here",
                options: [
                  ...(headcount > 1 ? [card("team:-1", "One fewer", `${headcount - 1} clinician${headcount - 1 === 1 ? "" : "s"}`, Users, false)] : []),
                  { id: "team:now", label: `${headcount} clinician${headcount === 1 ? "" : "s"}`, note: "As planned", icon: Users, current: true, ready: true },
                  card("team:+1", "Add a clinician", `${headcount + 1} clinicians`, Users, false),
                ],
              }
            : (() => {
                const versions = [...scenarios.values()].filter((x) => x.kind === "tools" && !x.id.startsWith("adhoc:")).slice(0, 2);
                return versions.length
                  ? { title: "Other ways to run this", subtitle: "Whole setups HeyPsych compared for this practice.", options: [{ id: "tools:now", label: "Your tools now", note: "As planned", icon: Laptop, current: true, ready: true }, ...versions.map((v) => card(v.id, v.name, v.detail ?? "A different set of tools", Laptop, false))] }
                  : null;
              })();
  const considered = option ? scenarios.get(option) : undefined;
  // The considered version's own answers (same engines), for the month-by-month simulation.
  const consideredAnswers = considered && !considered.stale ? (answerPractice(considered.after.project, considered.after.model, considered.after.map) as PracticeAnswers) : null;
  const opening = p.stage === "new" || p.stage === undefined;
  const software = answers.software;
  const softwareText = software.knownMaxMonthlyCents > software.knownMonthlyCents ? `${formatDollars(software.knownMonthlyCents)} to ${formatDollars(software.knownMaxMonthlyCents)}` : formatDollars(software.knownMonthlyCents);
  const f = answers.figures;
  const examples = answers.certainty.examples.length > 0;
  const salary = answers.salary;

  // The year at a full caseload is context, not the answer: one line under the figures, with what it leaves out.
  const fullYear = f ? (
    <p className="mt-3 px-1 text-[14px] leading-relaxed text-label-secondary">
      At a full caseload: <span className="font-semibold text-label-primary tabular-nums">{approx(f.annual.operatingProfitCents, examples)} a year</span> of operating profit, before income and self-employment tax and before costs not entered. A full caseload takes time to build and is not a forecast.
    </p>
  ) : null;

  const numbers = answers.withheld ? (
    <div className="rounded-[24px] bg-white p-6 ring-1 ring-separator">
      <p className="hp-title text-[30px]">Your visits and fees decide this</p>
      <p className="mt-2 max-w-[44rem] text-[15px] leading-relaxed text-label-secondary">{answers.withheld}</p>
      <button type="button" onClick={() => setSheet("numbers")} className="mt-4 rounded-full bg-evergreen-800 px-5 py-2.5 text-[14.5px] font-semibold text-white hover:bg-evergreen-900">
        Set visits and fees
      </button>
    </div>
  ) : !f ? null : intentionId === "leave-job" ? (
    <div>
      <div className="grid gap-3 md:grid-cols-2">
        {salary
          ? numberCard(salary.levelMonth !== null ? `Month ${salary.levelMonth}` : "Not in 2 years", "When your practice draws level with your job", "It has paid back its setup costs and every month of salary you gave up, before income tax, self-employment tax and the benefits a job pays for.")
          : numberCard("Your salary?", "Add what your job pays to see when you would draw level", undefined, <SalaryInline onSet={setSalary} />)}
        {salary ? numberCard(approx(salary.savingsNeededCents, examples), "Savings to keep your salary until then", f.startup.reserveCents > 0 ? `Including a ${formatDollars(f.startup.reserveCents)} reserve.` : undefined, <SalaryInline onSet={setSalary} initial={salary.targetAnnualCents} />) : numberCard(approx(f.startup.totalCents, examples), "To open", "Setup, the shortfall while the caseload fills, and a reserve.")}
      </div>
      {fullYear}
    </div>
  ) : intentionId === "add-clinician" && addLead ? (
    addLead
  ) : intentionId === "software" || intentionId === "choose-tool" ? null : (
    <div>
      <div className={`grid gap-3 ${opening ? "md:grid-cols-2" : ""}`}>
        {opening && numberCard(approx(f.startup.totalCents, examples), "To open", `Setup ${formatDollars(f.startup.oneTimeCents)}${f.startup.reserveCents ? `, a ${formatDollars(f.startup.reserveCents)} reserve` : ""}${f.startup.rampShortfallCents ? ` and ${formatDollars(f.startup.rampShortfallCents)} while the caseload fills` : ""}.`)}
        {numberCard(f.breakEven.sessionsPerWeek === null ? "Never" : `${f.breakEven.sessionsPerWeek.toFixed(1)} a week`, "Held sessions to break even", "Every cost covered, at this mix of fees and costs. Your own pay comes on top.")}
      </div>
      {fullYear}
    </div>
  );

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
        <div className="flex items-end justify-between gap-6 border-b border-separator pb-3">
          <Wordmark size={18} />
          <p className="text-[11px] uppercase tracking-[0.08em] text-label-tertiary">Practice Architect · decision sheet · {printedOn}</p>
        </div>
        <p className="mt-2 text-[11px] text-label-tertiary">A model, not a forecast. Figures marked as examples are HeyPsych’s, not yours. Worked out at heypsych.com/architect.</p>
      </div>

      <div className="mx-auto max-w-[1320px] px-5 pb-24 pt-5 sm:px-8 print:px-0">
        {/* The change just made, with Undo, held at the bottom of the screen: wherever the change was made, the way back is in view. */}
        {lastChange && (
          <div role="status" className="hp-panel-in fixed inset-x-3 bottom-[84px] z-40 mx-auto flex max-w-[560px] items-center justify-between gap-3 rounded-[18px] bg-evergreen-900 py-2.5 pl-4 pr-2 text-[14px] text-white shadow-floating sm:bottom-6 print:hidden">
            <p className="min-w-0">
              You {lastChange.phrase}. <span className="text-white/70">Everything has been worked out again.</span>
            </p>
            <span className="flex shrink-0 items-center gap-2">
              <button type="button" onClick={undo} className="rounded-full bg-white/10 px-4 py-2 font-semibold text-white hover:bg-white/20">
                Undo
              </button>
              <button type="button" onClick={() => setLastChange(null)} aria-label="Dismiss" className="rounded-full p-2.5 text-white/70 hover:bg-white/10 hover:text-white">
                <X aria-hidden className="h-4 w-4" />
              </button>
            </span>
          </div>
        )}

        {/* The decision and the practice -------------------------------------------------- */}
        <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="min-w-0">
            <p className="hp-eyebrow">{heading.heading}</p>
            <h1 className="hp-title mt-2 text-[38px] sm:text-[52px]">{intentionId === "choose-tool" && job ? `A tool for ${workName(job, p)}` : answers.identity.title.replace(/^./, (c) => c.toUpperCase())}</h1>
            <p className="mt-2 text-[15.5px] text-label-secondary">
              {answers.identity.facets.join(" · ")}
              <span className="print:hidden">
                {" · "}
                <button type="button" onClick={() => setSheet("details")} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
                  Change
                </button>
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <button type="button" onClick={() => setSheet("numbers")} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[14.5px] font-semibold text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
              <SlidersHorizontal aria-hidden className="h-4 w-4" /> Edit assumptions
            </button>
            <button type="button" onClick={() => setSheet("compare")} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[14.5px] font-semibold text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
              <Columns3 aria-hidden className="h-4 w-4" /> Compare versions{columns.length > 1 ? ` · ${columns.length - 1}` : ""}
            </button>
          </div>
        </header>

        {intentionId === "software" && (
          <div className="mt-6 rounded-[24px] bg-white p-5 ring-1 ring-separator sm:p-6 print:hidden">
            <SoftwareIntake displayMap={displayMap} current={current} note={intakeNote} onAdd={(slug) => setCurrentTools([...current.map((c) => c.slug), slug])} onRemove={(slug) => setCurrentTools(current.map((c) => c.slug).filter((s) => s !== slug))} />
          </div>
        )}

        {intentionId === "choose-tool" && (
          <div className="mt-6">
            <div role="radiogroup" aria-label="Part of the work" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 print:hidden [&::-webkit-scrollbar]:hidden">
              {applicableJobs.map((id) => (
                <button key={id} type="button" role="radio" aria-checked={id === job} onClick={() => { chooseJob(id); setOption(null); setStageSel(null); }} className={`shrink-0 rounded-full px-3.5 py-2 text-[14px] transition-colors ${id === job ? "bg-evergreen-800 font-medium text-white" : "bg-white text-label-primary ring-1 ring-separator hover:ring-evergreen-300"}`}>
                  {workName(id, p).replace(/^./, (c) => c.toUpperCase())}
                </button>
              ))}
            </div>
            {tools && job && (
              <p className="mt-5 max-w-[52rem] text-[16.5px] leading-relaxed text-label-primary">
                {tools.current.length ? (
                  <>
                    {current.length ? "Today" : "In the setup HeyPsych starts from,"} {tools.current.map((slug) => displayMap.get(slug)?.name ?? slug).join(" and ")} {tools.current.length === 1 ? "does" : "do"} this.{" "}
                  </>
                ) : (
                  <>Nothing in {current.length ? "your tools" : "the setup HeyPsych starts from"} does this yet. </>
                )}
                {choiceAnswer}
              </p>
            )}
            {!current.length && (
              <p className="mt-2 text-[14px] text-label-secondary print:hidden">
                <button type="button" onClick={() => setSheet("current")} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
                  Add the tools you use now
                </button>{" "}
                to compare against them instead.
              </p>
            )}
          </div>
        )}

        {numbers && <section aria-label="What it means for you" className="mt-8">{numbers}</section>}
        {/* The money over time, simulated by the economics engine. While a choice is being considered, its
            version is drawn and the plan as it stands is the comparison, so the consequence is visible, not described. */}
        {opening && f && !answers.withheld && intentionId !== "choose-tool" && intentionId !== "software" && (
          <section aria-labelledby="runway-title" className="mt-6 rounded-[24px] bg-white p-5 ring-1 ring-separator sm:p-6 print:hidden">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id="runway-title" data-heading="sans" className="text-[17px] font-semibold text-label-primary">
                The first two years, month by month
              </h2>
              {consideredAnswers && considered && <p className="text-[13px] font-medium text-sky-800">If you {considered.phrase}, compared with your plan now</p>}
            </div>
            <div className="mt-3">
              <RunwaySection profile={consideredAnswers && considered ? considered.after.project.profile : p} answers={consideredAnswers ?? answers} ghost={consideredAnswers ? answers : null} showLabel={false} />
            </div>
          </section>
        )}

        {/* The practice, stage by stage ------------------------------------------------------ */}
        <section aria-labelledby="blueprint-title" className="mt-12 print:hidden">
          <h2 id="blueprint-title" className="hp-heading text-[26px] sm:text-[30px]">
            The practice, stage by stage
          </h2>
          <div className="mt-5">
            <StageStrip
              map={map}
              selected={selectedStage}
              onSelect={(id) => {
                setStageSel(id);
                setOption(null);
              }}
            />
          </div>

          <div key={stage.id} className="hp-panel-in mt-6 grid gap-8 rounded-[28px] bg-white p-5 ring-1 ring-separator sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-12">
            <div>
              <h3 className="hp-heading text-[26px]">{STAGE_UI[stage.id].title}</h3>
              <p className="mt-1 text-[14.5px] text-label-secondary">{STAGE_UI[stage.id].note}.</p>
              {stageStatus(stage).action && <p className="mt-2.5 inline-flex rounded-full bg-caution-50 px-2.5 py-1 text-[12.5px] font-medium text-caution-800 ring-1 ring-caution-200 sm:hidden">{stageStatus(stage).action}</p>}
              <ul className="mt-3 divide-y divide-separator">
                {stage.stations.map((st) => (
                  <FunctionRow key={st.objectId} station={st} names={names} onChange={() => setStation(st.objectId)} />
                ))}
              </ul>
            </div>
            <div className="lg:border-l lg:border-separator lg:pl-12">
              {stageOptions ? (
                <OptionCards title={stageOptions.title} subtitle={stageOptions.subtitle} options={stageOptions.options} selected={option} onSelect={(id) => setOption(id || null)} />
              ) : (
                <div>
                  <h3 data-heading="sans" className="text-[17px] font-semibold text-label-primary">
                    Choosing tools here
                  </h3>
                  <p className="mt-1 text-[14px] leading-relaxed text-label-secondary">Choose or change the tool for any function on the left; each choice shows its price and what else it covers before you keep it.</p>
                  <Link href={`/practice#${selectedStage === "found" ? "being-found" : "scheduling"}`} className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
                    See every option in the landscape <ArrowRight aria-hidden className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          {considered && !considered.stale && (
            <ConsequenceBar
              phrase={considered.phrase}
              change={considered.change}
              headline={headlineOf(considered)}
              withheld={!!answers.withheld}
              onUse={() => {
                adoptScenario(considered.id);
                setOption(null);
              }}
              onCompare={() => {
                startComparing(considered.id);
                setSheet("compare");
              }}
              onClose={() => setOption(null)}
            />
          )}
        </section>

        {/* On paper: every stage at once, what runs each part of the work. */}
        <section aria-label="The practice, stage by stage" className="hidden print:mt-8 print:block">
          <h2 className="hp-heading text-[24px]">The practice, stage by stage</h2>
          <div className="mt-3 grid grid-cols-2 gap-x-10 gap-y-5">
            {map.stages.map((st) => (
              <div key={st.id} className="break-inside-avoid">
                <h3 data-heading="sans" className="text-[15px] font-semibold text-label-primary">
                  {STAGE_UI[st.id].title}
                  <span className="font-normal text-label-tertiary"> · {STAGE_UI[st.id].note}</span>
                </h3>
                <ul className="mt-1.5 space-y-1 text-[13px]">
                  {st.stations.map((station) => (
                    <li key={station.objectId} className="flex justify-between gap-4 border-b border-separator pb-1">
                      <span className="text-label-primary">{station.name}</span>
                      <span className="text-right text-label-secondary">
                        {station.carriers.length ? station.carriers.map((c) => names.get(c) ?? c).join(", ") : PRINT_STATE[station.state]}
                        {station.state === "partial" ? " (partly)" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* What runs it, and what it takes ------------------------------------------------------- */}
        <section aria-label="Software and setup" className="mt-8 flex flex-col gap-4 rounded-[24px] bg-ivory px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="flex items-center gap-4">
            <Layers aria-hidden className="h-7 w-7 shrink-0 text-evergreen-700" />
            <div>
              <p className="text-[17px] font-semibold text-label-primary">
                Software <span className="font-normal text-label-secondary">· {softwareText} a month{software.unpriced ? ` + ${software.unpriced} without a published price` : ""}</span>
              </p>
              <p className="text-[13px] text-label-secondary">From each tool’s lowest to highest published plan, at this headcount. {answers.roster.length} tools.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <button type="button" onClick={() => setSheet("current")} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
              Set your tools
            </button>
            <button type="button" onClick={() => setSheet("plan")} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[14px] font-semibold text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
              The setup plan · {answers.steps.total} steps
            </button>
            <button type="button" onClick={() => setSheet("setups")} className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[14px] font-medium text-evergreen-800 hover:bg-white">
              Every complete setup
            </button>
          </div>
        </section>
        {toolsNote && <p className="mt-2 px-1 text-[12.5px] text-label-tertiary print:hidden">{toolsNote} No vendor pays to appear or rank in Practice Architect.</p>}

        {/* On paper: the comparison and the steps. */}
        <div className="hidden print:mt-8 print:block">
          <ScenarioTable heads={heads} rows={rows} onRemove={() => undefined} onUse={() => undefined} onAdd={() => undefined} canAdd={false} />
          <div className="mt-8">
            <StepsSection profile={p} answers={answers} onOpen={openSheet} />
          </div>
          <div className="mt-6">
            <ModelNote answers={answers} />
          </div>
        </div>
        <p className="mt-10 max-w-[52rem] text-[12.5px] leading-relaxed text-label-tertiary">
          A model, not a forecast: estimates from your assumptions, not income you will receive. Not modeled: income and self-employment tax, benefits you would pay yourself, how fast demand fills, and the wait to be credentialed with insurers.
        </p>
      </div>

      {sheet && !toolSlug && (
        <DepthSheet title={SHEET_TITLES[sheet] ?? ""} onClose={closeSheet} wide={sheet === "coverage" || sheet === "setups" || sheet === "compare" || sheet === "numbers"}>
          {sheet === "compare" && (
            <div>
              <p className="max-w-[44rem] text-[14px] leading-relaxed text-label-secondary">
                {answers.withheld ? "Each column is the whole practice worked out again. Until you set your visits and fees, it compares what runs the practice, not its money." : "Each column is the whole practice worked out again: its work, its tools and its money. Rows that read the same in every column step aside."}
              </p>
              <div className="mt-5">
                <ScenarioTable heads={heads} rows={rows} onRemove={stopComparing} onUse={(id) => { adoptScenario(id); setSheet(null); }} onAdd={() => undefined} canAdd={false} />
              </div>
              {canAdd && (
                <div className="mt-10 border-t border-separator pt-6">
                  <h3 data-heading="sans" className="text-[17px] font-semibold text-label-primary">
                    Add a version to compare
                  </h3>
                  <div className="mt-3">
                    <ScenarioPicker
                      items={pickerItems}
                      onPick={(id) => {
                        startComparing(id);
                        trackArchitectEvent("architect_setup_compare_open", { source: id });
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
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
