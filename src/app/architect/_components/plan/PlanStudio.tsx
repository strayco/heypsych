"use client";

/**
 * Practice Architect: design a practice as a living object.
 *
 * The clinician starts from the question in front of them. The practice
 * opens already worked out from clearly marked examples: the answer to
 * their question first, then the practice itself, stage by stage (Access,
 * Intake, Care, Payment, Operations), each with what runs it, its own
 * numbers and the choices it involves. Choosing a change previews it across
 * the whole practice (the stages it reaches light up, the figures move with
 * the practice as it is beside them, and six plain answers say what changes,
 * what stays, what costs more or less, what is no longer needed, what it
 * takes and what is not known) before anything is applied. Applying can be
 * undone; comparing puts versions side by side; the Blueprint is the
 * practice written up to keep.
 *
 * Orchestration only. Needs, tools, money, comparisons and explanations all
 * come from the domain: the plan module over the relevance engine, the
 * architecture optimizer, the recommendation engine, the cost and economics
 * engines and the setup plan.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Armchair, Laptop, Receipt, ShieldCheck, Users, Video, Wallet } from "lucide-react";
import type { JourneyStageId } from "@/domains/architect/world/practice-map";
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
  compareScenarios,
  consequenceView,
  entry as entryById,
  entryFromParam,
  entryOf,
  entryProfile,
  videoStatus,
  videoStatusText,
  explainChange,
  intention as intentionOf,
  priceRangeText,
  shortWhatIf,
  snapshotOf,
  toolOptions,
  withHeadcount,
  withProfile,
  workName,
  type EntryContract,
  type PracticeAnswers,
  type PracticeChange,
  type PracticeSnapshot,
  type ToolChoice,
  type WhatIfKind,
} from "@/domains/architect/plan";
import { trackArchitectEvent } from "@/domains/architect/analytics";
import { markFirstInteraction } from "@/components/path/analytics";
import { confirmAssumption, formatDollars, markEntered, type EconomicsAssumptions } from "@/domains/practice-economics";
import { ROLE_CHOICES } from "@/domains/architect/plan";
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
import { DepthSheet } from "./DepthSheet";
import { SoftwareIntake } from "./SoftwareIntake";
import { ScenarioTable, type ScenarioHead } from "./ScenarioTable";
import { ScenarioPicker, type PickerItem } from "./ScenarioPicker";
import { useWhatIfs, type WhatIfRow } from "./useWhatIfs";
import { AnswerBand } from "../workspace/AnswerBand";
import { PracticeStrip } from "../workspace/PracticeStrip";
import { StagePanel, type OptionCard, type StageOptions } from "../workspace/StagePanel";
import { Consequences } from "../workspace/Consequences";
import { ToolsBand } from "../workspace/ToolsBand";
import { BlueprintView } from "../workspace/BlueprintView";
import { PreviewBar, UndoToast, WorkspaceHeader } from "../workspace/WorkspaceChrome";
import { PracticeRelations } from "../workspace/PracticeRelations";
import { DecisionRow } from "../workspace/DecisionRow";
import { ScenarioControls } from "../workspace/ScenarioControls";
import type { EntryId } from "@/domains/architect/plan";
import { plainFragment, stageStatus } from "../workspace/stage-ui";
import { stageNumbers, type StageNumber } from "../workspace/stage-numbers";

export type SheetId = "numbers" | "setups" | "plan" | "coverage" | "details" | "current" | `tool:${string}`;

const ALL_OBJECT_CAPABILITIES: ReadonlySet<string> = new Set(Object.values(WORLD_OBJECTS).flatMap((o) => o.capabilityIds));

const sameTools = (a: ToolAssignment[], b: ToolAssignment[]) => {
  const key = (list: ToolAssignment[]) => [...new Set(list.map((x) => x.productSlug))].sort().join("+");
  return key(a) === key(b);
};

type Saved = Pick<PracticeProject, "profile" | "assignments" | "economics" | "decisions" | "plan">;

/** Practices saved before plans had an intention open on the one their stage implies. */
const STAGE_INTENTION: Record<string, PlanIntention> = { new: "start", expanding: "add-clinician", updating: "software", established: "start" };

