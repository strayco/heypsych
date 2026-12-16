"use client";

/**
 * Practice Architect: a professional intention, the practice it implies,
 * and what every change would do to it.
 *
 * The clinician says what they are deciding. The practice opens already
 * worked out: what it would earn, where it covers its costs, what opening
 * takes, the tools that run it and what happens next. Beside it, the
 * changes worth trying, each computed in full before it is touched; choosing
 * one shows the practice as it would become (the current one as a ghost),
 * and one more step makes it so, with undo.
 *
 * Orchestration only. What the practice needs, the tools, the money and the
 * explanations all come from the domain: the plan module (intentions,
 * transitions, what-ifs, consequences, answers) over the relevance engine,
 * the architecture optimizer, the cost and economics engines and the setup
 * plan. The detailed views (the full model, every setup, the coverage
 * detail, the setup plan, a tool, a function) open over the plan.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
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
  BRANCH_ORDER,
  branchChanges,
  branchOfWhatIf,
  practiceBranches,
  ROLE_CHOICES,
  type BranchId,
  type BranchLeaf,
  bestVersionId,
  explainChange,
  intention as intentionOf,
  snapshotOf,
  startingProfile,
  withHeadcount,
  withProfile,
  type WhatIfKind,
} from "@/domains/architect/plan";
import { trackArchitectEvent } from "@/domains/architect/analytics";
import { markFirstInteraction } from "@/components/path/analytics";
import { confirmAssumption, type EconomicsAssumptions } from "@/domains/practice-economics";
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
import { PracticeBody, PracticeHead, type SheetId } from "./PracticeView";
import { WhatIfList } from "./WhatIfList";
import { KeyNumbers } from "./KeyNumbers";
import { DepthSheet } from "./DepthSheet";
import { SoftwareIntake } from "./SoftwareIntake";
import { useWhatIfs, type WhatIfRow } from "./useWhatIfs";
import { PracticeCanvas } from "./map/PracticeCanvas";
import { BranchDetail, FutureStory, FuturesList } from "./map/MapPanel";
import { MobileMap, MobileSheet } from "./map/MobileMap";

const ALL_OBJECT_CAPABILITIES: ReadonlySet<string> = new Set(Object.values(WORLD_OBJECTS).flatMap((o) => o.capabilityIds));

const sameTools = (a: ToolAssignment[], b: ToolAssignment[]) => {
  const key = (list: ToolAssignment[]) => [...new Set(list.map((x) => x.productSlug))].sort().join("+");
  return key(a) === key(b);
};

/** Below the desktop breakpoint the map becomes tiles and sheets. */
function useIsPhone() {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1279px)");
    setPhone(mq.matches);
    const on = () => setPhone(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return phone;
}

type Saved = Pick<PracticeProject, "profile" | "assignments" | "economics" | "decisions" | "plan">;

const STAGE_INTENTION: Record<string, PlanIntention> = { new: "start", expanding: "add-clinician", updating: "software", established: "start" };

