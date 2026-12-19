"use client";

/**
 * Practice Architect: design a practice as a living object.
 *
 * The practice is the subject: a model of it (its five domains on a ring
 * around its room: Access, Intake, Billing, Operations, Care) beside one
 * panel. A first visit opens on a worked example practice, labelled as
 * one; the panel says what it earns, the first thing still to decide and
 * the few decisions that matter for it. Choosing a domain shows what runs
 * it, its numbers and the changes it involves. Choosing a change previews
 * it across the practice: the domains it reaches light up on the model and
 * the panel gives the figure it moves, what changes where, what it takes
 * and what is not known, before anything is applied. Applying can be
 * undone; comparing puts versions side by side; the calculation and the
 * Blueprint hold the detail. On phones and tablets the panel is a sheet at
 * the bottom of the model.
 *
 * Orchestration only. Needs, tools, money, comparisons and explanations all
 * come from the domain: the plan module over the relevance engine, the
 * architecture optimizer, the recommendation engine, the cost and economics
 * engines and the setup plan.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import type { JourneyStageId } from "@/domains/architect/world/practice-map";
import { useArchitectProducts } from "@/domains/architect/hooks/useArchitectProducts";
import type { ClinicalRole } from "@/domains/architect/schemas/fingerprint";
import type { CapabilityId } from "@/domains/architect/schemas/lifecycle";
import type { PlanIntention, PracticePlan, PracticeProfile, PracticeProject, ToolAssignment } from "@/domains/architect/schemas/practice-project";
import { WORLD_OBJECTS, type WorldObjectId } from "@/domains/architect/world/object-registry";
import { isCapabilityApplicable } from "@/domains/architect/adapters/profile-to-fingerprint";
import { deriveWorldState } from "@/domains/architect/world/world-state";
import { gapFillCapabilities, reconcileCoverage } from "@/domains/architect/world/coverage";
import { composeMove, withProductSet, type ArchitectureMove } from "@/domains/architect/services/architecture-moves";
import { recommendProductsForCapabilities, type ProductOption } from "@/domains/architect/services/capability-recommendation-service";
import { withProductAssigned, withoutProductOnCapabilities, type SelectionPlan } from "@/domains/architect/services/selection-preview";
import type { ProductCostResult } from "@/domains/architect/engines/cost-engine";
import {
  answerPractice,
  bestVersionId,
  bucketFor,
  CHOOSABLE_JOBS,
  choiceRows,
  compareScenarios,
  consequenceView,
  DELIVERY_WORDS,
  domainStatus,
  domainWork,
  entry as entryById,
  entryFromParam,
  entryOf,
  entryProfile,
  explainChange,
  unresolvedItems,
  intention as intentionOf,
  PAYMENT_WORDS,
  previewSummary,
  priceRangeText,
  RING,
  previewTitle,
  shortWhatIf,
  snapshotOf,
  toolOptions,
  videoStatus,
  videoStatusText,
  withHeadcount,
  withProfile,
  workName,
  type EntryContract,
  type EntryId,
  type PracticeAnswers,
  type PracticeChange,
  type PracticeSnapshot,
  type ToolChoice,
  type WhatIfKind,
} from "@/domains/architect/plan";
import { trackArchitectEvent } from "@/domains/architect/analytics";
import { markFirstInteraction } from "@/components/path/analytics";
import { confirmAssumption, formatDollars, formatSessions, markEntered, monthlyOperatingProfitCents, type EconomicsAssumptions } from "@/domains/practice-economics";
import { ROLE_CHOICES } from "@/domains/architect/plan";
import { CLINICIAN_JOBS } from "@/domains/tools/clinician-hub/model";
import { useFlag } from "@/lib/live/client";
import { environmentFor } from "@/lib/illustrations/practice-environments";
import { PracticeModel, type ModelDomain } from "@/components/practice-canvas/PracticeModel";
import { PracticeEnvironment } from "@/components/practice-canvas/PracticeEnvironment";
import { usePracticeProject } from "../world/usePracticeProject";
import { PracticeOnboarding } from "../world/PracticeOnboarding";
import { EconomicsPanel } from "../world/EconomicsPanel";
import { SetupsPerspective } from "../world/SetupsPerspective";
import { SetupPlan } from "../world/SetupPlan";
import { PracticeMap } from "../studio/PracticeMap";
import { ProductInspector } from "../studio/ProductInspector";
import { assignLaneColors } from "../studio/lane-colors";
import type { ArchitectLive } from "../studio/live";
import { DepthSheet } from "./DepthSheet";
import { SoftwareIntake } from "./SoftwareIntake";
import { ScenarioTable, type ScenarioHead } from "./ScenarioTable";
import { ScenarioPicker, type PickerItem } from "./ScenarioPicker";
import { useWhatIfs, type WhatIfRow } from "./useWhatIfs";
import { approx, SalaryInline } from "../workspace/AnswerBand";
import { ScenarioControls } from "../workspace/ScenarioControls";
import { stageNumbers, type StageNumber } from "../workspace/stage-numbers";
import { DOMAIN_ANGLE, plainFragment, STAGE_UI, STATE_WORDS } from "../workspace/stage-ui";
import { StudioHeader } from "../workspace/StudioHeader";
import { ContextPanel, type DecisionItem, type DomainModel, type FunctionModel, type OptionItem, type OverviewModel, type PanelActions, type PanelView, type PreviewModel } from "../workspace/ContextPanel";
import { BottomSheet } from "../workspace/BottomSheet";
import { StudioSkeleton } from "../workspace/StudioSkeleton";
import { BlueprintView } from "../workspace/BlueprintView";
import { ChangeCalculation, MODEL_NOTE, PracticeCalculation } from "../workspace/CalculationView";
import { DECISION_UI, decisionLists, decisionsMade } from "../workspace/decisions";

export type SheetId = "numbers" | "setups" | "plan" | "coverage" | "details" | "current" | "calculation" | `tool:${string}`;

const ALL_OBJECT_CAPABILITIES: ReadonlySet<string> = new Set(Object.values(WORLD_OBJECTS).flatMap((o) => o.capabilityIds));

const sameTools = (a: ToolAssignment[], b: ToolAssignment[]) => {
  const key = (list: ToolAssignment[]) => [...new Set(list.map((x) => x.productSlug))].sort().join("+");
  return key(a) === key(b);
};

type Saved = Pick<PracticeProject, "profile" | "assignments" | "economics" | "decisions" | "plan">;

/** Practices saved before plans had an intention open on the one their stage implies. */
const STAGE_INTENTION: Record<string, PlanIntention> = { new: "start", expanding: "add-clinician", updating: "software", established: "start" };

/** The what-ifs behind each domain's choices, worked out first so a choice is ready when it is picked. */
const STAGE_WHATIFS = {
  care: ["delivery:in-person", "delivery:telehealth", "delivery:hybrid"],
  paid: ["payment:cash", "payment:both", "payment:insurance"],
  run: ["team:+1", "team:-1"],
} as const;

/** Where each domain sits on the model, degrees clockwise from twelve (the approved design). */