/** The what-ifs behind each stage's choices, worked out first so a choice is ready when it is picked. */
const STAGE_WHATIFS = {
  care: ["delivery:in-person", "delivery:telehealth", "delivery:hybrid"],
  paid: ["payment:cash", "payment:both", "payment:insurance"],
  run: ["team:+1", "team:-1"],
} as const;

const SHEET_TITLES: Record<string, string> = {
  numbers: "Every assumption in the model",
  setups: "Every complete setup for this practice",
  plan: "The setup plan",
  coverage: "Which tool does which part of the work",
  details: "The practice’s details",
  current: "Tools you use now",
  compare: "Side by side",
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
const CONSEQUENCE_ACTIONS = "consequence-actions";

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
  /** Where it was chosen: the consequences open beside it. */
  from: "stage" | "tools";
  /** Opened for the question the clinician came with, not chosen on the page. */
  arrival?: boolean;
}


function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-5 py-12 sm:px-8">
      <h1 className="sr-only">Practice Architect</h1>
      <div className="h-4 w-40 animate-pulse rounded bg-fill-quaternary" />
      <div className="mt-4 h-11 w-2/3 animate-pulse rounded-lg bg-fill-quaternary" />
      <div className="mt-10 h-56 w-full animate-pulse rounded-[28px] bg-fill-quaternary" />
      <div className="mt-8 grid grid-cols-5 gap-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-[22px] bg-fill-quaternary" />
        ))}
      </div>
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
  const [toolsOpen, setToolsOpen] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [view, setView] = useState<"design" | "blueprint">("design");
  const [printOnOpen, setPrintOnOpen] = useState(false);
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
    first: [...entry.lead, ...compared, "pace:slower", ...stageFirst, ...STAGE_WHATIFS.care, ...STAGE_WHATIFS.paid, ...STAGE_WHATIFS.run],
  });

  // Choosing one tool: the part of the work, and the options for it.
  const applicableJobs = useMemo(() => (world ? CHOOSABLE_JOBS.filter((id) => world.byId.has(id)) : []), [world]);
  const job: WorldObjectId | null = intentionId === "choose-tool" ? ((project?.plan?.job as WorldObjectId | undefined) && applicableJobs.includes(project!.plan!.job as WorldObjectId) ? (project!.plan!.job as WorldObjectId) : (applicableJobs[0] ?? null)) : null;
  const tools = useMemo(() => (intentionId === "choose-tool" && project && active && job ? toolOptions(project, ctx, job, project.updatedAt) : null), [intentionId, project, active, job, ctx]);

  // --- Stages ---------------------------------------------------------------------
  const map = before?.map ?? null;
  const stageOfJob = job && map ? map.stages.find((st) => st.stations.some((x) => x.objectId === job))?.id : undefined;
  const firstOpen = map?.stages.find((st) => stageStatus(st).open)?.id;
  const placed = entry.place && entry.place !== "tools" && map?.stages.some((st) => st.id === entry.place) ? (entry.place as JourneyStageId) : null;
  const selectedStage: JourneyStageId = stageSel ?? (intentionId === "choose-tool" && stageOfJob ? stageOfJob : (placed ?? firstOpen ?? "care"));

  // Access and Intake involve no choice of shape; their choice is a tool for the work most in need of one.
  const stageJob = useMemo(() => {
    if (!map || (selectedStage !== "found" && selectedStage !== "welcome")) return null;
    const st = map.stages.find((x) => x.id === selectedStage);
    const choosable = st?.stations.filter((x) => CHOOSABLE_JOBS.includes(x.objectId)) ?? [];
    return (choosable.find((x) => x.state === "open" || x.state === "partial") ?? choosable[0])?.objectId ?? null;
  }, [map, selectedStage]);
  const stageTools = useMemo<ToolChoice | null>(() => {
    if (!project || !active || !stageJob || (intentionId === "choose-tool" && stageOfJob === selectedStage)) return null;
    return toolOptions(project, ctx, stageJob, project.updatedAt, 2);
  }, [project, active, stageJob, intentionId, stageOfJob, selectedStage, ctx]);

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
        out.set(r.id, { id: r.id, kind: r.kind, name: shortWhatIf(r.id, r.phrase), phrase: r.phrase, group: GROUP_OF[r.kind], project, after, change: explainChange(before, after, r.kind) });
        return;
      }
      out.set(r.id, { id: r.id, stale, kind: r.kind, name: shortWhatIf(r.id, r.phrase), phrase: r.phrase, group: GROUP_OF[r.kind], project: r.computed.whatIf.project, after: r.computed.after, change: r.computed.change });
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
      out.set(id, { id, kind: "tools", name: a.name, phrase: a.phrase, group: "From a tool’s page", project: a.project, after, change: explainChange(before, after, "tools") });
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
      setPreview({ id, from: "stage", arrival: true });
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
      if (s && !s.stale) {
        const fromTools = s.kind === "tools";
        ledFor.current = planKey;
        setPreview({ id: rid, from: fromTools ? "tools" : "stage", arrival: true });
        if (fromTools) setToolsOpen(true);
        return;
      }
      // Still being worked out: wait for it rather than settle for the next.
      if (whatIfs.pending && (!s || s.stale) && (id.startsWith("tools:") ? !whatIfs.decision || whatIfs.rows.some((r) => r.id === rid) : true)) return;
    }
    if (!whatIfs.pending || entry.lead.length === 0) {
      ledFor.current = planKey;
      if (entry.place === "tools") setToolsOpen(true);
    }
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

  const become = useCallback(
    (phrase: string, next: PracticeProject, source: string) => {
      if (!project) return;
      setHistory((h) => [...h.slice(-11), { phrase, saved: saveOf(project) }]);
      replacePractice({ profile: next.profile, assignments: next.assignments, economics: next.economics, decisions: next.decisions });
      setLastChange({ phrase });
      setAdhocs({});
      setScenarioEdits({});
      setPreview(null);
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
    lastEdit.current = null;
    comparedFor.current = null;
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
      setStageSel(null);
      setToolsOpen(false);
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
    setStageSel(null);
    setToolsOpen(false);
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
   * A decision taken inside the workspace: the practice turns to that
   * question, and a change it is about is previewed (never applied). A
   * question about opening a practice plans it as a new one, as a change
   * that can be undone.
   */
  const decide = (id: EntryId) => {
    if (!project?.plan) return;
    const e = entryById(id);
    setPreview(null);
    if (e.group === "starting" && project.profile.stage !== "new") {
      become("planned it as a new practice", withProfile(project, { ...project.profile, stage: "new" }, ctx, { compose, now: new Date().toISOString() }), "decision");
    }
    replacePractice({ plan: { ...project.plan, intention: e.intention, focus: e.focus } });
    setStageSel(e.place && e.place !== "tools" ? e.place : null);
    setToolsOpen(e.place === "tools");
    ledFor.current = null;
    comparedFor.current = null;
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
    setPreview(null);
    comparedFor.current = null;
    ledFor.current = null;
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
    // Used once: a later "New decision" must not start it again.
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
      setToolsOpen(p.entry.place === "tools");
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
  const printed = useCallback(() => setPrintOnOpen(false), []);

  // --- Render -------------------------------------------------------------------
  if (!isHydrated || !project) return <Loading />;
  if (error && !ready) {
    return (
      <div className="mx-auto max-w-[720px] px-5 py-16 text-[15px] text-label-secondary">
        <h1 className="hp-title">The catalog did not load</h1>
        <p className="mt-2">Your practice is saved in this browser. Reload the page to try again.</p>
      </div>
    );
  }
  if (!project.onboardingComplete || !answers || !before || !map || isInitialLoading) return <Loading />;

  const p = before.project.profile;
  const identity = answers.identity;
  const facets = [...identity.facets];

  if (view === "blueprint") {
    return (
      <div className="bg-canvas pb-24" data-decision-print>
        <BlueprintView
          project={project}
          title={identity.title}
          facets={facets}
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
  const shownAnswers = shownPreview ? (answerPractice(shownPreview.after.project, shownPreview.after.model, shownPreview.after.map) as PracticeAnswers) : answers;
  const consequences = shownPreview ? consequenceView(before, shownPreview.after, shownPreview.change, shownPreview.kind, { withheld: !!answers.withheld, metadataMap }) : null;
  const slower = !previewing ? scenarios.get("pace:slower") : undefined;
  const slowerAnswers = slower && !slower.stale ? (answerPractice(slower.after.project, slower.after.model, slower.after.map) as PracticeAnswers) : null;
  const opening = p.stage === "new" || p.stage === undefined;
  const names = new Map([...before.map.lanes, ...shown.map.lanes].map((l) => [l.slug, l.name]));
  const stage = shown.map.stages.find((st) => st.id === selectedStage) ?? shown.map.stages[0];

  const decision = whatIfs.decision;
  const toolsNote =
    !decision || !decision.current || decision.search.setupsFound === 0
      ? null
      : decision.current.uncovered.length > 0
        ? `HeyPsych compared ${decision.search.setupsFound.toLocaleString("en-US")} complete setups for this practice. This one leaves some work uncovered; complete ones are above.`
        : decision.current.beatenOnEveryCount
          ? `HeyPsych compared ${decision.search.setupsFound.toLocaleString("en-US")} complete setups for this practice; at least one is as good on every count and better on one.`
          : decision.alternatives[0]?.isCurrent
            ? `The best balance of the ${decision.search.setupsFound.toLocaleString("en-US")} complete setups HeyPsych compared for this practice (cost, vendors, coverage, fit and known prices weighed equally).`
            : `One of ${decision.search.setupsFound.toLocaleString("en-US")} complete setups HeyPsych compared for this practice; no other is better on every count.`;
  const toolSlug = typeof sheet === "string" && sheet.startsWith("tool:") ? sheet.slice(5) : null;
  const toolLane = toolSlug ? (before.map.lanes.find((l) => l.slug === toolSlug) ?? null) : null;
  const current = (project.plan?.current ?? []).map((a) => ({ slug: a.productSlug, name: a.productName }));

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
    if (s && !s.stale) become(s.phrase, s.project, `preview:${id}`);
  };
  const stopComparing = (id: string) => setCompared((c) => c.filter((x) => resolve(x) !== id));
  const startComparing = (id: string) => setCompared((c) => [...c.filter((x) => resolve(x) !== id), id].slice(-MAX_COMPARED));
  const compareNow = (id: string) => {
    startComparing(id);
    setSheet("compare");
    trackArchitectEvent("architect_setup_compare_open", { source: id });
  };
  const choose = (id: string | null, from: Preview["from"]) => {
    setPreview(id ? { id, from } : null);
    if (id) trackArchitectEvent("architect_area_view", { source: `preview:${id}` });
  };

  // An option's consequence in a few words, once it is worked out.
  const metaOf = (id: string) => {
    const sc = scenarios.get(id);
    if (!sc && !whatIfs.pending) return "Not offered for this practice";
    if (!sc || sc.stale) return "Working it out…";
    if (sc.change.isEmpty) return sc.kind === "delivery" ? "No change in the money; the work is listed" : "Nothing in the model changes";
    const h = headlineOf(sc)[0];
    return h ? plainFragment(h.text) : undefined;
  };
  const card = (id: string, label: string, note: string, icon: OptionCard["icon"], isCurrent: boolean): OptionCard => ({ id, label, note, icon, current: isCurrent, ready: isCurrent || (!!scenarios.get(id) && !scenarios.get(id)!.stale), meta: isCurrent ? undefined : metaOf(id) });
  const delivery = p.delivery ?? "hybrid";
  const payment = p.payment ?? "cash";
  const headcount = answers.headcount;
  const toolChoiceCards = (choice: ToolChoice, idOf: (i: number) => string, title: string): StageOptions => ({
    title,
    subtitle: "Each option is the whole practice with it, so what it covers, replaces and costs is counted.",
    options: [
      { id: "current-tool", label: choice.currentFit.length ? choice.currentFit.map((f) => f.name).join(" and ") : "Nothing yet", note: current.length ? "What you use now" : "In the setup HeyPsych starts from", current: true, ready: true },
      ...choice.options.slice(0, 2).map((o, i) =>
        card(idOf(i), o.name, `${o.fitTier === "strong" ? "Strong" : o.fitTier === "good" ? "Good" : o.fitTier === "possible" ? "Possible" : "Weak"} fit${o.replaces.length ? `, in place of ${o.replaces.map((slug) => displayMap.get(slug)?.name ?? slug).join(" and ")}` : choice.current.length ? ", added beside" : ""}`, undefined, false)
      ),
    ],
  });
  const stageOptions: StageOptions | null =
    intentionId === "choose-tool" && tools && stage.id === stageOfJob
      ? toolChoiceCards(tools, (i) => tools.options[i].id, job ? `A tool for ${workName(job, p)}` : "Choose a tool")
      : stage.id === "care"
        ? {
            title: "How you see clients",
            options: [
              card("delivery:in-person", "In person only", "In your office", Armchair, delivery === "in-person"),
              card("delivery:telehealth", "Online only", "By secure video, with no office", Video, delivery === "telehealth"),
              card("delivery:hybrid", "In person and online", "An office, and video sessions too", Laptop, delivery === "hybrid"),
            ],
          }
        : stage.id === "paid"
          ? {
              title: "How clients pay",
              subtitle: "Taking insurance is compared with the same caseload: how much faster insurance fills a caseload is not known.",
              options: [
                card("payment:cash", "Private pay only", "Clients pay you directly", Wallet, payment === "cash"),
                card("payment:both", "Private pay and insurance", "Insurers pay for some sessions, at their rates", Receipt, payment === "both"),
                card("payment:insurance", "Insurance only", "Insurers pay for every session", ShieldCheck, payment === "insurance"),
              ],
            }
          : stage.id === "run"
            ? {
                title: "Who works here",
                options: [
                  ...(headcount > 1 ? [card("team:-1", "One clinician fewer", `${headcount - 1} clinician${headcount - 1 === 1 ? "" : "s"}`, Users, false)] : []),
                  { id: "team:now", label: `${headcount} clinician${headcount === 1 ? "" : "s"}`, note: "As planned", icon: Users, current: true, ready: true },
                  card("team:+1", "Add a clinician", `${headcount + 1} clinicians, paid a share of what they collect`, Users, false),
                ],
              }
            : stageTools && stageJob && stageTools.options.length
              ? toolChoiceCards(stageTools, (i) => `stage:${stageJob}:${i + 1}`, `A tool for ${workName(stageJob, p)}`)
              : null;

  // Other ways to run the whole practice: the optimizer's distinct complete setups.
  const versionCards: OptionCard[] = [
    { id: "tools:now", label: "Your tools now", note: answers.roster.map((t) => t.name).join(", ") || "No tools yet", current: true, ready: true },
    ...[...scenarios.values()]
      .filter((s) => s.kind === "tools" && !s.id.startsWith("adhoc:") && !s.change.isEmpty)
      .map((s) => card(s.id, s.name, s.change.lines.find((l) => l.topic === "tools" && l.kind === "change")?.text ?? "A different set of tools", Laptop, false)),
    ...Object.entries(adhocs).map(([id, a]) => card(id, a.name, "From a tool’s page", Laptop, false)),
  ];

  // The entry's own answer, beside the figures.
  const work = [...answers.open.map((o) => `${o.name} (no tool yet)`), ...answers.gaps.flatMap((g) => g.parts.map((part) => `${part} (${g.name})`))];
  const overlaps = before.map.stations.filter((s) => s.overlap && !s.isExternal);
  const startFromWhatYouHave =
    entry.group === "running" && !current.length && intentionId !== "choose-tool" ? (
      <p className="text-[14.5px] leading-relaxed text-label-secondary">
        This starts from HeyPsych’s example setup.{" "}
        <button type="button" onClick={() => setSheet("current")} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-600">
          Add the tools you use now
        </button>{" "}
        and every change is compared with what you have.
      </p>
    ) : null;
  const aside =
    intentionId === "choose-tool" ? (
      <div>
        <div role="radiogroup" aria-label="Part of the work" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
          {applicableJobs.map((id) => (
            <button key={id} type="button" role="radio" aria-checked={id === job} onClick={() => { chooseJob(id); setStageSel(null); }} className={`min-h-[40px] shrink-0 rounded-full px-3.5 text-[14px] transition-colors ${id === job ? "bg-evergreen-800 font-medium text-white" : "bg-white text-label-primary ring-1 ring-separator hover:ring-evergreen-300"}`}>
              {workName(id, p).replace(/^./, (c) => c.toUpperCase())}
            </button>
          ))}
        </div>
        {tools && job && <p className="mt-4 max-w-[60rem] text-[15.5px] leading-relaxed text-label-primary">{choiceAnswer(tools, current.length > 0, before, scenarios, displayMap)}</p>}
        {!current.length && (
          <p className="mt-2 text-[14px] text-label-secondary">
            <button type="button" onClick={() => setSheet("current")} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
              Add the tools you use now
            </button>{" "}
            to compare against them instead.
          </p>
        )}
      </div>
    ) : entry.id === "admin" || entry.id === "improve" ? (
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="text-[15px] font-semibold text-label-primary">{entry.id === "admin" ? "The work your tools leave to you" : "What the practice has now"}</h3>
          {work.length ? (
            <ul className="mt-2 space-y-1 text-[14.5px] leading-snug text-label-primary">
              {work.map((w) => (
                <li key={w}>{w.replace(/^./, (c) => c.toUpperCase())}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[14.5px] text-label-secondary">By HeyPsych’s records, these tools cover every part of the work this practice needs.</p>
          )}
          {overlaps.length > 0 && <p className="mt-3 text-[14px] text-label-secondary">Done twice: {overlaps.map((s) => `${s.name.toLowerCase()} (${s.carriers.map((c) => names.get(c) ?? c).join(" and ")})`).join("; ")}.</p>}
          {work.length > 0 && <p className="mt-3 text-[13px] text-label-tertiary">By HeyPsych’s records of what each tool does. Hours saved are not modeled.</p>}
        </div>
        <div>{startFromWhatYouHave ?? (toolsNote ? <p className="text-[14px] leading-relaxed text-label-secondary">{toolsNote}</p> : null)}</div>
      </div>
    ) : (
      startFromWhatYouHave
    );

  const placingNote = placing?.notice ? <p className="mb-4 rounded-2xl bg-caution-50 px-4 py-3 text-[14.5px] text-label-primary ring-1 ring-caution-200">{placing.notice}</p> : null;

  // What the figures leave out for the change being considered.
  const note =
    shownPreview?.kind === "team" && shownPreview.after.model.headcount > before.model.headcount
      ? "Not included: the months a new clinician’s caseload takes to fill, an employee’s payroll tax and benefits, another room, and your time to supervise."
      : shownPreview?.kind === "payment" && shownPreview.after.model.assumptions.payers.some((x) => x.kind === "insurance")
        ? "Insurance is compared with the same caseload. How much faster it fills a caseload, and how long credentialing takes before payments start, are not modeled."
        : null;

  // A version that takes insurance: its own assumptions, adjustable in its preview only.
  const insuranceVersion = shownPreview?.kind === "payment" && shownPreview.after.model.assumptions.payers.some((x) => x.kind === "insurance" && x.share > 0) && !answers.withheld;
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

  const stageCons = consequences && shownPreview ? (
    <div id="consequences">
      <Consequences
        phrase={shownPreview.phrase}
        view={consequences}
        stages={shown.map.stages.map((s) => s.id)}
        withheld={!!answers.withheld}
        stale={!!shownPreview.stale}
        scrollOnOpen={!preview?.arrival}
        actionsId={CONSEQUENCE_ACTIONS}
        controls={controls}
        onApply={() => adopt(shownPreview.id)}
        onCompare={() => compareNow(shownPreview.id)}
        onCancel={() => setPreview(null)}
        onSetVisits={() => setSheet("numbers")}
      />
    </div>
  ) : null;

  // Video: recommended, available, included or an add-on, and in use or not, kept apart.
  const video = videoStatus(shown, metadataMap);
  const videoDetails = shown.map.stations.some((x) => x.objectId === "telehealth_display") ? { telehealth_display: videoStatusText(video) } : undefined;
  const videoState = !video.delivering && video.carriers.length ? { telehealth_display: "Available, not in use" } : undefined;

  // Decisions the practice has already made, said on their buttons.
  const done: Partial<Record<EntryId, string>> = {
    ...(p.payment === "both" || p.payment === "insurance" ? { insurance: "it takes insurance already" } : {}),
    ...(p.delivery === "hybrid" || p.delivery === "telehealth" ? { telehealth: "it sees clients online already" } : {}),
  };
  const exampleOnly = !project.economics?.entered?.length && !(project.economics?.confirmed.length) && !current.length;
  const role = ROLE_CHOICES.find((r) => r.id === p.roles[0])?.label;

  return (
    <div className="bg-canvas" data-decision-print>
      <div className="mx-auto max-w-[1320px] px-5 pb-28 pt-8 sm:px-8 sm:pt-10">
        <WorkspaceHeader
          eyebrow={exampleOnly ? "An example practice: change anything to make it yours" : entry.id === "start" && p.stage === "established" ? "Your practice" : entry.heading}
          title={intentionId === "choose-tool" && job ? `A tool for ${workName(job, p)}` : identity.title}
          facets={[...facets, ...(role ? [role] : [])]}
          saveStatus={saveStatus}
          onDetails={() => setSheet("details")}
          onAssumptions={() => setSheet("numbers")}
          onBlueprint={() => setView("blueprint")}
          onNew={newPlan}
        />

        <div className="mt-8">
          <DecisionRow active={entry.id} done={done} onDecide={decide} />
        </div>

        {/* The answer to the decision in front of the clinician, small: the practice is the subject. */}
        {!previewing && (
          <div className="mt-6">
            <AnswerBand
              entry={entry}
              answers={answers}
              ghost={null}
              slower={slowerAnswers}
              opening={opening}
              previewing={false}
              compact
              aside={placingNote || aside ? <>{placingNote}{aside}</> : null}
              onSalary={setSalary}
              onOpenNumbers={() => setSheet("numbers")}
            />
          </div>
        )}

        {/* The practice: its stages, the tools that carry them, the people and the money. */}
        <section aria-labelledby="practice-title" className="mt-12">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h2 id="practice-title" className="hp-heading">
              {previewing ? <>The practice, with this change</> : <>The practice, stage by stage</>}
            </h2>
            {previewing && consequences && <p className="text-[14px] font-medium text-sky-800">{consequences.stages.filter((s) => s.affected).length ? "What the change reaches is lit." : "No stage changes."}</p>}
          </div>
          <div className="mt-5">
            <PracticeStrip
              map={shown.map}
              selected={selectedStage}
              names={names}
              impacts={consequences?.stages ?? null}
              onSelect={(id) => setStageSel(id)}
            />
          </div>
          <PracticeRelations
            map={shown.map}
            before={previewing ? before.map : null}
            cost={shown.model.cost}
            figures={shown.model.economics.status === "complete" ? shown.model.economics.figures : null}
            ghost={previewing ? fBefore : null}
            assumptions={shown.model.assumptions}
            withheld={!!answers.withheld}
            onTool={(slug) => setSheet(`tool:${slug}`)}
            onStage={(id) => setStageSel(id)}
            onMoney={() => setSheet("numbers")}
          />
          <div className="mt-8">
            <StagePanel
              stage={stage}
              names={names}
              changes={consequences?.stations ?? null}
              numbers={previewing ? [] : stageNumbers(stage.id, before.model.assumptions)}
              previewing={previewing}
              options={stageOptions}
              selectedOption={preview && (preview.from === "stage" || stageOptions?.options.some((o) => o.id === preview.id)) ? preview.id : null}
              onSelectOption={(id) => choose(id, "stage")}
              onChangeFunction={(id) => setStation(id)}
              onEditNumber={editStageNumber}
              details={videoDetails}
              stateText={videoState}
              aside={
                <div>
                  <h3 className="hp-subheading">Choosing tools here</h3>
                  <p className="mt-1 text-[14px] leading-relaxed text-label-secondary">Change the tool for any part of the work on the left; each choice shows its price and what else it covers before you keep it.</p>
                </div>
              }
            />
          </div>
          {preview?.from === "stage" && <div className="mt-6">{stageCons}</div>}
        </section>

        <div className="mt-10">
          <ToolsBand
            answers={shownAnswers}
            open={toolsOpen}
            onToggle={() => setToolsOpen((o) => !o)}
            options={versionCards}
            selectedOption={preview?.from === "tools" ? preview.id : null}
            onSelectOption={(id) => choose(id, "tools")}
            previewing={previewing}
            toolsNote={toolsNote}
            onSetTools={() => setSheet("current")}
            onPlan={() => setSheet("plan")}
            onSetups={() => setSheet("setups")}
            onCoverage={() => setSheet("coverage")}
            onTool={(slug) => setSheet(`tool:${slug}`)}
          />
          {preview?.from === "tools" && <div className="mt-6">{stageCons}</div>}
        </div>

        {/* The money in full, one dimension of the practice: over time, and a year from billed to operating profit. */}
        {!previewing && !answers.withheld && (
          <div className="mt-12">
            <AnswerBand entry={entry} answers={answers} ghost={null} slower={slowerAnswers} opening={opening} previewing={false} note={note} showFigures={false} onSalary={setSalary} onOpenNumbers={() => setSheet("numbers")} />
          </div>
        )}

        <p className="mt-12 max-w-[52rem] text-[12.5px] leading-relaxed text-label-tertiary">
          A model, not a forecast: estimates from your assumptions, not income you will receive. Not modeled: income and self-employment tax, benefits you would pay yourself, how fast demand fills, and the wait to be credentialed with insurers. No vendor pays to appear or rank in Practice Architect.
        </p>
      </div>

      {shownPreview && (
        <PreviewBar
          name={shownPreview.name}
          watchId={CONSEQUENCE_ACTIONS}
          stale={!!shownPreview.stale}
          onApply={() => adopt(shownPreview.id)}
          onCompare={() => compareNow(shownPreview.id)}
          onClose={() => setPreview(null)}
        />
      )}
      {!shownPreview && lastChange && <UndoToast phrase={lastChange.phrase} onUndo={undo} onDismiss={() => setLastChange(null)} />}

      {sheet && !toolSlug && (
        <DepthSheet title={SHEET_TITLES[sheet] ?? ""} onClose={closeSheet} wide={sheet === "coverage" || sheet === "setups" || sheet === "compare" || sheet === "numbers"}>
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
            setPreview({ id, from: "tools" });
            setToolsOpen(true);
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
  const options = compared.map((o) => `${o.name} (${fitWord(o.fitTier)} fit${how(o) ? `, ${how(o)}` : ""})`).join(" and ");
  if (tools.current.length === 0) return `${lead}The closest options for your practice: ${options}.${moneyText}`;
  const top = [...tools.options].sort((a, b) => RANK[b.fitTier] - RANK[a.fitTier])[0];
  const currentTier = Math.max(-1, ...tools.currentFit.map((f) => (f.fitTier ? RANK[f.fitTier] : -1)));
  const names = tools.currentFit.map((f) => f.name).join(" and ");
  const verdict = RANK[top.fitTier] > currentTier ? `${top.name} fits this practice better than ${names}.` : `No alternative here fits better than ${names}.`;
  return `${lead}${verdict} Compared: ${options}.${moneyText}`;
}