const SHEET_TITLES: Record<string, string> = {
  numbers: "Every number in the model",
  setups: "Every complete setup for this practice",
  plan: "The setup plan",
  coverage: "Which tool does which part of the work",
  details: "The practice’s details",
  current: "Tools you already have",
};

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

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adhoc, setAdhoc] = useState<{ phrase: string; kind: WhatIfKind | "other"; project: PracticeProject } | null>(null);
  const [history, setHistory] = useState<{ phrase: string; saved: Saved }[]>([]);
  const [lastChange, setLastChange] = useState<{ phrase: string } | null>(null);
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const [station, setStation] = useState<WorldObjectId | null>(null);
  const [intakeNote, setIntakeNote] = useState<string | null>(null);
  const [checkoutCancelled, setCheckoutCancelled] = useState(false);
  const [view, setView] = useState<"map" | "plan">("map");
  const [focused, setFocused] = useState<BranchId | null>(null);
  const [mobileOpen, setMobileOpen] = useState<BranchId | null>(null);
  const isPhone = useIsPhone();
  const leadShown = useRef<string | null>(null);
  const pendingPlan = useRef<PlanIntention | null>(null);

  // --- The plan and the practice ----------------------------------------------
  const active = !!project && project.onboardingComplete && ready;
  const intentionId: PlanIntention = project?.plan?.intention ?? STAGE_INTENTION[project?.profile.stage ?? "new"] ?? "start";
  const contract = intentionOf(intentionId);
  const heading = intentionId === "start" && project?.profile.stage === "established" ? { ...contract, heading: "Your practice" } : contract;
  const before = useMemo(() => (active && project ? snapshotOf(project, metadataMap) : null), [active, project, metadataMap]);
  const answers = useMemo(() => (before ? answerPractice(before.project, before.model, before.map) : null), [before]);
  const world = useMemo(() => (project ? deriveWorldState(project) : null), [project]);
  const now = project?.updatedAt ?? "";

  const whatIfs = useWhatIfs({ project: active ? project : null, before, ctx, catalogVersion: live.catalogVersion, compose });
  const leadId = contract.lead === "team:+1" ? "team:+1" : contract.lead === "tools:best" && (project?.plan?.current?.length ?? 0) > 0 ? bestVersionId(whatIfs.decision) : null;

  // The intention's own question is answered on arrival: its change is shown,
  // once per plan (remembered in this browser), and never over a change the
  // clinician has already chosen.
  useEffect(() => {
    if (!project || !leadId || selectedId || adhoc) return;
    const key = `hp-architect-lead:${project.id}:${project.plan?.startedAt ?? ""}`;
    if (leadShown.current === key) return;
    try {
      if (window.localStorage.getItem(key)) {
        leadShown.current = key;
        return;
      }
    } catch {
      /* storage blocked: show it this visit */
    }
    if (!whatIfs.rows.some((r) => r.id === leadId && r.computed)) return;
    leadShown.current = key;
    try {
      window.localStorage.setItem(key, "1");
    } catch {
      /* storage blocked */
    }
    setSelectedId(leadId);
  }, [project, leadId, whatIfs.rows, selectedId, adhoc]);

  const selectedRow = whatIfs.rows.find((r) => r.id === selectedId && r.computed) ?? null;
  const adhocAfter = useMemo(() => (adhoc && ready ? snapshotOf(adhoc.project, metadataMap) : null), [adhoc, ready, metadataMap]);
  const adhocChange = useMemo(() => (adhoc && adhocAfter && before ? explainChange(before, adhocAfter, adhoc.kind) : null), [adhoc, adhocAfter, before]);
  const previewAfter = selectedRow?.computed?.after ?? adhocAfter;
  const previewPhrase = selectedRow ? selectedRow.phrase : adhoc ? adhoc.phrase : null;
  const previewAnswers = useMemo(() => (previewAfter ? answerPractice(previewAfter.project, previewAfter.model, previewAfter.map) : null), [previewAfter]);

  // --- Changes ------------------------------------------------------------------
  const saveOf = (p: PracticeProject): Saved => ({ profile: p.profile, assignments: p.assignments, economics: p.economics, decisions: p.decisions, plan: p.plan });

  const become = useCallback(
    (phrase: string, next: PracticeProject, source: string) => {
      if (!project) return;
      setHistory((h) => [...h.slice(-11), { phrase, saved: saveOf(project) }]);
      replacePractice({ profile: next.profile, assignments: next.assignments, economics: next.economics, decisions: next.decisions });
      setLastChange({ phrase });
      setSelectedId(null);
      setAdhoc(null);
      markFirstInteraction("architect");
      trackArchitectEvent("architect_setup_applied", { source, productsCount: new Set(next.assignments.map((a) => a.productSlug)).size });
    },
    [project, replacePractice]
  );

  const adoptRow = (row: WhatIfRow) => row.computed && become(row.phrase, row.computed.whatIf.project, `what-if:${row.kind}`);
  const adoptPreview = () => {
    if (selectedRow) adoptRow(selectedRow);
    else if (adhoc) become(adhoc.phrase, adhoc.project, `inspector:${adhoc.kind}`);
  };

  /** Record an edit before making it; rapid edits of the same kind are one step. */
  const lastEdit = useRef<{ phrase: string; at: number } | null>(null);
  const record = useCallback(
    (phrase: string) => {
      if (!project) return;
      const now = Date.now();
      const same = lastEdit.current && lastEdit.current.phrase === phrase && now - lastEdit.current.at < 2500;
      if (!same) setHistory((h) => [...h.slice(-11), { phrase, saved: saveOf(project) }]);
      lastEdit.current = { phrase, at: now };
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
    trackArchitectEvent("architect_stack_undo", { source: "plan" });
  };

  const startPlan = useCallback(
    (id: PlanIntention, role: ClinicalRole) => {
      if (!project) return;
      const stamp = new Date().toISOString();
      const profile = startingProfile(id, role);
      const base: PracticeProject = { ...project, profile, assignments: [], decisions: [], economics: undefined, setupTasks: [], onboardingComplete: true, plan: { intention: id, startedAt: stamp } };
      const composed = compose ? (composeMove(base, ctx, stamp)?.project ?? base) : base;
      replacePractice({ profile, assignments: composed.assignments, decisions: [], economics: undefined, setupTasks: [], onboardingComplete: true, plan: base.plan });
      setHistory([]);
      setLastChange(null);
      setSelectedId(null);
      markFirstInteraction("architect");
      trackArchitectEvent("architect_blueprint_generated", { mode: "build-for-me", source: `plan:${id}`, productsCount: new Set(composed.assignments.map((a) => a.productSlug)).size });
    },
    [project, compose, ctx, replacePractice]
  );

  const newPlan = () => {
    if (!window.confirm("Start a new plan? This clears this practice and its numbers from this browser.")) return;
    reset();
    setHistory([]);
    setLastChange(null);
    setSelectedId(null);
    setAdhoc(null);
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

  // The software plan: the tools the practice uses today.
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
      // A setup has been applied since: this edits only what it is compared with.
      replacePractice({ plan });
      return;
    }
    const assignments = current.length ? current : compose ? (composeMove({ ...project, assignments: [] }, ctx, stamp)?.project.assignments ?? []) : [];
    replacePractice({ assignments, plan });
    setHistory([]);
    setLastChange(null);
    setSelectedId(null);
    leadShown.current = null;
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
    if (plan === "start" || plan === "leave-job" || plan === "add-clinician" || plan === "software") {
      pendingPlan.current = plan;
      // Used once: a later "New plan" must not start it again.
      params.delete("plan");
      const rest = params.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
    }
  }, []);
  useEffect(() => {
    if (!project || !ready || project.onboardingComplete || !pendingPlan.current) return;
    const id = pendingPlan.current;
    pendingPlan.current = null;
    startPlan(id, "therapist");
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

  const shown = previewAnswers ?? answers;
  const ghost = previewAnswers ? answers : null;
  const viewProps = {
    intention: heading,
    profile: (previewAfter ?? before).project.profile,
    answers: shown,
    ghost,
    previewPhrase,
    lastChange,
    onAdoptPreview: adoptPreview,
    onCancelPreview: () => {
      setSelectedId(null);
      setAdhoc(null);
    },
    onUndo: undo,
    onDismissChange: () => setLastChange(null),
    onSalary: setSalary,
    onOpen: (s: SheetId) => setSheet(s),
  };
  // How the setup was found, said no more strongly than the search established.
  const decision = whatIfs.decision;
  const toolsNote =
    !decision || !decision.current || previewPhrase || decision.search.setupsFound === 0
      ? null
      : decision.current.uncovered.length > 0
        ? `HeyPsych compared ${decision.search.setupsFound.toLocaleString("en-US")} complete setups for this practice. This one leaves some work uncovered; complete ones are under What if.`
        : decision.current.beatenOnEveryCount
        ? `HeyPsych compared ${decision.search.setupsFound.toLocaleString("en-US")} complete setups for this practice; at least one is as good on every count and better on one. Compare every setup to see it.`
        : decision.alternatives[0]?.isCurrent
          ? `The best balance of the ${decision.search.setupsFound.toLocaleString("en-US")} complete setups HeyPsych compared for this practice (cost, vendors, coverage, fit and known prices weighed equally).`
          : `One of ${decision.search.setupsFound.toLocaleString("en-US")} complete setups HeyPsych compared for this practice; no other is better on every count.`;
  const toolSlug = sheet?.startsWith("tool:") ? sheet.slice(5) : null;
  const toolLane = toolSlug ? (before.map.lanes.find((l) => l.slug === toolSlug) ?? null) : null;
  const current = (project.plan?.current ?? []).map((a) => ({ slug: a.productSlug, name: a.productName }));

  // The map: the practice and its branches, as they are or as a chosen future would make them.
  const shownSnapshot = previewAfter ?? before;
  const mapBranches = practiceBranches(shownSnapshot, shown);
  const mapGhost = previewAnswers ? practiceBranches(before, answers) : null;
  const storyChange = selectedRow?.computed?.change ?? adhocChange ?? null;
  const deltas: Partial<Record<BranchId, string>> = previewAnswers && storyChange ? branchChanges(storyChange, answers, previewAnswers) : {};
  const futuresByBranch = BRANCH_ORDER.reduce(
    (acc, id) => ({ ...acc, [id]: whatIfs.rows.filter((r) => branchOfWhatIf(r.kind) === id && r.computed) }),
    {} as Record<BranchId, WhatIfRow[]>
  );
  const role = ROLE_CHOICES.find((r) => r.id === project.profile.roles[0])?.label;
  const mapTitle = { eyebrow: heading.heading, title: shown.identity.title, facets: [...shown.identity.facets, ...(role ? [role] : [])] };
  const selectFuture = (id: string | null) => {
    setAdhoc(null);
    setSelectedId(id);
    if (id) trackArchitectEvent("architect_replacement_preview", { source: `what-if:${id}` });
  };
  const openLeaf = (leaf: BranchLeaf) => {
    if (leaf.id.startsWith("tool:")) setSheet(`tool:${leaf.id.slice(5)}` as SheetId);
    else if (leaf.id.startsWith("work:")) setStation(leaf.id.slice(5) as WorldObjectId);
  };
  const story =
    previewAfter && storyChange && previewPhrase
      ? { phrase: previewPhrase, change: storyChange, after: previewAfter }
      : null;
  const focusedBranch = focused ? mapBranches.find((b) => b.id === focused) ?? null : null;
  const mobileBranch = mobileOpen ? mapBranches.find((b) => b.id === mobileOpen) ?? null : null;

  return (
    <div className="bg-canvas">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 pt-5 text-[13px] text-label-tertiary sm:px-8">
        <span className="min-w-0 truncate">
          <span className="max-sm:hidden">
            Practice Architect <span aria-hidden>·</span>{" "}
          </span>
          {saveStatus === "saving" ? "Saving…" : saveStatus === "error" ? "Not saved: this browser is blocking storage" : "Saved in this browser"}
        </span>
        <span className="flex items-center gap-2">
          <span role="group" aria-label="View" className="inline-flex rounded-full bg-fill-quaternary p-0.5">
            {(["map", "plan"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`rounded-full px-3.5 py-1 text-[13px] font-medium transition-colors ${view === v ? "bg-white text-label-primary shadow-subtle" : "text-label-secondary hover:text-label-primary"}`}
              >
                {v === "map" ? "Map" : "Plan"}
              </button>
            ))}
          </span>
          <button type="button" onClick={newPlan} className="rounded-full px-3 py-1.5 font-medium text-label-secondary hover:bg-fill-quaternary hover:text-label-primary">
            New plan
          </button>
        </span>
      </div>

      {view === "map" ? (
        <div className="mx-auto max-w-[1440px] px-5 pb-20 pt-4 sm:px-8">
          {intentionId === "software" && (
            <SoftwareIntake
              displayMap={displayMap}
              current={current}
              note={intakeNote}
              onAdd={(slug) => setCurrentTools([...current.map((c) => c.slug), slug])}
              onRemove={(slug) => setCurrentTools(current.map((c) => c.slug).filter((s) => s !== slug))}
            />
          )}
          {lastChange && !story && (
            <div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-full border border-separator bg-white/80 py-1.5 pl-5 pr-1.5 text-[13.5px] text-label-secondary shadow-subtle backdrop-blur">
              <span className="truncate">You {lastChange.phrase}. Everything has been worked out again.</span>
              <span className="flex shrink-0 items-center gap-1">
                <button type="button" onClick={undo} className="rounded-full px-3 py-1 font-medium text-label-primary hover:bg-fill-quaternary">
                  Undo
                </button>
                <button type="button" onClick={() => setLastChange(null)} aria-label="Dismiss" className="rounded-full px-2 py-1 text-label-tertiary hover:bg-fill-quaternary">
                  ×
                </button>
              </span>
            </div>
          )}

          {/* Desktop: the map, and beside it what is in focus. */}
          <div className="hidden gap-6 xl:grid xl:grid-cols-[minmax(0,1fr)_380px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
            <PracticeCanvas
              title={mapTitle}
              branches={mapBranches}
              ghostBranches={mapGhost}
              answers={shown}
              ghostAnswers={ghost}
              deltas={deltas}
              futures={futuresByBranch}
              focused={focused}
              selectedId={selectedId}
              previewKey={story ? `${selectedId ?? adhoc?.phrase}` : null}
              onFocus={(id) => {
                setFocused(id);
                if (id) trackArchitectEvent("architect_area_view", { source: `map:${id}` });
              }}
              onSelectFuture={selectFuture}
              onOpenLeaf={openLeaf}
              onEditDetails={() => setSheet("details")}
              discMode={intentionId === "leave-job" && shown.salary ? "job" : "profit"}
            />
            <aside className="xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:self-start xl:overflow-y-auto">
              <div className="space-y-8 rounded-[28px] border border-separator/70 bg-white/70 p-6 shadow-[0_10px_30px_rgba(74,67,54,0.06)] backdrop-blur-xl">
                {story && <FutureStory phrase={story.phrase} change={story.change} before={before} after={story.after} onApply={adoptPreview} onCancel={() => selectFuture(null)} />}
                {focusedBranch ? (
                  <div className={story ? "border-t border-separator pt-6" : ""}>
                    <BranchDetail
                      branch={focusedBranch}
                      profile={shownSnapshot.project.profile}
                      answers={shown}
                      model={before.model}
                      previewing={!!story}
                      toolsNote={toolsNote}
                      rows={futuresByBranch[focusedBranch.id] ?? []}
                      pending={whatIfs.pending}
                      selectedId={selectedId}
                      onSelect={selectFuture}
                      onOpen={(s) => setSheet(s)}
                      onOpenLeaf={openLeaf}
                      onEconomics={(next) => editNumbers(next, "changed a key number")}
                      onClose={() => setFocused(null)}
                    />
                  </div>
                ) : (
                  !story && (
                    <section aria-labelledby="map-futures">
                      <h2 id="map-futures" className="font-display text-[26px] leading-tight text-label-primary">
                        What if you…
                      </h2>
                      <p className="mb-5 mt-1 text-[13.5px] text-label-secondary">Each change is worked out for this practice before you choose it. Choose one to see the whole practice move.</p>
                      <FuturesList rows={whatIfs.rows} pending={whatIfs.pending} selectedId={selectedId} leadId={leadId} onSelect={selectFuture} />
                    </section>
                  )
                )}
              </div>
            </aside>
          </div>

          {/* Phone: the practice, its branches as tiles, the futures to swipe. */}
          <div className="xl:hidden">
            <MobileMap
              title={mapTitle}
              branches={mapBranches}
              answers={shown}
              ghostAnswers={ghost}
              deltas={deltas}
              rows={whatIfs.rows}
              selectedId={selectedId}
              leadId={leadId}
              onOpenBranch={(id) => setMobileOpen(id)}
              onSelectFuture={selectFuture}
              onEditDetails={() => setSheet("details")}
              discMode={intentionId === "leave-job" && shown.salary ? "job" : "profit"}
            />
          </div>
        </div>
      ) : (
      <div className="mx-auto grid max-w-[1320px] grid-cols-[minmax(0,1fr)] gap-x-16 px-5 pb-24 pt-6 [grid-template-areas:'head'_'rail'_'body'] sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,400px)] lg:[grid-template-areas:'head_rail'_'body_rail'] lg:[grid-template-rows:auto_1fr]">
        <div className="[grid-area:head]">
          {intentionId === "software" && (
            <SoftwareIntake
              displayMap={displayMap}
              current={current}
              note={intakeNote}
              onAdd={(slug) => setCurrentTools([...current.map((c) => c.slug), slug])}
              onRemove={(slug) => setCurrentTools(current.map((c) => c.slug).filter((s) => s !== slug))}
            />
          )}
          <PracticeHead {...viewProps} />
        </div>

        <aside className="mt-12 space-y-12 [grid-area:rail] lg:sticky lg:top-24 lg:mt-0 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:pb-8 lg:pr-1">
          <WhatIfList
            rows={whatIfs.rows}
            pending={whatIfs.pending}
            selectedId={selectedId}
            leadId={leadId}
            before={before}
            onSelect={selectFuture}
            onAdopt={adoptRow}
            pinned={adhoc && adhocAfter && adhocChange ? { phrase: adhoc.phrase, change: adhocChange, after: adhocAfter } : null}
            onAdoptPinned={adoptPreview}
            onDismissPinned={() => setAdhoc(null)}
          />
        </aside>

        <div className="mt-12 [grid-area:body]">
          <PracticeBody
            {...viewProps}
            toolsNote={toolsNote}
            afterCapacity={<KeyNumbers model={before.model} onChange={(next: EconomicsAssumptions) => editNumbers(next, "changed a key number")} onOpenModel={() => setSheet("numbers")} disabled={!!previewPhrase} />}
          />
        </div>
      </div>
      )}

      {/* Phone sheets: a branch in full, and the story of a future. */}
      {view === "map" && mobileBranch && (
        <div className="xl:hidden">
          <MobileSheet label={mobileBranch.title} onClose={() => setMobileOpen(null)}>
            <BranchDetail
              branch={mobileBranch}
              profile={shownSnapshot.project.profile}
              answers={shown}
              model={before.model}
              previewing={!!story}
              toolsNote={toolsNote}
              rows={futuresByBranch[mobileBranch.id] ?? []}
              pending={whatIfs.pending}
              selectedId={selectedId}
              onSelect={(id) => {
                setMobileOpen(null);
                selectFuture(id);
              }}
              onOpen={(s) => {
                setMobileOpen(null);
                setSheet(s);
              }}
              onOpenLeaf={(leaf) => {
                setMobileOpen(null);
                openLeaf(leaf);
              }}
              onEconomics={(next) => editNumbers(next, "changed a key number")}
              onClose={() => setMobileOpen(null)}
            />
          </MobileSheet>
        </div>
      )}
      {view === "map" && story && isPhone && (
        <MobileSheet label={`What if you ${story.phrase}`} onClose={() => selectFuture(null)} tall={false}>
          <FutureStory phrase={story.phrase} change={story.change} before={before} after={story.after} onApply={adoptPreview} onCancel={() => selectFuture(null)} />
        </MobileSheet>
      )}

      {sheet && !toolSlug && (
        <DepthSheet title={SHEET_TITLES[sheet] ?? ""} onClose={closeSheet} wide={sheet === "coverage" || sheet === "setups"}>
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
            <SoftwareIntake
              displayMap={displayMap}
              current={current}
              note={intakeNote}
              onAdd={(slug) => setCurrentTools([...current.map((c) => c.slug), slug])}
              onRemove={(slug) => setCurrentTools(current.map((c) => c.slug).filter((s) => s !== slug))}
            />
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
            setSheet(null);
            setSelectedId(null);
            setAdhoc({ phrase: move.label.replace(/^./, (c) => c.toLowerCase()), kind: "tools", project: move.project });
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

      {previewPhrase && (
        <p className="sr-only" role="status" aria-live="polite">
          Showing the practice if you {previewPhrase}.
        </p>
      )}
      {whatIfs.pending && whatIfs.rows.length > 0 && <Loader2 className="sr-only" aria-hidden />}
    </div>
  );
}