const SHEET_TITLES: Record<string, string> = {
  numbers: "Every assumption in the model",
  setups: "Every complete setup for this practice",
  plan: "The setup plan",
  coverage: "Which tool does which part of the work",
  details: "The practice’s details",
  current: "Tools you use now",
  compare: "Side by side",
  calculation: "The calculation",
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

interface Preview {
  id: string;
  /** Where it was chosen: closing it returns there (the overview, or the domain it was chosen in). */
  from: "overview" | "domain";
  /** Opened for the question the clinician came with, not chosen on the page. */
  arrival?: boolean;
}

/** One name for a change wherever it appears: the decision, its preview and its column in Compare ("Accept insurance"). */
const nameOfWhatIf = (id: string, phrase: string) => previewTitle(id, shortWhatIf(id, phrase));

type PanelKind = "overview" | "domain" | "preview" | "function";

/**
 * Tablets and wider: the model beside the panel, so a previewed change and
 * the domains it lights are seen together. Phones: the panel is a sheet.
 */
function useWide(): boolean {
  return useSyncExternalStore(
    (on) => {
      const mq = window.matchMedia("(min-width: 768px)");
      mq.addEventListener("change", on);
      return () => mq.removeEventListener("change", on);
    },
    () => window.matchMedia("(min-width: 768px)").matches,
    () => true
  );
}

/** The window's size, kept current through resizes and turns of the phone. */
function useViewport(): { w: number; h: number } {
  const [v, setV] = useState(() => (typeof window === "undefined" ? { w: 1440, h: 900 } : { w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    let frame = 0;
    const on = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setV((p) => (p.w === window.innerWidth && p.h === window.innerHeight ? p : { w: window.innerWidth, h: window.innerHeight })));
    };
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);
  return v;
}

export function PlanStudio({ live }: { live: ArchitectLive }) {
  const compose = useFlag(live.draftFlag, "architect.draft-stack");
  const {
    project,
    isHydrated,
    saveStatus,
    replacePractice,
    setTaskStatus,
    reset,
    extendCoverage,
  } = usePracticeProject({ catalogVersion: live.catalogVersion });
  const { metadataMap, displayMap, isInitialLoading, error } = useArchitectProducts(live.catalogVersion);
  const ready = metadataMap.size > 0;
  const ctx = useMemo(() => ({ metadataMap, displayMap }), [metadataMap, displayMap]);
  const wide = useWide();
  const viewport = useViewport();

  const [compared, setCompared] = useState<string[]>([]);
  /** Changes made in the panel itself (a tool for one function, a tool removed, work marked outside software), each previewed first. */
  const [adhocs, setAdhocs] = useState<Record<string, { phrase: string; name: string; project: PracticeProject; kind?: WhatIfKind | "option"; group?: string }>>({});
  const [history, setHistory] = useState<{ phrase: string; saved: Saved }[]>([]);
  const [lastChange, setLastChange] = useState<{ phrase: string } | null>(null);
  const [sheet, setSheet] = useState<SheetId | "compare" | null>(null);
  const [station, setStation] = useState<WorldObjectId | null>(null);
  const [intakeNote, setIntakeNote] = useState<string | null>(null);
  const [checkoutCancelled, setCheckoutCancelled] = useState(false);
  const [stageSel, setStageSel] = useState<JourneyStageId | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  /** While previewing: a domain opened to see the change there. */
  const [drill, setDrill] = useState(false);
  const [view, setView] = useState<"design" | "blueprint">("design");
  const [printOnOpen, setPrintOnOpen] = useState(false);
  /** The panel view whose heading takes focus when it appears (it changed on the panel's own action). */
  const [focusPanel, setFocusPanel] = useState<PanelKind | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [calcFocus, setCalcFocus] = useState(false);
  const [announce, setAnnounce] = useState("");
  const pendingPlan = useRef<{ entry: EntryContract; profile: Partial<PracticeProfile>; job?: WorldObjectId } | null>(null);
  /** A version's own assumptions, set inside its preview (the practice as it is stays untouched). */
  const [scenarioEdits, setScenarioEdits] = useState<Record<string, EconomicsAssumptions>>({});
  /** The example practice opens once; a link's own practice, or a saved one, comes first. */
  const started = useRef(false);
  /** A product carried from its profile (`&product=`), to place in the practice as a preview. */
  const [placing, setPlacing] = useState<{ slug: string; notice?: string } | null>(null);
  const pendingView = useRef<"blueprint" | null>(null);
  const comparedFor = useRef<string | null>(null);
  const ledFor = useRef<string | null>(null);

  // --- The plan and the practice ----------------------------------------------
  const active = !!project && project.onboardingComplete && ready;
  const savedPlan = project?.plan ?? { intention: STAGE_INTENTION[project?.profile.stage ?? "new"] ?? "start" };
  const entry = entryOf(savedPlan);
  const intentionId: PlanIntention = entry.intention;
  const contract = intentionOf(intentionId);
  const before = useMemo(() => (active && project ? snapshotOf(project, metadataMap) : null), [active, project, metadataMap]);
  const answers = useMemo(() => (before ? answerPractice(before.project, before.model, before.map) : null), [before]);
  const world = useMemo(() => (project ? deriveWorldState(project) : null), [project]);
  const now = project?.updatedAt ?? "";

  const stageFirst = stageSel === "paid" ? STAGE_WHATIFS.paid : stageSel === "run" ? STAGE_WHATIFS.run : STAGE_WHATIFS.care;
  const whatIfs = useWhatIfs({
    project: active ? project : null,
    before,
    ctx,
    catalogVersion: live.catalogVersion,
    compose,
    first: [...entry.lead, ...compared, "payment:both", "delivery:hybrid", "team:+1", "pace:slower", ...stageFirst, ...STAGE_WHATIFS.care, ...STAGE_WHATIFS.paid, ...STAGE_WHATIFS.run],
  });

  // Choosing one tool: the part of the work, and the options for it.
  const applicableJobs = useMemo(() => (world ? CHOOSABLE_JOBS.filter((id) => world.byId.has(id)) : []), [world]);
  const job: WorldObjectId | null = intentionId === "choose-tool" ? ((project?.plan?.job as WorldObjectId | undefined) && applicableJobs.includes(project!.plan!.job as WorldObjectId) ? (project!.plan!.job as WorldObjectId) : (applicableJobs[0] ?? null)) : null;
  const tools = useMemo(() => (intentionId === "choose-tool" && project && active && job ? toolOptions(project, ctx, job, project.updatedAt) : null), [intentionId, project, active, job, ctx]);

  // --- Domains ---------------------------------------------------------------------
  const map = before?.map ?? null;
  const stageOfJob = job && map ? map.stages.find((st) => st.stations.some((x) => x.objectId === job))?.id : undefined;

  // Access and Intake involve no choice of shape; their choice is a tool for the work most in need of one.
  const stageJob = useMemo(() => {
    if (!map || (stageSel !== "found" && stageSel !== "welcome")) return null;
    const st = map.stages.find((x) => x.id === stageSel);
    const choosable = st?.stations.filter((x) => CHOOSABLE_JOBS.includes(x.objectId)) ?? [];
    return (choosable.find((x) => x.state === "open" || x.state === "partial") ?? choosable[0])?.objectId ?? null;
  }, [map, stageSel]);
  const stageTools = useMemo<ToolChoice | null>(() => {
    if (!project || !active || !stageJob || (intentionId === "choose-tool" && stageOfJob === stageSel)) return null;
    return toolOptions(project, ctx, stageJob, project.updatedAt, 2);
  }, [project, active, stageJob, intentionId, stageOfJob, stageSel, ctx]);

  // A product from its profile, placed in the practice by the same tool-options
  // engine: beside the others, or in a platform's place when the work sits inside one.
  const placingJob = useMemo<WorldObjectId | null>(() => {
    if (!placing || !metadataMap.size) return null;
    const caps = new Set((metadataMap.get(placing.slug)?.capabilities ?? []).map((c) => c.capabilityId as string));
    const fits = (id: WorldObjectId) => WORLD_OBJECTS[id].capabilityIds.some((c) => caps.has(c));
    if (job && fits(job)) return job;
    return applicableJobs.find(fits) ?? null;
  }, [placing, metadataMap, job, applicableJobs]);
  const placedProduct = useMemo(() => {
    if (!placing || !project || !active || !placingJob) return null;
    return toolOptions(project, ctx, placingJob, project.updatedAt, 12).options.find((o) => o.slug === placing.slug) ?? null;
  }, [placing, project, active, placingJob, ctx]);

  // --- Every version of the practice there is to preview or compare -----------------
  const scenarios = useMemo(() => {
    const out = new Map<string, Scenario>();
    if (!before) return out;
    const add = (r: WhatIfRow, stale: boolean) => {
      if (!r.computed || out.has(r.id)) return;
      const edited = scenarioEdits[r.id];
      if (edited && !stale) {
        // Worked out again with the assumptions the clinician set in its preview.
        const project = { ...r.computed.whatIf.project, economics: edited };
        const after = snapshotOf(project, metadataMap);
        out.set(r.id, { id: r.id, kind: r.kind, name: nameOfWhatIf(r.id, r.phrase), phrase: r.phrase, group: GROUP_OF[r.kind], project, after, change: explainChange(before, after, r.kind) });
        return;
      }
      out.set(r.id, { id: r.id, stale, kind: r.kind, name: nameOfWhatIf(r.id, r.phrase), phrase: r.phrase, group: GROUP_OF[r.kind], project: r.computed.whatIf.project, after: r.computed.after, change: r.computed.change });
    };
    for (const r of whatIfs.rows) add(r, false);
    // While the practice is worked out again, a version on screen keeps its last figures, marked as such.
    if (whatIfs.pending) for (const r of whatIfs.previous) add(r, true);
    for (const o of tools?.options ?? []) {
      const after = snapshotOf(o.project, metadataMap);
      out.set(o.id, { id: o.id, kind: "option", name: o.name, phrase: o.phrase, group: "Options for this work", detail: o.reasons[0], project: o.project, after, change: explainChange(before, after, "tools") });
    }
    if (stageTools && stageJob) {
      stageTools.options.forEach((o, i) => {
        const id = `stage:${stageJob}:${i + 1}`;
        const after = snapshotOf(o.project, metadataMap);
        out.set(id, { id, kind: "option", name: o.name, phrase: o.phrase, group: `A tool for ${workName(stageJob, before.project.profile)}`, detail: o.reasons[0], project: o.project, after, change: explainChange(before, after, "tools") });
      });
    }
    for (const [id, a] of Object.entries(adhocs)) {
      const after = snapshotOf(a.project, metadataMap);
      out.set(id, { id, kind: a.kind ?? "tools", name: a.name, phrase: a.phrase, group: a.group ?? "From a tool’s page", project: a.project, after, change: explainChange(before, after, "tools") });
    }
    if (placedProduct) {
      const after = snapshotOf(placedProduct.project, metadataMap);
      out.set(`product:${placedProduct.slug}`, { id: `product:${placedProduct.slug}`, kind: "option", name: placedProduct.name, phrase: placedProduct.phrase, group: "From a tool’s page", detail: placedProduct.reasons[0], project: placedProduct.project, after, change: explainChange(before, after, "tools") });
    }
    return out;
  }, [before, whatIfs.rows, whatIfs.previous, whatIfs.pending, tools, stageTools, stageJob, adhocs, placedProduct, metadataMap, scenarioEdits]);

  const resolve = useCallback((id: string) => (id === "tools:best" ? bestVersionId(whatIfs.decision) : id), [whatIfs.decision]);

  // What the comparison holds on arrival: an honest range for opening, the change itself for a change.
  const planKey = project ? `${project.id}:${project.plan?.startedAt ?? ""}:${job ?? ""}` : null;
  useEffect(() => {
    if (!planKey || comparedFor.current === planKey || (whatIfs.pending && whatIfs.rows.length === 0)) return;
    const isLive = (id: string) => {
      const s = scenarios.get(resolve(id) ?? "");
      return !!s && !s.stale;
    };
    const wanted = contract.compareFirst.filter((id) => resolve(id) !== null && !(answers?.withheld && id.startsWith("pace:")));
    if (whatIfs.pending && !wanted.every(isLive)) return;
    comparedFor.current = planKey;
    setCompared(wanted.filter(isLive).slice(0, MAX_COMPARED));
  }, [planKey, contract, resolve, scenarios, whatIfs.pending, whatIfs.rows.length, answers?.withheld]);

  // A product carried from its profile: previewed in the practice, never applied without the clinician.
  useEffect(() => {
    if (!placing || placing.notice !== undefined || !active || !metadataMap.size) return;
    const name = displayMap.get(placing.slug)?.name;
    if (!name) {
      setPlacing(null);
      return;
    }
    if (!placingJob) {
      setPlacing({ ...placing, notice: `${name} does none of the work this practice needs, by HeyPsych’s records.` });
      return;
    }
    const id = `product:${placing.slug}`;
    if (scenarios.get(id)) {
      if (planKey) ledFor.current = planKey;
      setStageSel(map?.stages.find((st) => st.stations.some((x) => x.objectId === placingJob))?.id ?? null);
      setDrill(false);
      setPreview({ id, from: "overview", arrival: true });
      setPlacing({ ...placing, notice: "" });
    } else if (!placedProduct) {
      setPlacing({ ...placing, notice: `${name} is not among the options HeyPsych’s rules find for ${workName(placingJob, project!.profile)} in a practice like this one.` });
    }
  }, [placing, active, metadataMap, displayMap, placingJob, placedProduct, scenarios, planKey, map, project]);

  // Once its preview is applied or closed, the product has done its job.
  useEffect(() => {
    if (placing?.notice === "" && preview?.id !== `product:${placing.slug}`) setPlacing(null);
  }, [placing, preview]);

  // The change the clinician's question is about, previewed on arrival.
  useEffect(() => {
    if (!planKey || ledFor.current === planKey) return;
    // A product carried from its profile is previewed instead.
    if (placing && placing.notice === undefined) return;
    for (const id of entry.lead) {
      const rid = resolve(id);
      if (!rid) continue;
      const s = scenarios.get(rid);
      // A set of tools that leaves the practice as it is (nothing open to cover) is no answer: the next one is.
      // (Seeing clients online with video already in the plan is an answer, stated as a finding.)
      if (s && !s.stale && s.kind === "tools" && s.change.isEmpty) continue;
      if (s && !s.stale) {
        ledFor.current = planKey;
        setDrill(false);
        setPreview({ id: rid, from: "overview", arrival: true });
        return;
      }
      // Still being worked out: wait for it rather than settle for the next.
      if (whatIfs.pending && (!s || s.stale) && (id.startsWith("tools:") ? !whatIfs.decision || whatIfs.rows.some((r) => r.id === rid) : true)) return;
    }
    if (!whatIfs.pending || entry.lead.length === 0) ledFor.current = planKey;
  }, [planKey, entry, resolve, scenarios, whatIfs.pending, whatIfs.decision, whatIfs.rows, placing]);

  // A preview of a practice that has since changed is closed rather than shown with old figures.
  const shownPreview = preview ? (scenarios.get(preview.id) ?? null) : null;
  useEffect(() => {
    if (preview && !whatIfs.pending && !scenarios.get(preview.id)) setPreview(null);
  }, [preview, scenarios, whatIfs.pending]);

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
    return tools ? [...choiceRows(tools, columns.map((c) => c.scenario?.id ?? null), columns.map((c) => (c.scenario?.after ?? before).model.cost)), ...figures] : figures;
  }, [before, columns, tools]);

  // --- Changes ------------------------------------------------------------------
  const saveOf = (p: PracticeProject): Saved => ({ profile: p.profile, assignments: p.assignments, economics: p.economics, decisions: p.decisions, plan: p.plan });
  /** The plan, marked as the clinician's own from their first change. */
  const ownPlan = useCallback((p: PracticeProject): PracticePlan | undefined => (p.plan ? { ...p.plan, edited: p.plan.edited ?? new Date().toISOString() } : p.plan), []);

  const become = useCallback(
    (phrase: string, next: PracticeProject, source: string) => {
      if (!project) return;
      setHistory((h) => [...h.slice(-11), { phrase, saved: saveOf(project) }]);
      replacePractice({ profile: next.profile, assignments: next.assignments, economics: next.economics, decisions: next.decisions, plan: ownPlan(project) });
      setLastChange({ phrase });
      setAdhocs({});
      setScenarioEdits({});
      setPreview(null);
      setDrill(false);
      comparedFor.current = null;
      markFirstInteraction("architect");
      trackArchitectEvent("architect_setup_applied", { source, productsCount: new Set(next.assignments.map((a) => a.productSlug)).size });
    },
    [project, replacePractice, ownPlan]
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
      if (profileCount !== undefined && count !== profileCount) replacePractice({ economics: next, profile: withHeadcount(project.profile, count), plan: ownPlan(project) });
      else replacePractice({ economics: next, plan: ownPlan(project) });
      trackArchitectEvent("architect_economics_edit", { source: phrase });
    },
    [project, record, replacePractice, ownPlan]
  );

  const editStageNumber = (n: StageNumber, value: number | null) => {
    if (!before) return;
    editNumbers(markEntered(confirmAssumption(n.write(before.model.assumptions, value), n.key), [n.path]), `set ${n.label.toLowerCase().replace(/^you: /, "your ")}`);
  };

  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    replacePractice(last.saved);
    setHistory((h) => h.slice(0, -1));
    setLastChange(null);
    setPreview(null);
    setDrill(false);
    lastEdit.current = null;
    comparedFor.current = null;
    setFocusPanel(stageSel ? "domain" : "overview");
    setAnnounce(`Undone: ${last.phrase}.`);
    trackArchitectEvent("architect_stack_undo", { source: "plan" });
  };

  const startPlan = useCallback(
    (e: EntryContract, role: ClinicalRole, shape: Partial<PracticeProfile> = {}, chosenJob?: WorldObjectId) => {
      if (!project) return;
      started.current = true;
      const stamp = new Date().toISOString();
      const profile = { ...entryProfile(e, role), ...shape };
      const plan = { intention: e.intention, startedAt: stamp, ...(e.focus ? { focus: e.focus } : {}), ...(chosenJob ? { job: chosenJob } : {}) };
      const base: PracticeProject = { ...project, profile, assignments: [], decisions: [], economics: undefined, setupTasks: [], onboardingComplete: true, plan };
      const composed = compose ? (composeMove(base, ctx, stamp)?.project ?? base) : base;
      replacePractice({ profile, assignments: composed.assignments, decisions: [], economics: undefined, setupTasks: [], onboardingComplete: true, plan });
      setHistory([]);
      setLastChange(null);
      setAdhocs({});
      setPreview(null);
      setDrill(false);
      setStageSel(null);
      comparedFor.current = null;
      ledFor.current = null;
      window.scrollTo({ top: 0 });
      markFirstInteraction("architect");
      trackArchitectEvent("architect_blueprint_generated", { mode: "build-for-me", source: `plan:${e.id}`, productsCount: new Set(composed.assignments.map((a) => a.productSlug)).size });
    },
    [project, compose, ctx, replacePractice]
  );

  const newPlan = () => {
    if (!window.confirm("Start again from the example practice? This clears your practice and its numbers from this browser.")) return;
    started.current = false;
    setScenarioEdits({});
    reset();
    setHistory([]);
    setLastChange(null);
    setAdhocs({});
    setCompared([]);
    setPreview(null);
    setDrill(false);
    setStageSel(null);
    setView("design");
    comparedFor.current = null;
    ledFor.current = null;
    setSheet(null);
  };

  const setSalary = (cents: number | null) => {
    if (!before) return;
    const a = before.model.assumptions;
    editNumbers(
      cents === null ? { ...a, ownerTargetAnnualCents: null, confirmed: a.confirmed.filter((k) => k !== "ownerIncome") } : markEntered(confirmAssumption({ ...a, ownerTargetAnnualCents: cents }, "ownerIncome"), ["ownerTargetAnnualCents"]),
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
    ledFor.current = null;
    setPreview(null);
    trackArchitectEvent("architect_area_view", { source: `choose-tool:${id}` });
  };

  /**
   * A decision taken in the panel: the practice turns to that question, and
   * a change it is about is previewed (never applied). A question about
   * opening a practice plans it as a new one, and a group practice as three
   * clinicians, as changes that can be undone.
   */
  const decide = (id: EntryId) => {
    if (!project?.plan) return;
    const e = entryById(id);
    setPreview(null);
    setDrill(false);
    if (e.group === "starting" && project.profile.stage !== "new") {
      become("planned it as a new practice", withProfile(project, { ...project.profile, stage: "new" }, ctx, { compose, now: new Date().toISOString() }), "decision");
    }
    if (id === "group" && (answers?.headcount ?? 1) < 2) {
      become("planned it as a group practice", withProfile(project, withHeadcount({ ...project.profile, stage: "new" }, e.shape?.providerCount ?? 3), ctx, { compose, now: new Date().toISOString() }), "decision");
    }
    replacePractice({ plan: { ...project.plan, intention: e.intention, focus: e.focus } });
    setStageSel(e.place && e.place !== "tools" ? e.place : null);
    setFocusPanel(e.lead.length ? "preview" : "overview");
    ledFor.current = null;
    comparedFor.current = null;
    // On a phone the sheet opens at its top, where the decision's answer is, not where it was tapped.
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-sheet-scroller]")?.scrollTo({ top: 0 }));
    trackArchitectEvent("architect_area_view", { source: `decision:${id}` });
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
    const plan = { ...(project.plan ?? { intention: "software" as const, startedAt: stamp }), current, edited: project.plan?.edited ?? stamp };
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
    setPreview(null);
    comparedFor.current = null;
    ledFor.current = null;
  };

  // The confirmation with Undo stays long enough to act on, then steps aside.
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
    if (params.get("view") === "blueprint") pendingView.current = "blueprint";
    const found = entryFromParam(params.get("plan"));
    if (found) {
      // A practice shape carried from the landscape or a tool's page, when there is one.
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
      const jobParam = params.get("job");
      pendingPlan.current = { entry: found, profile: shape, ...(found.intention === "choose-tool" && jobParam && /^[a-z_]{2,40}$/.test(jobParam) ? { job: jobParam as WorldObjectId } : {}) };
    }
    // A product from its profile: placed in the practice as a preview (a new plan opens on choosing a tool).
    const product = params.get("product");
    if (product && /^[a-z0-9-]{2,80}$/.test(product)) {
      setPlacing({ slug: product });
      if (!found) pendingPlan.current = { entry: entryFromParam("choose-tool")!, profile: {} };
    }
    // Used once: a later decision must not start it again.
    if (found || params.has("view") || params.has("product")) {
      for (const k of ["plan", "size", "payment", "delivery", "services", "job", "view", "product"]) params.delete(k);
      const rest = params.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
    }
  }, []);
  useEffect(() => {
    if (!project || !ready) return;
    if (pendingView.current === "blueprint" && project.onboardingComplete) {
      pendingView.current = null;
      setView("blueprint");
    }
    if (!pendingPlan.current) return;
    const p = pendingPlan.current;
    if (project.onboardingComplete) {
      // A saved practice is kept, never reshaped by a link: the link turns it to its question.
      pendingPlan.current = null;
      if (!project.plan) return;
      replacePractice({ plan: { ...project.plan, intention: p.entry.intention, focus: p.entry.focus, ...(p.job ? { job: p.job } : {}) } });
      setStageSel(p.entry.place && p.entry.place !== "tools" ? p.entry.place : null);
      ledFor.current = null;
      comparedFor.current = null;
      return;
    }
    pendingPlan.current = null;
    startPlan(p.entry, (p.profile.roles?.[0] as ClinicalRole | undefined) ?? "therapist", p.profile, p.job);
  }, [project, ready, startPlan, replacePractice]);

  // No entry screen: a first visit opens straight into the example practice
  // (every figure marked as an example); a link's own practice, or a saved
  // practice, comes first.
  useEffect(() => {
    if (!project || !ready || project.onboardingComplete || pendingPlan.current || started.current) return;
    startPlan(entryById("start"), "therapist");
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
  // The other tools for the function open in the panel: the recommendation service's options, minus what already does it.
  const fnOptions = useMemo<ProductOption[]>(() => {
    if (!stationState || stationState.definition.isExternal || !before) return [];
    const products = [...metadataMap.entries()].map(([slug, metadata]) => ({ metadata, name: displayMap.get(slug)?.name ?? slug, tagline: displayMap.get(slug)?.tagline }));
    const r = recommendProductsForCapabilities({ capabilityIds: stationState.definition.capabilityIds, fingerprint: before.model.fingerprint, products, assignedSlugs: before.project.assignments.map((a) => a.productSlug), alternativeCount: 2 });
    const inUse = new Set(stationState.assignments.map((a) => a.productSlug));
    return [r.recommended, ...r.alternatives, ...r.others].filter((o): o is ProductOption => !!o && !inUse.has(o.productSlug));
  }, [stationState, before, metadataMap, displayMap]);
  const stationTargets = () => (stationState ? (stationState.definition.isExternal ? [stationState.definition.objectId as unknown as never] : stationState.definition.capabilityIds) : []);

  // Product colors for the coverage detail and a tool's inspector (stable for the session).
  const colorsRef = useRef<Record<string, string>>({});
  const colors = useMemo(() => {
    colorsRef.current = assignLaneColors(colorsRef.current, before?.map.lanes.map((l) => l.slug) ?? []);
    return colorsRef.current;
  }, [before]);

  const closeSheet = useCallback(() => {
    setSheet(null);
    setCalcFocus(false);
  }, []);
  const printed = useCallback(() => setPrintOnOpen(false), []);
  const clearFocus = useCallback(() => setFocusPanel(null), []);

  // --- The panel's own movements -----------------------------------------------
  const discard = useCallback(() => {
    if (preview?.from === "overview") setStageSel(null);
    setPreview(null);
    setDrill(false);
    setScenarioEdits({});
    setFocusPanel(preview?.from === "domain" && stageSel ? "domain" : "overview");
    setAnnounce("Preview closed. The practice is as it was.");
  }, [preview?.from, stageSel]);

  const closeAll = useCallback(() => {
    if (preview) discard();
    else if (stageSel) {
      setStageSel(null);
      setFocusPanel("overview");
    } else setSheetOpen(false);
  }, [preview, stageSel, discard]);

  // On phones the sheet opens when a domain or a change is opened, and rests when both close.
  useEffect(() => {
    setSheetOpen(!!preview || !!stageSel);
  }, [preview?.id, stageSel]); // eslint-disable-line react-hooks/exhaustive-deps

  // Phones: a change previewed shows the whole practice above its sheet, so the page returns to the top.
  useEffect(() => {
    if (wide || !preview?.id || window.scrollY === 0) return;
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [preview?.id, wide]);

  // Phones: in every state of the sheet (resting, opened, a domain, a function, a preview) the whole
  // ring shares the first screen with it, visible and tappable. The space above the sheet is measured
  // once per state, before paint, and the ring is sized to it (nodes stay above 44px); when the two
  // would not both fit, the sheet gives way and its own content scrolls.
  const modelBox = useRef<HTMLElement>(null);
  const [sheetFit, setSheetFit] = useState<{ key: string; max: number; sheetCap: number | null } | null>(null);
  // The workspace's arrival is part of the key: measured while it still shows its loading state, there is nothing to fit.
  const fitKey = wide ? null : [answers && !isInitialLoading ? 1 : 0, preview?.id ?? "", drill ? 1 : 0, stageSel ?? "", station ?? "", sheetOpen ? 1 : 0, viewport.w, viewport.h].join("|");
  useLayoutEffect(() => {
    if (!fitKey) {
      if (sheetFit) setSheetFit(null);
      return;
    }
    if (sheetFit?.key === fitKey) return;
    const sheetEl = document.querySelector<HTMLElement>('section[aria-label="About the practice"]');
    const box = modelBox.current;
    if (!sheetEl || !box) return;
    const top = box.getBoundingClientRect().top + window.scrollY;
    const room = Math.floor(window.innerHeight - top - sheetEl.offsetHeight - 10);
    // A preview's sheet holds the change's title, figure and decision: the ring gives way further for it
    // (labels at 14px, nodes above 44px) before the sheet has to scroll.
    const least = sheetEl.querySelector("[data-preview]") ? 260 : 330;
    setSheetFit(room >= least ? { key: fitKey, max: room, sheetCap: null } : { key: fitKey, max: least, sheetCap: Math.max(200, Math.floor(window.innerHeight - top - least - 10)) });
  }, [fitKey, sheetFit]);

  // Tablets and laptops: the model takes the room below the header (never less than 500px) and the page
  // scrolls when the panel is longer, instead of the panel being locked into the screen.
  const headerBox = useRef<HTMLDivElement>(null);
  const [headerH, setHeaderH] = useState(150);
  useLayoutEffect(() => {
    const el = headerBox.current;
    if (!el) return;
    const read = () => setHeaderH((h) => (Math.abs(h - el.offsetHeight) < 1 ? h : el.offsetHeight));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  });

  // Escape closes what is open in the workspace (a dialog and a field being edited handle their own).
  const closeRef = useRef(closeAll);
  closeRef.current = closeAll;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[role="dialog"], input, textarea, select')) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // --- Render -------------------------------------------------------------------
  if (!isHydrated || !project) return <StudioSkeleton />;
  if (error && !ready) {
    return (
      <div className="mx-auto max-w-[720px] px-5 py-16 text-[15px] text-label-secondary">
        <h1 className="hp-title">The catalog did not load</h1>
        <p className="mt-2">Your practice is saved in this browser. Reload the page to try again.</p>
      </div>
    );
  }
  if (!project.onboardingComplete || !answers || !before || !map || isInitialLoading) return <StudioSkeleton />;

  const p = before.project.profile;
  const identity = answers.identity;
  const title = identity.title.replace(/^An? /, "").replace(/^./, (c) => c.toUpperCase());

  if (view === "blueprint") {
    return (
      <div className="bg-canvas pb-24" data-decision-print>
        <BlueprintView
          project={project}
          title={identity.title}
          facets={[...identity.facets]}
          metadataMap={metadataMap}
          displayMap={displayMap}
          catalogVersion={live.catalogVersion}
          printOnOpen={printOnOpen}
          onPrinted={printed}
          onBack={() => setView("design")}
        />
      </div>
    );
  }

  // The practice shown: the previewed version while a change is considered, the plan otherwise.
  const previewing = !!shownPreview;
  const shown = shownPreview?.after ?? before;
  const consequences = shownPreview ? consequenceView(before, shownPreview.after, shownPreview.change, shownPreview.kind, { withheld: !!answers.withheld, metadataMap }) : null;
  const slower = !previewing ? scenarios.get("pace:slower") : undefined;
  const slowerAnswers = slower && !slower.stale ? (answerPractice(slower.after.project, slower.after.model, slower.after.map) as PracticeAnswers) : null;
  const opening = p.stage === "new" || p.stage === undefined;
  const names = new Map([...before.map.lanes, ...shown.map.lanes].map((l) => [l.slug, l.name]));
  const current = (project.plan?.current ?? []).map((a) => ({ slug: a.productSlug, name: a.productName }));
  const exampleOnly = !project.plan?.edited && !project.economics?.entered?.length && !project.economics?.confirmed.length && !current.length;
  const ownNumbers = !!project.economics?.entered?.length || !!project.economics?.confirmed.length;
  const role = ROLE_CHOICES.find((r) => r.id === p.roles[0])?.label;
  const figures = answers.figures;
  const examples = answers.certainty.examples.length > 0;

  const baseName = intentionId === "add-clinician" ? "Your practice today" : intentionId === "software" || intentionId === "choose-tool" ? (current.length ? "What you use now" : "Starting setup") : "Your plan";
  const heads: ScenarioHead[] = [{ id: "base", name: baseName, isBase: true }, ...columns.slice(1).map((c) => ({ id: c.scenario!.id, name: c.scenario!.name, isBase: false, stale: c.scenario!.stale }))];
  const shownIds = new Set(columns.slice(1).map((c) => c.scenario!.id));
  // While a prescribing practice's money waits for its visits and fees, a version is described by what is not money.
  const headlineOf = (s: Scenario) => {
    if (!answers.withheld) return s.change.headline;
    const rest = s.change.headline.filter((h) => !h.text.includes("$") && !/a year|to open|breaks even/.test(h.text));
    return rest.length ? rest : [{ text: "money once you set visits and fees", tone: "neutral" as const }];
  };
  const pickerItems: PickerItem[] = [...scenarios.values()]
    .filter((s) => !s.stale && !s.change.isEmpty && !shownIds.has(s.id) && !(answers.withheld && s.kind === "pace"))
    .map((s) => ({ id: s.id, label: s.name, group: s.group, headline: headlineOf(s), detail: s.detail }));
  const canAdd = shownIds.size < MAX_COMPARED && pickerItems.length > 0;
  const adopt = (id: string) => {
    const s = scenarios.get(id);
    if (!s || s.stale) return;
    const from = preview?.from;
    become(s.phrase, s.project, `preview:${id}`);
    if (from === "overview") setStageSel(null);
    if (/^(pick|remove|decide):/.test(id)) setStation(null);
    setFocusPanel(from === "domain" && stageSel ? "domain" : "overview");
    setAnnounce(`Applied: you ${s.phrase}. Undo is available.`);
  };
  const stopComparing = (id: string) => setCompared((c) => c.filter((x) => resolve(x) !== id));
  const startComparing = (id: string) => setCompared((c) => [...c.filter((x) => resolve(x) !== id), id].slice(-MAX_COMPARED));
  const compareNow = (id: string) => {
    startComparing(id);
    setSheet("compare");
    trackArchitectEvent("architect_setup_compare_open", { source: id });
  };
  const choose = (id: string | null, from: Preview["from"]) => {
    setDrill(false);
    setPreview(id ? { id, from } : null);
    setFocusPanel(id ? "preview" : from === "domain" ? "domain" : "overview");
    if (id) trackArchitectEvent("architect_area_view", { source: `preview:${id}` });
  };

  // --- A function's own changes, each previewed across the practice first -----------
  const fnName = stationState?.definition.name ?? "";
  const previewChange = (id: string, phrase: string, name: string, next: PracticeProject, group?: string, kind: WhatIfKind | "option" = "tools") => {
    setAdhocs((a) => ({ ...a, [id]: { phrase, name, project: next, kind, group } }));
    setDrill(false);
    setPreview({ id, from: "domain" });
    setFocusPanel("preview");
    trackArchitectEvent("architect_area_view", { source: `preview:${id}` });
  };
  /** A tool for this function, in place of what does it here now (a tool doing other work too keeps that work). */
  const previewPick = (slug: string) => {
    const option = fnOptions.find((o) => o.productSlug === slug);
    const plan = option ? planSelection(option) : null;
    if (!option || !plan || !stationState) return;
    const requested = option.coversRequested.map((c) => c.capabilityId);
    let next: PracticeProject = project;
    for (const a of stationState.assignments) if (a.productSlug !== slug) next = withoutProductOnCapabilities(next, a.productSlug, requested);
    next = withProductAssigned(next, plan.assignment, new Date().toISOString());
    previewChange(`pick:${stationState.definition.objectId}:${slug}`, `chose ${option.productName} for ${fnName.toLowerCase()}`, option.productName, next, `A tool for ${workName(stationState.definition.objectId, p)}`, "option");
  };
  const previewRemove = (slug: string) => {
    if (!stationState) return;
    const name = displayMap.get(slug)?.name ?? slug;
    previewChange(`remove:${stationState.definition.objectId}:${slug}`, `removed ${name} from ${fnName.toLowerCase()}`, `Remove ${name} from ${fnName.toLowerCase()}`, withoutProductOnCapabilities(project, slug, stationState.definition.capabilityIds));
  };
  const previewDecision = (d: "handled-elsewhere" | "not-needed" | "reopen") => {
    if (!stationState) return;
    const targets = stationTargets() as string[];
    const at = new Date().toISOString();
    const kept = project.decisions.filter((x) => !targets.includes(x.capabilityId as string));
    const decisions = d === "reopen" ? kept : [...kept, ...targets.map((capabilityId) => ({ capabilityId: capabilityId as CapabilityId, decision: d, decidedAt: at }))];
    const lower = fnName.toLowerCase();
    previewChange(
      `decide:${stationState.definition.objectId}:${d}`,
      d === "reopen" ? `reopened ${lower}` : d === "handled-elsewhere" ? `marked ${lower} as handled outside software` : `marked ${lower} as not needed`,
      d === "reopen" ? `Decide ${lower} again` : d === "handled-elsewhere" ? `${fnName} outside software` : `${fnName} not needed`,
      { ...project, decisions }
    );
  };

  // A change's consequence in a few words, once it is worked out.
  const monthly = (s: PracticeSnapshot) => (s.model.economics.status === "complete" ? monthlyOperatingProfitCents(s.model.economics.figures) : null);
  const metaOf = (id: string): string | undefined => {
    const sc = scenarios.get(id);
    if (!sc && !whatIfs.pending) return "Not offered for this practice";
    if (!sc || sc.stale) return "Working it out…";
    if (sc.kind === "delivery") {
      const finding = consequenceView(before, sc.after, sc.change, sc.kind, { metadataMap }).groups.find((g) => g.id === "costs")?.lines.find((l) => /subscription|add-on/i.test(l));
      if (finding && sc.change.isEmpty) return finding.split(":")[0];
    }
    if (sc.change.isEmpty) return "Nothing in the model changes";
    if (answers.withheld) {
      const h = headlineOf(sc)[0];
      return h ? plainFragment(h.text) : undefined;
    }
    const unpricedUp = sc.after.model.cost.unknownCount + sc.after.model.cost.quoteCount > before.model.cost.unknownCount + before.model.cost.quoteCount;
    if (unpricedUp) return "A price is not published";
    // Say what moves: a tool change is a cost ("Costs $79 more a month"); any other change, the practice's profit.
    if (sc.kind === "tools" || sc.kind === "option") {
      const dc = sc.after.model.cost.knownMonthlyCents - before.model.cost.knownMonthlyCents;
      if (dc !== 0) return `Costs ${formatDollars(Math.abs(dc))} ${dc > 0 ? "more" : "less"} a month`;
    }
    const a = monthly(sc.after);
    const b = monthly(before);
    if (a !== null && b !== null && a !== b) return `Profit ${a > b ? "+" : "−"}${formatDollars(Math.abs(a - b))} a month`;
    if (sc.kind === "delivery") {
      const view = consequenceView(before, sc.after, sc.change, sc.kind, { metadataMap });
      const finding = view.groups.find((g) => g.id === "costs")?.lines.find((l) => /subscription/.test(l));
      if (finding) return finding.split(":")[0];
    }
    const h = headlineOf(sc)[1] ?? headlineOf(sc)[0];
    return h ? plainFragment(h.text) : undefined;
  };

  const optionItem = (id: string, label: string, note: string, isCurrent: boolean): OptionItem => ({ id, label, note, current: isCurrent, ready: isCurrent || (!!scenarios.get(id) && !scenarios.get(id)!.stale), meta: isCurrent ? undefined : metaOf(id) });
  const delivery = p.delivery ?? "hybrid";
  const payment = p.payment ?? "cash";
  const headcount = answers.headcount;
  const toolChoiceOptions = (choice: ToolChoice, idOf: (i: number) => string, heading: string): DomainModel["options"] => ({
    title: heading,
    subtitle: "Each option is the whole practice with it, so what it covers, replaces and costs is counted.",
    items: [
      { id: "current-tool", label: choice.currentFit.length ? choice.currentFit.map((f) => f.name).join(" and ") : "Nothing yet", note: current.length ? "What you use now" : "In the setup HeyPsych starts from", current: true, ready: true },
      ...choice.options.slice(0, 2).map((o, i) =>
        optionItem(
          idOf(i),
          o.name,
          `${o.fitTier === "strong" ? "Strong" : o.fitTier === "good" ? "Good" : o.fitTier === "possible" ? "Possible" : "Weak"} fit${o.replaces.length ? `, in place of ${o.replaces.map((slug) => displayMap.get(slug)?.name ?? slug).join(" and ")}` : o.takesFrom.length ? `, instead of ${o.takesFrom.map((slug) => displayMap.get(slug)?.name ?? slug).join(" and ")} for this work` : choice.current.length ? ", added beside" : ""}`,
          false
        )
      ),
    ],
  });
  const stageOptionsFor = (id: JourneyStageId): DomainModel["options"] =>
    intentionId === "choose-tool" && tools && id === stageOfJob
      ? toolChoiceOptions(tools, (i) => tools.options[i].id, job ? `A tool for ${workName(job, p)}` : "Choose a tool")
      : id === "care"
        ? {
            title: "How you see clients",
            items: [
              optionItem("delivery:in-person", "In person only", "In your office", delivery === "in-person"),
              optionItem("delivery:hybrid", "In person and online", "An office, and video sessions too", delivery === "hybrid"),
              optionItem("delivery:telehealth", "Online only", "By secure video, with no office", delivery === "telehealth"),
            ],
          }
        : id === "paid"
          ? {
              title: "How clients pay",
              subtitle: "Insurance is compared at the same caseload: how much faster it fills one is not known.",
              items: [
                optionItem("payment:cash", "Private pay only", "Clients pay you directly", payment === "cash"),
                optionItem("payment:both", "Private pay and insurance", "Insurers pay for some sessions, at their rates", payment === "both"),
                optionItem("payment:insurance", "Insurance only", "Insurers pay for every session", payment === "insurance"),
              ],
            }
          : id === "run"
            ? {
                title: "Who works here",
                items: [
                  ...(headcount > 1 ? [optionItem("team:-1", "One clinician fewer", `${headcount - 1} clinician${headcount - 1 === 1 ? "" : "s"}`, false)] : []),
                  { id: "team:now", label: `${headcount} clinician${headcount === 1 ? "" : "s"}`, note: "As planned", current: true, ready: true },
                  optionItem("team:+1", "Add a clinician", `${headcount + 1} clinicians, paid a share of what they collect`, false),
                ],
              }
            : stageTools && stageJob && stageTools.options.length && stageSel === id
              ? toolChoiceOptions(stageTools, (i) => `stage:${stageJob}:${i + 1}`, `A tool for ${workName(stageJob, p)}`)
              : null;

  // Video: recommended, available, included or an add-on, and in use or not, kept apart.
  const video = videoStatus(shown, metadataMap);

  // --- The model ------------------------------------------------------------------
  const affected = consequences ? consequences.stages.filter((s) => s.affected).map((s) => s.stageId) : [];
  // A tool previewed for one part of the work says which part.
  const toolFor =
    shownPreview?.kind === "option"
      ? shownPreview.group.startsWith("A tool for")
        ? shownPreview.group
        : shownPreview.id.startsWith("product:") && placingJob
          ? `A tool for ${workName(placingJob, p)}`
          : job
            ? `A tool for ${workName(job, p)}`
            : null
      : null;
  const summaryBase =
    shownPreview && consequences
      ? previewSummary({ id: shownPreview.id, kind: shownPreview.kind, name: shownPreview.name, before, after: shownPreview.after, view: consequences, withheld: !!answers.withheld })
      : null;
  const summary = summaryBase && toolFor ? { ...summaryBase, assumption: `${toolFor}; the same caseload and fees, only the tools change.` } : summaryBase;
  const domains: ModelDomain[] = RING.filter((id) => shown.map.stages.some((s) => s.id === id)).map((id) => {
    const st = shown.map.stages.find((s) => s.id === id)!;
    const impact = consequences?.stages.find((s) => s.stageId === id);
    return {
      id,
      angle: DOMAIN_ANGLE[id],
      label: STAGE_UI[id].title,
      icon: STAGE_UI[id].icon,
      state: impact?.affected ? `${summary?.legend.toLowerCase() ?? "changes with this preview"}: ${impact.notes.join("; ")}` : domainStatus(st).toLowerCase(),
    };
  });
  const environment = environmentFor(p);
  const selectedNode = stageSel;

  // --- The panel ------------------------------------------------------------------
  const made = decisionsMade(p);
  const lists = decisionLists(made, entry.id);
  const leadOf = (id: EntryId) =>
    entryById(id)
      .lead.map((l) => resolve(l))
      .find((rid): rid is string => {
        if (!rid) return false;
        const s = scenarios.get(rid);
        return s ? !(s.kind === "tools" && s.change.isEmpty) : whatIfs.pending;
      }) ?? null;
  const decisionItem = (id: EntryId): DecisionItem => {
    const ui = DECISION_UI[id];
    const lead = leadOf(id);
    return { id, label: ui.label, icon: ui.icon, meta: made[id] ? null : lead ? (metaOf(lead) ?? ui.note) : ui.note, done: made[id] };
  };

  const unresolved = unresolvedItems(before.map);
  const fullAt = figures ? formatSessions(figures.volume.deliveredPerWeek) : null;
  const overviewLines: React.ReactNode[] = [];
  if (figures && !answers.withheld) {
    const be = figures.breakEven.sessionsPerWeek;
    const beText = be === null ? "never covers its costs at these numbers" : `covers its costs at ${formatSessions(be)} sessions a week`;
    if (entry.id === "leave-job") {
      const salary = answers.salary;
      overviewLines.push(
        salary ? (
          <p>
            It draws level with your job {salary.levelMonth !== null ? <strong className="font-semibold">by month {salary.levelMonth}</strong> : "not within two years"}, counting setup costs and the {formatDollars(salary.targetAnnualCents)} salary you would give up.
          </p>
        ) : (
          <p>Add what your job pays to see the month your practice would draw level with it.</p>
        ),
        <SalaryInline key="salary" initial={salary?.targetAnnualCents} onSet={setSalary} />
      );
    } else if (entry.id === "costs") {
      const last = figures.monthly[figures.monthly.length - 1];
      overviewLines.push(<p>It costs {last ? approx(last.costsCents, examples) : "an unknown amount"} a month to run, before you pay yourself, and {beText}.</p>);
    } else if (opening) {
      overviewLines.push(
        <p>
          Opening takes {approx(figures.startup.totalCents, examples)}; it {beText}
          {figures.startup.paybackMonth !== null ? ` and repays its setup by month ${figures.startup.paybackMonth}` : ""}.
        </p>
      );
    } else {
      const s = answers.software;
      overviewLines.push(
        <p>
          It {beText}; software runs {s.knownMaxMonthlyCents > s.knownMonthlyCents ? `${formatDollars(s.knownMonthlyCents)} to ${formatDollars(s.knownMaxMonthlyCents)}` : formatDollars(s.knownMonthlyCents)} a month{s.unpriced ? `, plus ${s.unpriced} unpriced` : ""}.
        </p>
      );
    }
  }
  const placingNote = placing?.notice ? <p className="rounded-[12px] bg-caution-50 px-4 py-3 text-[14.5px] text-label-primary ring-1 ring-caution-200">{placing.notice}</p> : null;
  const work = [...answers.open.map((o) => `${o.name} (no tool yet)`), ...answers.gaps.flatMap((g) => g.parts.map((part) => `${part} (${g.name})`))];
  const versionItems: OptionItem[] = [
    { id: "tools:now", label: "Your tools now", note: answers.roster.map((t) => t.name).join(", ") || "No tools yet", current: true, ready: true },
    ...[...scenarios.values()].filter((s) => s.kind === "tools" && !s.id.startsWith("adhoc:") && !s.change.isEmpty).map((s) => optionItem(s.id, s.name, s.change.lines.find((l) => l.topic === "tools" && l.kind === "change")?.text ?? "A different set of tools", false)),
  ];
  const answer =
    intentionId === "choose-tool" ? (
      <div>
        <h3 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-label-secondary">A tool for</h3>
        <div role="radiogroup" aria-label="Part of the work" className="mt-2 flex flex-wrap gap-2">
          {applicableJobs.map((id) => (
            <button key={id} type="button" role="radio" aria-checked={id === job} onClick={() => chooseJob(id)} className={`min-h-[44px] rounded-full px-3.5 text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50 ${id === job ? "bg-evergreen-800 font-medium text-white" : "bg-white text-label-primary ring-1 ring-separator hover:ring-evergreen-300"}`}>
              {workName(id, p).replace(/^./, (c) => c.toUpperCase())}
            </button>
          ))}
        </div>
        {tools && job && <p className="mt-3 text-[15px] leading-relaxed text-label-primary">{choiceAnswer(tools, current.length > 0, before, scenarios, displayMap)}</p>}
        {tools && tools.options.length > 0 && (
          <div className="mt-3 grid gap-2">
            {tools.options.slice(0, 2).map((o) => (
              <button key={o.id} type="button" onClick={() => choose(o.id, "overview")} className="flex min-h-[48px] items-center justify-between gap-3 rounded-[12px] bg-white px-3.5 py-2 text-left ring-1 ring-separator hover:ring-evergreen-300 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
                <span className="text-[15px] font-semibold text-label-primary">Preview {o.name}</span>
                <span className="text-[13.5px] text-label-secondary">{metaOf(o.id)}</span>
              </button>
            ))}
          </div>
        )}
        {!current.length && (
          <p className="mt-3 text-[14px] text-label-secondary">
            <button type="button" onClick={() => setSheet("current")} className="font-medium text-evergreen-800 underline decoration-evergreen-700/50 underline-offset-4">
              Add the tools you use now
            </button>{" "}
            to compare against them instead.
          </p>
        )}
        {placingNote && <div className="mt-3">{placingNote}</div>}
      </div>
    ) : entry.id === "admin" || entry.id === "improve" ? (
      <div>
        <h3 className="text-[13px] font-semibold uppercase tracking-[0.14em] text-label-secondary">{entry.id === "admin" ? "The work your tools leave to you" : "What the practice has now"}</h3>
        {work.length ? (
          <ul className="mt-2 space-y-1 text-[14.5px] leading-snug text-label-primary">
            {work.map((w) => (
              <li key={w}>{w.replace(/^./, (c) => c.toUpperCase())}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[14.5px] text-label-secondary">By HeyPsych’s records, these tools cover every part of the work this practice needs.</p>
        )}
        {versionItems.length > 1 && (
          <div className="mt-4 grid gap-2">
            {versionItems.slice(1).map((o) => (
              <button key={o.id} type="button" disabled={!o.ready} onClick={() => choose(o.id, "overview")} className="flex min-h-[48px] items-center justify-between gap-3 rounded-[12px] bg-white px-3.5 py-2 text-left ring-1 ring-separator hover:ring-evergreen-300 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50">
                <span className="text-[15px] font-semibold text-label-primary">{o.label}</span>
                <span className="text-[13.5px] text-label-secondary">{o.meta}</span>
              </button>
            ))}
          </div>
        )}
        {placingNote && <div className="mt-3">{placingNote}</div>}
      </div>
    ) : placingNote;

  const overview: OverviewModel = {
    eyebrow: "The practice now",
    figure:
      figures && !answers.withheld
        ? {
            label: headcount > 1 ? `Monthly operating profit, ${headcount} clinicians` : "Monthly operating profit",
            value: formatDollars(monthlyOperatingProfitCents(figures)),
            note: headcount > 1 ? `At full caseloads (${fullAt} sessions a week), after paying the clinicians you employ, before your own pay and tax.` : `At a full caseload of ${fullAt} sessions a week, before your own pay and tax.`,
            short: `At ${fullAt} sessions a week${headcount > 1 ? ", after your clinicians’ pay" : ""}, before your pay and tax.`,
          }
        : null,
    lines: overviewLines,
    // Whose numbers: only figures the clinician entered or confirmed are theirs (an applied change is not a number they set).
    provenance: examples ? (ownNumbers ? "Built on your numbers and example figures where you have not set yours." : "Built on example figures.") : "Built on the numbers you set.",
    withheld: answers.withheld,
    invalid: !figures && answers.issues ? answers.issues.map((i) => i.message).join(" ") : null,
    unresolved: unresolved.map((u) => ({ stageId: u.stageId, text: u.text })),
    answer: answer ?? undefined,
    decisions: lists.first.map(decisionItem),
    more: lists.rest.map(decisionItem),
  };

  const insuranceVersion = !!shownPreview && shownPreview.kind === "payment" && shownPreview.after.model.assumptions.payers.some((x) => x.kind === "insurance" && x.share > 0) && !answers.withheld;
  const previewModel: PreviewModel | null =
    shownPreview && summary ? { id: shownPreview.id, summary, stale: !!shownPreview.stale, withheld: !!answers.withheld, editable: insuranceVersion } : null;

  const domainOf = (id: JourneyStageId): DomainModel => {
    const st = shown.map.stages.find((s) => s.id === id) ?? before.map.stages.find((s) => s.id === id)!;
    return {
      stageId: id,
      title: STAGE_UI[id].title,
      work: domainWork(st, shown.project.profile),
      status: domainStatus(st),
      stations: st.stations.map((s) => ({
        id: s.objectId,
        name: s.name,
        state: s.objectId === "telehealth_display" && !video.delivering && video.carriers.length ? { text: "Available, not in use", tone: "text-label-secondary" } : STATE_WORDS[s.state],
        tools: s.carriers.map((slug) => names.get(slug) ?? slug).join(", "),
        detail: s.objectId === "telehealth_display" ? videoStatusText(video) : undefined,
        missing: s.state === "partial" && s.missingParts.length ? `No tool here does ${s.missingParts.join(", ").toLowerCase()}, by HeyPsych’s records.` : undefined,
        change: consequences?.stations[s.objectId],
        changeable: !s.isExternal,
      })),
      numbers: previewing ? [] : stageNumbers(id, before.model.assumptions),
      options: stageOptionsFor(id),
      guides: CLINICIAN_JOBS.filter((j) => st.stations.some((s) => s.objectId === j.object)).map((j) => ({ label: j.kind, href: `/tools/for-clinicians/${j.slug}` })),
      notes: consequences?.stages.find((s) => s.stageId === id)?.notes ?? [],
    };
  };

  const priceOf = (c: ProductCostResult) => (c.minMonthlyCents !== null ? `${c.maxMonthlyCents !== null && c.maxMonthlyCents > c.minMonthlyCents ? "From " : ""}${formatDollars(c.minMonthlyCents)} a month` : c.requiresQuote ? "Quote required" : "Price not published");
  const lineOf = (slug: string) => before.model.cost.lines.find((l) => l.productSlug === slug);
  const FIT_WORDS: Record<ProductOption["fitTier"], string> = { strong: "Strong fit", good: "Good fit", possible: "Possible fit", weak: "Weak fit" };
  const fnStation = stationState ? before.map.stations.find((s) => s.objectId === stationState.definition.objectId) : undefined;
  const fnModel: FunctionModel | null =
    stationState && fnStation && !stationState.definition.isExternal
      ? {
          objectId: stationState.definition.objectId,
          stageId: fnStation.stageId,
          name: stationState.definition.name,
          description: stationState.definition.description,
          state: STATE_WORDS[fnStation.state],
          inUse: fnStation.carriers.map((slug) => {
            const line = lineOf(slug);
            return { slug, name: names.get(slug) ?? slug, price: line ? (line.monthlyCents !== null ? `${formatDollars(line.monthlyCents)} a month` : line.requiresQuote ? "Quote required" : "Price not published") : "" };
          }),
          options: fnOptions.map((o) => ({ slug: o.productSlug, name: o.productName, price: priceOf(o.cost), fit: FIT_WORDS[o.fitTier], note: o.tradeoff ?? o.reasons[0] ?? null })),
          decided: fnStation.state === "elsewhere" ? "handled-elsewhere" : fnStation.state === "not-needed" ? "not-needed" : null,
          canDecide: true,
        }
      : null;

  const panelView: PanelView =
    previewModel && !(drill && stageSel)
      ? { kind: "preview", preview: previewModel }
      : fnModel
        ? { kind: "function", fn: fnModel }
        : stageSel
        ? { kind: "domain", domain: domainOf(stageSel), preview: previewModel, selectedOption: preview?.from === "domain" ? preview.id : null }
        : { kind: "overview", overview };

  const actions: PanelActions = {
    onDecide: decide,
    onSelectDomain: (id) => {
      setStation(null);
      setStageSel(id);
      setDrill(!!id && previewing);
      setFocusPanel(id ? "domain" : "overview");
      if (id) setAnnounce(`${STAGE_UI[id].title}.`);
    },
    onOption: (id) => choose(id, "domain"),
    onChangeFunction: (id) => {
      setStation(id);
      setFocusPanel("function");
    },
    onBackToDomain: () => {
      setStation(null);
      setFocusPanel("domain");
    },
    onPreviewPick: previewPick,
    onPreviewRemove: previewRemove,
    onPreviewDecision: previewDecision,
    onEditNumber: editStageNumber,
    onApply: () => shownPreview && adopt(shownPreview.id),
    onDiscard: discard,
    onCompare: () => shownPreview && compareNow(shownPreview.id),
    onCalculation: () => {
      setCalcFocus(false);
      setSheet("calculation");
    },
    onEditAssumptions: () => {
      if (insuranceVersion) {
        setCalcFocus(true);
        setSheet("calculation");
      } else setSheet("numbers");
    },
    onSetVisits: () => setSheet("numbers"),
    onBackToPreview: () => {
      setDrill(false);
      setFocusPanel("preview");
    },
    onUndo: undo,
    onDismissApplied: () => setLastChange(null),
  };

  const onNode = (id: string | null) => {
    const next = id as JourneyStageId | null;
    setStation(null);
    setStageSel(next);
    setDrill(!!next && previewing);
    if (next) setSheetOpen(true);
    setAnnounce(next ? `${STAGE_UI[next].title}${previewing && affected.includes(next) ? `: ${consequences?.stages.find((s) => s.stageId === next)?.notes[0] ?? "changes"}` : `, ${domainStatus(shown.map.stages.find((s) => s.id === next)!).toLowerCase()}`}.` : previewing ? `Preview: ${summary?.title ?? ""}.` : "The practice now.");
  };

  // What the figures leave out for the change being considered.
  const note =
    shownPreview?.kind === "team" && shownPreview.after.model.headcount > before.model.headcount
      ? "Not included: the months a new clinician’s caseload takes to fill, an employee’s payroll tax and benefits, another room, and your time to supervise."
      : null;
  const fBefore = before.model.economics.status === "complete" ? before.model.economics.figures : null;
  const fAfter = shownPreview?.after.model.economics.status === "complete" ? shownPreview.after.model.economics.figures : null;
  const controls =
    insuranceVersion && shownPreview ? (
      <ScenarioControls
        assumptions={shownPreview.after.model.assumptions}
        baseline={before.model.assumptions}
        technology={shownPreview.after.model.technology}
        targetProfitCents={fBefore?.annual.operatingProfitCents ?? null}
        profitCents={fAfter?.annual.operatingProfitCents ?? null}
        edited={!!scenarioEdits[shownPreview.id]}
        onEdit={(next) => setScenarioEdits((e) => ({ ...e, [shownPreview.id]: next }))}
        onReset={() =>
          setScenarioEdits((e) => {
            const rest = { ...e };
            delete rest[shownPreview.id];
            return rest;
          })
        }
      />
    ) : null;

  const facets = [DELIVERY_WORDS[delivery], PAYMENT_WORDS[payment], ...(identity.facets.slice(2))];
  const details = [
    ...(role ? [{ label: "Role", value: role }] : []),
    { label: "Clinicians", value: String(headcount) },
    { label: "Sees clients", value: DELIVERY_WORDS[delivery] },
    { label: "Paid by", value: PAYMENT_WORDS[payment] },
    { label: "Stage", value: opening ? "Opening a practice" : "Running a practice" },
  ];
  const compact = !wide && viewport.w < 640;
  const panelKey = panelView.kind;
  const panel = (
    <ContextPanel
      key={panelKey === "domain" ? `domain-${stageSel}` : panelKey === "function" ? `function-${station}` : panelKey}
      view={panelView}
      actions={actions}
      applied={!shownPreview ? lastChange : null}
      sheet={!wide}
      focusHeading={focusPanel === panelKey}
      onFocused={clearFocus}
    />
  );

  const model = (
    <PracticeModel
      domains={domains}
      selected={selectedNode}
      affected={affected}
      legend={summary?.legend ?? null}
      centre={(size) => <PracticeEnvironment environment={environment} size={size} />}
      centreLabel={environment.art ? "Your practice" : null}
      fill={wide}
      maxHeight={wide ? undefined : Math.min(sheetFit && sheetFit.key === fitKey ? sheetFit.max : Infinity, compact ? Math.round((viewport.w - 32) * 1.25) : Math.max(460, Math.min(viewport.w - 64, viewport.h - 68 - 150 - 230)))}
      onSelect={onNode}
    />
  );

  const header = (
    <StudioHeader
      title={title}
      facets={facets}
      example={exampleOnly}
      details={details}
      saveStatus={saveStatus}
      compact={compact}
      onEdit={() => setSheet("numbers")}
      onChangeDetails={() => setSheet("details")}
      onStartAgain={newPlan}
      onBlueprint={() => setView("blueprint")}
    />
  );

  return (
    <div className="bg-canvas" data-decision-print>
      {wide ? (
        <div className="mx-auto flex min-h-[calc(100dvh-68px)] max-w-[1320px] flex-col px-6 pb-6 pt-5 lg:px-8">
          <div ref={headerBox}>{header}</div>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(320px,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1.42fr)_minmax(380px,1fr)] lg:gap-8 xl:gap-12">
            <section aria-label="The practice" className="relative" style={{ height: Math.max(500, Math.round(viewport.h - 68 - headerH - 12 - 24)) }}>
              {model}
            </section>
            <aside aria-label="About the practice" className="rounded-[16px] border border-separator bg-canvas-elevated px-7 py-6 shadow-[0_1px_2px_rgba(74,67,54,0.04)] xl:px-8">
              {panel}
            </aside>
          </div>
        </div>
      ) : (
        // No scroll anchoring: the model is resized on purpose to share the first screen with a preview's
        // sheet, and the browser must not scroll the page to compensate.
        <div className="flex min-h-[calc(100dvh-68px)] flex-col [overflow-anchor:none]">
          <div className="px-4 pt-2.5 sm:px-8 sm:pt-6">{header}</div>
          <section ref={modelBox} aria-label="The practice" className="mt-0.5 px-4 sm:mt-4 sm:px-8">
            {model}
          </section>
          <BottomSheet resting={panelView.kind === "overview"} expanded={sheetOpen} onExpandedChange={setSheetOpen} onClose={closeAll} label="About the practice" maxOpen={sheetFit && sheetFit.key === fitKey && sheetFit.sheetCap ? `${sheetFit.sheetCap - 44}px` : panelView.kind === "overview" ? "min(76dvh,760px)" : panelView.kind === "preview" ? "min(56dvh,520px)" : "min(64dvh,620px)"}
            restHeight={sheetFit && sheetFit.key === fitKey && sheetFit.sheetCap ? `${Math.max(150, sheetFit.sheetCap - 44)}px` : "268px"}>
            {panel}
          </BottomSheet>
        </div>
      )}
      {/* Phones: the applied confirmation floats under the header, so the new figure in the sheet stays readable. */}
      {!wide && lastChange && !shownPreview && (
        <div role="status" className="hp-panel-in fixed inset-x-3 top-[76px] z-40 mx-auto flex max-w-[560px] items-center justify-between gap-3 rounded-[16px] bg-evergreen-900 py-2 pl-4 pr-1.5 text-[14.5px] text-white shadow-floating print:hidden">
          <p className="min-w-0 leading-snug">You {lastChange.phrase}.</p>
          <span className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={undo} className="min-h-[44px] rounded-full bg-white/12 px-4 font-semibold text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              Undo
            </button>
            <button type="button" onClick={() => setLastChange(null)} aria-label="Dismiss" className="flex h-11 w-11 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              <X aria-hidden className="h-4 w-4" />
            </button>
          </span>
        </div>
      )}
      <p className="mx-auto max-w-[1320px] px-5 pb-10 pt-4 text-[12.5px] leading-relaxed text-label-tertiary sm:px-8">{MODEL_NOTE}</p>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {sheet && !(typeof sheet === "string" && sheet.startsWith("tool:")) && (
        <DepthSheet title={sheet === "calculation" && summary ? `The calculation: ${summary.title}` : (SHEET_TITLES[sheet] ?? "")} onClose={closeSheet} wide={sheet === "coverage" || sheet === "setups" || sheet === "compare" || sheet === "numbers" || sheet === "calculation"}>
          {sheet === "calculation" &&
            (shownPreview && consequences && summary ? (
              <ChangeCalculation title={summary.title} view={consequences} withheld={!!answers.withheld} figuresNow={fBefore} figuresNext={fAfter} controls={controls} focusAssumptions={calcFocus} />
            ) : (
              <PracticeCalculation entry={entry} answers={answers} slower={slowerAnswers} opening={opening} note={note} onSalary={setSalary} onOpen={(s) => setSheet(s)} />
            ))}
          {sheet === "compare" && (
            <div>
              <p className="max-w-[44rem] text-[14px] leading-relaxed text-label-secondary">
                {answers.withheld ? "Each column is the whole practice worked out again. Until you set your visits and fees, it compares what runs the practice, not its money." : "Each column is the whole practice worked out again: its work, its tools and its money. Rows that read the same in every column step aside."}
              </p>
              <div className="mt-5">
                <ScenarioTable heads={heads} rows={rows} onRemove={stopComparing} onUse={(id) => { adopt(id); setSheet(null); }} onAdd={() => undefined} canAdd={false} />
              </div>
              {canAdd && (
                <div className="mt-10 border-t border-separator pt-6">
                  <h3 className="hp-subheading">Add a version to compare</h3>
                  <div className="mt-3">
                    <ScenarioPicker items={pickerItems} onPick={(id) => { startComparing(id); trackArchitectEvent("architect_setup_compare_open", { source: id }); }} />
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

      {typeof sheet === "string" && sheet.startsWith("tool:") && (() => {
        const toolLane = before.map.lanes.find((l) => l.slug === sheet.slice(5)) ?? null;
        return toolLane ? (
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
              setDrill(false);
              setPreview({ id, from: "overview" });
              setFocusPanel("preview");
              setSheet(null);
            }}
            onClose={closeSheet}
          />
        ) : null;
      })()}

    </div>
  );
}

/** Choosing one tool: the answer, from the recommendation engine's fit and the cost engine's published prices. */
function choiceAnswer(tools: ToolChoice, hasCurrent: boolean, before: PracticeSnapshot, scenarios: Map<string, Scenario>, displayMap: Map<string, { name: string }>): string {
  const lead = tools.current.length ? `${hasCurrent ? "Today" : "In the setup HeyPsych starts from,"} ${tools.current.map((slug) => displayMap.get(slug)?.name ?? slug).join(" and ")} ${tools.current.length === 1 ? "does" : "do"} this. ` : `Nothing in ${hasCurrent ? "your tools" : "the setup HeyPsych starts from"} does this yet. `;
  if (!tools.options.length) return `${lead}No other product in HeyPsych’s catalog does this for a practice like yours.`;
  const RANK = { strong: 3, good: 2, possible: 1, weak: 0 } as const;
  const fitWord = (t: keyof typeof RANK) => ({ strong: "strong", good: "good", possible: "possible", weak: "weak" })[t];
  const compared = tools.options.slice(0, 2);
  // Software only, at each tool's lowest published plan: that is all a tool changes, and it holds for any caseload.
  const money = compared
    .map((o) => {
      const after = scenarios.get(o.id)?.after;
      if (!after) return null;
      const unpriced = (snap: PracticeSnapshot) => snap.model.cost.unknownCount + snap.model.cost.quoteCount;
      if (unpriced(after) > unpriced(before)) return `${o.name}’s price is not published`;
      const d = after.model.cost.knownMonthlyCents - before.model.cost.knownMonthlyCents;
      return Math.abs(d) < 100 ? `${o.name} costs about the same` : `${o.name} costs ${formatDollars(Math.abs(d))} ${d > 0 ? "more" : "less"} a month`;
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
  const nameOf = (slug: string) => displayMap.get(slug)?.name ?? slug;
  const how = (o: (typeof compared)[number]) =>
    o.replaces.length ? `in place of ${o.replaces.map(nameOf).join(" and ")}` : o.takesFrom.length ? `instead of ${o.takesFrom.map(nameOf).join(" and ")} for this work` : tools.current.length ? `beside ${tools.currentFit.map((f) => f.name).join(" and ")}` : "";
  const options = compared.map((o) => `${o.name} (${fitWord(o.fitTier)} fit${how(o) ? `, ${how(o)}` : ""})`).join(" and ");
  if (tools.current.length === 0) return `${lead}The closest options for your practice: ${options}.${moneyText}`;
  const top = [...tools.options].sort((a, b) => RANK[b.fitTier] - RANK[a.fitTier])[0];
  const currentTier = Math.max(-1, ...tools.currentFit.map((f) => (f.fitTier ? RANK[f.fitTier] : -1)));
  const names = tools.currentFit.map((f) => f.name).join(" and ");
  const verdict = RANK[top.fitTier] > currentTier ? `${top.name} fits this practice better than ${names}.` : `No alternative here fits better than ${names}.`;
  return `${lead}${verdict} Compared: ${options}.${moneyText}`;
}

