"use client";

/**
 * Practice Architect: the practice as one object you design.
 *
 * The page is the practice. A sentence describes it (every word a control),
 * the Practice Map shows how it runs (what it accomplishes, and each product
 * once, across everything it carries), other versions of it sit beside, and
 * its first two years run underneath. Every change is previewed on the map
 * itself with its consequences before it is made, and can be undone.
 *
 * Orchestration only. Coverage, cost, optimization and money all come from
 * the domain: practice-map, architecture-moves (optimizer), the derived
 * practice model (cost and economics engines) and the decision artifact.
 * The detailed perspectives (every setup, the full financial model, the
 * launch plan) are one step down, not tabs.
 */

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useArchitectProducts } from "@/domains/architect/hooks/useArchitectProducts";
import { profileToFingerprint } from "@/domains/architect/adapters/profile-to-fingerprint";
import { deriveWorldState } from "@/domains/architect/world/world-state";
import type { WorldObjectId } from "@/domains/architect/world/object-registry";
import { derivePracticeMap, diffPracticeMaps } from "@/domains/architect/world/practice-map";
import { gapFillCapabilities, reconcileCoverage } from "@/domains/architect/world/coverage";
import type { CapabilityId } from "@/domains/architect/schemas/lifecycle";
import type { PracticeProfile, PracticeProject, ToolAssignment } from "@/domains/architect/schemas/practice-project";
import type { ProductOption } from "@/domains/architect/services/capability-recommendation-service";
import { derivePracticeModel } from "@/domains/architect/services/practice-model";
import { previewSelectionCost, type SelectionPlan } from "@/domains/architect/services/selection-preview";
import {
  composeMove,
  consequencesOf,
  fillOpenMove,
  practiceVersions,
  versionMove,
  type ArchitectureMove,
} from "@/domains/architect/services/architecture-moves";
import { EQUAL_PRIORITIES } from "@/domains/architect/engines/architecture-optimizer";
import { buildArchitectureDecision } from "@/domains/decision/architecture-decision";
import { scenarioPayload } from "@/domains/decision/scenario";
import { trackArchitectEvent } from "@/domains/architect/analytics";
import { markFirstInteraction } from "@/components/path/analytics";
import { followProfile } from "@/domains/practice-economics/examples";
import { formatDollars, formatSessions, type EconomicsAssumptions, type EconomicsFigures } from "@/domains/practice-economics";
import { useFlag } from "@/lib/live/client";
import { ACCOUNTS_ENABLED } from "@/lib/config/launch";
import { AccountMenu } from "@/components/workspace/AccountMenu";
import { ConflictBanner } from "@/components/workspace/ConflictBanner";
import { useWorkspace } from "@/components/workspace/useWorkspace";
import { usePracticeProject } from "../world/usePracticeProject";
import { ObjectInspector } from "../world/ObjectInspector";
import { PracticeOnboarding } from "../world/PracticeOnboarding";
import { EconomicsPanel } from "../world/EconomicsPanel";
import { SetupsPerspective } from "../world/SetupsPerspective";
import { SetupPlan } from "../world/SetupPlan";
import { SavedScenarios } from "../world/SavedScenarios";
import type { ArchitectLive } from "./live";
import { PracticeMap } from "./PracticeMap";
import { PracticeSentence, bucketFor } from "./PracticeSentence";
import { ProductInspector } from "./ProductInspector";
import { PracticeFuture } from "./PracticeFuture";
import { PracticeVersions, type VersionView } from "./PracticeVersions";
import { assignLaneColors } from "./lane-colors";

type Detail = "setups" | "numbers" | "plan" | "profile" | null;

const STARTING_PROFILE: PracticeProfile = {
  roles: ["therapist"],
  size: "solo",
  providerCount: 1,
  stage: "new",
  delivery: "hybrid",
  payment: "cash",
  services: ["psychotherapy"],
  states: [],
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function PracticeStudio({ live }: { live: ArchitectLive }) {
  const draftOn = useFlag(live.draftFlag, "architect.draft-stack");
  const {
    project,
    isHydrated,
    saveStatus,
    saveError,
    recovery,
    dismissRecovery,
    downloadRecoveredOriginal,
    completeOnboarding,
    assignProduct,
    removeProductFromCapabilities,
    extendCoverage,
    recordDecision,
    clearDecision,
    setTaskStatus,
    confirmSuggestion,
    setEconomics,
    replaceAssignments,
    reset,
    syncState,
    syncMessage,
    practiceId,
    account,
    entitlements,
    conflict,
    keepLocal,
    keepServer,
    refreshAccount,
  } = usePracticeProject({ catalogVersion: live.catalogVersion });
  const workspace = useWorkspace({ practiceId, account, entitlements });
  const { metadataMap, displayMap, isInitialLoading, error } = useArchitectProducts(live.catalogVersion);
  const ready = metadataMap.size > 0;
  const ctx = useMemo(() => ({ metadataMap, displayMap }), [metadataMap, displayMap]);

  const [draftProfile, setDraftProfile] = useState<PracticeProfile>(STARTING_PROFILE);
  const [selectedLane, setSelectedLane] = useState<string | null>(null);
  const [selectedStation, setSelectedStation] = useState<WorldObjectId | null>(null);
  const [preview, setPreview] = useState<ArchitectureMove | null>(null);
  const [undo, setUndo] = useState<{ label: string; assignments: ToolAssignment[]; economics?: EconomicsAssumptions; profile: PracticeProfile } | null>(null);
  const [baseline, setBaseline] = useState<{ figures: EconomicsFigures; cause: string } | null>(null);
  const [profileNote, setProfileNote] = useState<{ text: string; fill: boolean } | null>(null);
  const [detail, setDetail] = useState<Detail>(null);
  const [checkoutCancelled, setCheckoutCancelled] = useState(false);
  const [scenarioNote, setScenarioNote] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);
  const mapRef = useRef<HTMLElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [detail]);
  // A previewed change is seen on the map, so bring the map into view.
  useEffect(() => {
    if (!preview) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    mapRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [preview]);

  // Deep links from the Blueprint page and a cancelled checkout.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const step = params.get("step");
    if (step === "numbers" || step === "plan" || step === "setups") setDetail(step);
    if (params.get("blueprint") === "cancelled") {
      setDetail("numbers");
      setCheckoutCancelled(true);
    }
  }, []);

  // --- The model ----------------------------------------------------------
  const model = useMemo(() => (project && ready ? derivePracticeModel(project, metadataMap) : null), [project, ready, metadataMap]);
  const fingerprint = useMemo(() => model?.fingerprint ?? (project ? profileToFingerprint(project.profile) : null), [model, project]);
  const world = useMemo(() => (project ? deriveWorldState(project) : null), [project]);
  const map = useMemo(() => (project ? derivePracticeMap(project, metadataMap) : null), [project, metadataMap]);
  const now = project?.updatedAt ?? "";

  // The practice as it would be, while a change is previewed.
  const previewMap = useMemo(() => (preview ? derivePracticeMap(preview.project, metadataMap) : null), [preview, metadataMap]);
  const previewModel = useMemo(() => (preview && ready ? derivePracticeModel(preview.project, metadataMap) : null), [preview, ready, metadataMap]);
  const diff = useMemo(() => (map && previewMap ? diffPracticeMaps(map, previewMap) : null), [map, previewMap]);
  const consequences = useMemo(() => (model && previewModel ? consequencesOf(model, previewModel) : null), [model, previewModel]);

  // Colors stay with a product for the session.
  const colorsRef = useRef<Record<string, string>>({});
  const colors = useMemo(() => {
    const slugs = [...(map?.lanes ?? []), ...(previewMap?.lanes ?? [])].map((l) => l.slug);
    colorsRef.current = assignLaneColors(colorsRef.current, slugs);
    return colorsRef.current;
  }, [map, previewMap]);

  // Other versions of this practice, from the decision artifact.
  const deferredProject = useDeferredValue(project);
  const decision = useMemo(() => {
    if (!deferredProject || !ready || !deferredProject.onboardingComplete) return null;
    return buildArchitectureDecision({
      project: deferredProject,
      metadataMap,
      displayMap,
      catalogVersion: live.catalogVersion,
      now: deferredProject.updatedAt,
      priorities: EQUAL_PRIORITIES,
    });
  }, [deferredProject, ready, metadataMap, displayMap, live.catalogVersion]);
  const versionViews = useMemo<VersionView[]>(() => {
    if (!decision || !deferredProject) return [];
    return practiceVersions(decision).flatMap((version) => {
      const move = versionMove(deferredProject, ctx, decision, version.alternativeId, version.label, deferredProject.updatedAt);
      return move ? [{ version, map: derivePracticeMap(move.project, metadataMap), moveId: move.id }] : [];
    });
  }, [decision, deferredProject, ctx, metadataMap]);

  // Saved projects from before automatic coverage: fill what each chosen product already covers.
  const applicable = useMemo(
    () => new Set<CapabilityId>(world?.objects.filter((o) => !o.definition.isExternal).flatMap((o) => o.definition.capabilityIds) ?? []),
    [world]
  );
  const reconciled = useRef<string | null>(null);
  useEffect(() => {
    if (!project || !world || !ready || reconciled.current === project.id) return;
    reconciled.current = project.id;
    extendCoverage(reconcileCoverage(project, metadataMap, applicable));
  }, [project, world, ready, metadataMap, applicable, extendCoverage]);

  // Funnel counts only.
  const funnel = useRef<{ started?: boolean; visit?: boolean }>({});
  useEffect(() => {
    if (!isHydrated || !project) return;
    if (!project.onboardingComplete && !funnel.current.started) {
      funnel.current.started = true;
      trackArchitectEvent("architect_fingerprint_start", { source: "practice-studio" });
    }
    if (project.onboardingComplete && !funnel.current.visit) {
      funnel.current.visit = true;
      trackArchitectEvent("architect_stack_load", { source: "practice-studio", productsCount: project.assignments.length });
    }
  }, [isHydrated, project]);

  // --- Changes ------------------------------------------------------------
  const markBaseline = useCallback(
    (cause: string) => {
      if (model?.economics.status !== "complete") return;
      const figures = model.economics.figures;
      setBaseline((b) => (b ? { ...b, cause: "Your changes" } : { figures, cause }));
    },
    [model]
  );

  const apply = useCallback(
    (move: ArchitectureMove) => {
      if (!project) return;
      setUndo({ label: move.label, assignments: project.assignments, economics: project.economics, profile: project.profile });
      markBaseline(move.label);
      replaceAssignments(move.project.assignments);
      trackArchitectEvent(move.kind === "replace" ? "architect_product_replace" : "architect_setup_applied", {
        productsCount: new Set(move.project.assignments.map((a) => a.productSlug)).size,
        source: move.kind,
      });
      setPreview(null);
      setSelectedLane(null);
      setProfileNote(null);
    },
    [project, markBaseline, replaceAssignments]
  );

  const compose = useCallback(
    (profile: PracticeProfile) => {
      if (!project || !ready) return;
      setComposing(true);
      markFirstInteraction("architect");
      completeOnboarding(profile);
      const base: PracticeProject = { ...project, profile, onboardingComplete: true, economics: project.economics ? followProfile(project.economics, profile) : undefined };
      if (project.economics) setEconomics(base.economics!);
      const move = draftOn ? composeMove(base, ctx, new Date().toISOString()) : null;
      if (move) {
        replaceAssignments(move.project.assignments);
        trackArchitectEvent("architect_blueprint_generated", { mode: "build-for-me", productsCount: move.adds.length, source: "compose" });
      }
      setComposing(false);
    },
    [project, ready, completeOnboarding, setEconomics, ctx, draftOn, replaceAssignments]
  );

  const changeProfile = useCallback(
    (next: PracticeProfile) => {
      if (!project || !map) return;
      const before = map;
      const after = derivePracticeMap({ ...project, profile: next }, metadataMap);
      const d = diffPracticeMaps(before, after);
      markBaseline("Your practice change");
      setUndo({ label: "your practice change", assignments: project.assignments, economics: project.economics, profile: project.profile });
      completeOnboarding(next);
      if (project.economics) setEconomics(followProfile(project.economics, next));
      const appeared = after.stations.filter((s) => d.stations[s.objectId] === "appears");
      const gone = before.stations.filter((s) => d.stations[s.objectId] === "disappears");
      const parts: string[] = [];
      if (appeared.length) parts.push(`${appeared.map((s) => `“${s.outcome}”`).join(" and ")} ${appeared.length === 1 ? "is" : "are"} now part of the practice`);
      if (gone.length) parts.push(`${gone.map((s) => `“${s.outcome}”`).join(" and ")} no longer ${gone.length === 1 ? "applies" : "apply"}`);
      const openNow = after.stations.filter((s) => s.state === "open").length;
      setProfileNote(parts.length ? { text: `${parts.join("; ")}.`, fill: openNow > 0 && after.lanes.length > 0 } : null);
    },
    [project, map, metadataMap, markBaseline, completeOnboarding, setEconomics]
  );

  const undoLast = () => {
    if (!undo) return;
    completeOnboarding(undo.profile);
    replaceAssignments(undo.assignments);
    if (undo.economics) setEconomics(undo.economics);
    setUndo(null);
    setBaseline(null);
    setProfileNote(null);
  };

  // --- Choosing a product for one function (the station inspector) ---------
  const station = selectedStation && world ? (world.byId.get(selectedStation) ?? null) : null;
  const planSelection = useCallback(
    (option: ProductOption): (SelectionPlan & { additional: CapabilityId[] }) | null => {
      if (!station || !project) return null;
      const requested = option.coversRequested.map((c) => c.capabilityId);
      if (requested.length === 0) return null;
      const additional = gapFillCapabilities({ project, productSlug: option.productSlug, metadata: metadataMap.get(option.productSlug), applicable, claimed: new Set(requested) });
      const replaced = station.assignments.find((a) => a.suggested && a.productSlug !== option.productSlug);
      return {
        additional,
        replaced: replaced ? { productSlug: replaced.productSlug, capabilityIds: station.definition.capabilityIds } : null,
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
    [station, project, metadataMap, applicable]
  );
  const previewSelection = useCallback(
    (option: ProductOption) => {
      const plan = planSelection(option);
      if (!plan || !project || !fingerprint || !ready) return null;
      return previewSelectionCost(project, plan, fingerprint, metadataMap);
    },
    [planSelection, project, fingerprint, ready, metadataMap]
  );
  const stationTargets = () => (station ? (station.definition.isExternal ? [station.definition.objectId as unknown as never] : station.definition.capabilityIds) : []);

  // --- Render -------------------------------------------------------------
  if (!isHydrated || !project || !world || !map || !fingerprint) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-5 py-10">
        <h1 className="sr-only">Practice Architect: design your mental health practice</h1>
        <div className="h-12 w-3/4 animate-pulse rounded-lg bg-fill-quaternary" />
        <div className="mt-8 h-80 w-full animate-pulse rounded-2xl bg-fill-quaternary" />
      </div>
    );
  }

  const firstRun = !project.onboardingComplete;
  const rawShown = firstRun ? derivePracticeMap({ ...project, profile: draftProfile, assignments: [] }, metadataMap) : (previewMap ?? map);
  // While previewing, keep products where they were: a product coming in
  // takes the row of the one it replaces, which is shown leaving beneath it.
  const shownMap = previewMap && diff ? { ...rawShown, lanes: orderLikeBefore(map.lanes.map((l) => l.slug), rawShown.lanes, diff.lanesAdded) } : rawShown;
  const leaving = diff ? map.lanes.filter((l) => diff.lanesRemoved.includes(l.slug)) : [];
  const lane = selectedLane ? (map.lanes.find((l) => l.slug === selectedLane) ?? null) : null;
  const figures = model?.economics.status === "complete" ? model.economics.figures : null;
  const carried = map.counts.supported + map.counts.partial;

  if (detail) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-canvas">
        <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-5 pt-5">
          <button type="button" onClick={() => setDetail(null)} className="inline-flex items-center gap-1.5 rounded-full border border-separator bg-surface px-3 py-1.5 text-[13px] font-medium text-label-primary hover:bg-fill-quaternary">
            <ArrowLeft className="h-3.5 w-3.5" /> Your practice
          </button>
          <span className="text-[13px] text-label-secondary">
            {detail === "setups" ? "Every complete setup" : detail === "numbers" ? "The full financial model" : detail === "plan" ? "Launch plan" : "Every detail of your practice"}
          </span>
        </div>
        {checkoutCancelled && detail === "numbers" && (
          <p role="status" className="mx-auto mt-4 max-w-[1600px] px-5 text-[14px] text-label-secondary">
            Checkout was cancelled and nothing was charged. Your practice and numbers are saved here.
          </p>
        )}
        {scenarioNote && <p role="status" className="mx-auto mt-4 max-w-[1600px] px-5 text-[14px] text-label-primary">{scenarioNote}</p>}
        {detail === "numbers" && model && (
          <>
            <EconomicsPanel project={project} model={model} displayMap={displayMap} onChange={setEconomics} />
            {ACCOUNTS_ENABLED && renderScenarios()}
          </>
        )}
        {detail === "setups" && (
          <>
            <SetupsPerspective
              project={project}
              metadataMap={metadataMap}
              displayMap={displayMap}
              catalogVersion={live.catalogVersion}
              onApply={(assignments, label) => {
                setUndo({ label, assignments: project.assignments, economics: project.economics, profile: project.profile });
                markBaseline(label);
                replaceAssignments(assignments);
                setDetail(null);
              }}
              onSave={
                ACCOUNTS_ENABLED && workspace.can.scenarios
                  ? async (d, name) => {
                      if (!d.selected) return;
                      const saved = { ...project, assignments: d.selected.assignments };
                      const r = await workspace.saveScenario({ kind: "architecture", name, project: saved, decision: scenarioPayload(derivePracticeModel(saved, metadataMap), live.catalogVersion, d), catalogVersion: live.catalogVersion });
                      setScenarioNote(r.ok ? `Saved "${name}" as a scenario.` : (r.error ?? "Could not save the scenario."));
                    }
                  : undefined
              }
            />
            {ACCOUNTS_ENABLED && renderScenarios()}
          </>
        )}
        {detail === "plan" && <SetupPlan project={project} world={world} cost={model?.cost ?? null} displayMap={displayMap} onSetTaskStatus={setTaskStatus} />}
        {detail === "profile" && (
          <PracticeOnboarding
            initialProfile={project.profile}
            onComplete={(profile) => {
              changeProfile(profile);
              setDetail(null);
            }}
          />
        )}
      </div>
    );
  }

  function renderScenarios() {
    if (!project || !model) return null;
    return (
      <div className="mx-auto max-w-[1600px] px-2 pb-8 sm:px-5">
        <SavedScenarios
          workspace={workspace}
          metadataMap={metadataMap}
          catalogVersion={live.catalogVersion}
          onOpen={(scenarioProject, name) => {
            setUndo({ label: `"${name}"`, assignments: project.assignments, economics: project.economics, profile: project.profile });
            replaceAssignments(scenarioProject.assignments);
            if (scenarioProject.economics) setEconomics(scenarioProject.economics);
          }}
          onSaveCurrent={async () => {
            const name = `Tools and numbers, ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
            const r = await workspace.saveScenario({ kind: "combined", name, project, decision: scenarioPayload(model, live.catalogVersion), catalogVersion: live.catalogVersion });
            setScenarioNote(r.ok ? `Saved "${name}" as a scenario.` : (r.error ?? "Could not save the scenario."));
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-canvas pb-32">
      <h1 className="sr-only">Practice Architect: {firstRun ? "describe your practice" : project.name}</h1>

      {/* Notices */}
      {(ACCOUNTS_ENABLED || recovery || (saveStatus === "error" && saveError)) && (
        <div className="mx-auto max-w-[1440px] px-5 pt-3">
          {ACCOUNTS_ENABLED && (
            <div className="flex justify-end">
              <AccountMenu account={account} syncState={syncState} syncMessage={syncMessage} onSignedOut={refreshAccount} />
            </div>
          )}
          {ACCOUNTS_ENABLED && <ConflictBanner conflict={conflict} onKeepLocal={keepLocal} onKeepServer={keepServer} />}
          {saveStatus === "error" && saveError && <p role="alert" className="text-[13px] text-negative">{saveError}</p>}
          {recovery && (
            <div role="status" className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-caution-50 px-4 py-2 text-[13px] text-caution-900">
              <p className="min-w-0 flex-1">{recovery.message}</p>
              <span className="flex gap-3">
                <button onClick={downloadRecoveredOriginal} className="font-medium underline">Download original</button>
                <button onClick={dismissRecovery} className="font-medium">Dismiss</button>
              </span>
            </div>
          )}
        </div>
      )}

      {/* The practice, in one sentence ------------------------------------ */}
      <section className="mx-auto max-w-[1440px] px-5 pt-8 sm:pt-12">
        <p className="text-[12px] font-medium uppercase tracking-[0.14em] text-label-tertiary">Practice Architect</p>
        <div className="mt-3 max-w-[64rem]">
          <PracticeSentence profile={firstRun ? draftProfile : project.profile} onChange={firstRun ? setDraftProfile : changeProfile} />
        </div>
        {firstRun ? (
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            {draftOn && (
              <button
                type="button"
                disabled={!ready || composing}
                onClick={() => compose(draftProfile)}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-label-primary px-6 text-[16px] font-medium text-white transition-colors hover:bg-accent disabled:opacity-40"
              >
                {!ready ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {ready ? "Compose my practice" : "Loading the catalog"}
              </button>
            )}
            <p className="max-w-md text-[14px] text-label-secondary">
              Change any underlined word. HeyPsych composes the products that carry everything below, priced for your practice. Nothing is bought or shared.
            </p>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-label-secondary">
            <span aria-live="polite">{saveStatus === "saving" ? "Saving…" : saveStatus === "error" ? "Not saved" : "Saved on this device"}</span>
            <button type="button" onClick={() => setDetail("profile")} className="underline underline-offset-2 hover:text-label-primary">
              Every detail
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Start over? This clears your practice and every product in it.")) {
                  reset();
                  setUndo(null);
                  setBaseline(null);
                  setPreview(null);
                }
              }}
              className="underline underline-offset-2 hover:text-label-primary"
            >
              Start over
            </button>
          </div>
        )}
      </section>

      {/* The map ----------------------------------------------------------- */}
      <section ref={mapRef} aria-label="How your practice runs" className="mx-auto mt-10 scroll-mt-20 max-w-[1440px] px-4 sm:px-5">
        {error && <p role="alert" className="mb-3 text-[14px] text-negative">We could not load the product catalog. Your practice is saved; try reloading the page.</p>}
        {(undo || profileNote) && !preview && (
          <div role="status" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] text-label-primary">
            {profileNote ? <span>{profileNote.text}</span> : <span>Changed: {undo!.label}.</span>}
            {profileNote?.fill && ready && (
              <button
                type="button"
                onClick={() => {
                  const move = fillOpenMove(project, ctx, new Date().toISOString());
                  if (move) setPreview(move);
                  else setProfileNote({ text: "Nothing in the catalog carries what is open while keeping your products. Choose each open part yourself.", fill: false });
                }}
                className="rounded-full bg-label-primary px-3.5 py-1.5 text-[13px] font-medium text-white hover:bg-accent"
              >
                Carry what is open
              </button>
            )}
            {undo && (
              <button type="button" onClick={undoLast} className="rounded-full border border-separator bg-surface px-3 py-1 text-[13px] font-medium hover:bg-fill-quaternary">
                Undo
              </button>
            )}
          </div>
        )}
        {preview && (
          <p className="mb-4 text-[14px] text-label-secondary">
            Previewing <strong className="font-semibold text-label-primary">{preview.label}</strong>. Your practice has not changed.
          </p>
        )}

        <div>
          <PracticeMap
            map={shownMap}
            colors={colors}
            displayMap={displayMap}
            diff={preview ? diff : null}
            leaving={preview ? leaving : []}
            selectedLane={selectedLane}
            selectedStation={selectedStation}
            onSelectLane={(slug) => {
              if (firstRun || (preview && !map.lanes.some((l) => l.slug === slug))) return;
              setSelectedStation(null);
              setSelectedLane(slug);
              trackArchitectEvent("architect_product_drawer_open", { productSlug: slug });
            }}
            onSelectStation={(id) => {
              if (firstRun) completeOnboarding(draftProfile);
              setPreview(null);
              setSelectedLane(null);
              setSelectedStation(id as WorldObjectId);
            }}
          />
        </div>

        {/* The next decision, when something is open */}
        {!firstRun && !preview && !profileNote && ready && map.counts.open > 0 && map.counts.products > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-l-2 border-negative-600 pl-4">
            <p className="text-[15px] text-label-primary">
              <span className="font-semibold">Next decision.</span> Nothing carries{" "}
              {map.stations.filter((s) => s.state === "open").map((s) => `“${s.outcome.toLowerCase()}”`).join(" or ")} yet.
            </p>
            <button
              type="button"
              onClick={() => {
                const move = fillOpenMove(project, ctx, new Date().toISOString());
                if (move) setPreview(move);
                else setProfileNote({ text: "Nothing in the catalog carries what is open while keeping your products. Choose each open part on the map.", fill: false });
              }}
              className="rounded-full bg-label-primary px-3.5 py-1.5 text-[13px] font-medium text-white hover:bg-accent"
            >
              See what would carry it
            </button>
          </div>
        )}

        {/* What it adds up to */}
        {!firstRun && model && (
          <p className="mt-8 max-w-5xl text-[18px] leading-relaxed text-label-primary sm:text-[21px]">
            {map.counts.products === 0 ? (
              <>Nothing carries this practice yet. {draftOn && ready && <InlineAction onClick={() => compose(project.profile)}>Compose it</InlineAction>} or choose any part above.</>
            ) : (
              <>
                <strong className="font-semibold">{plural(map.counts.products, "product")}</strong> {map.counts.products === 1 ? "carries" : "carry"} {carried} of the {map.counts.stations} things this practice does
                {map.counts.open > 0 && <span className="text-negative-700"> ({map.counts.open} still open)</span>}, for{" "}
                <strong className="font-semibold tabular-nums">{formatDollars(model.cost.knownMonthlyCents)} a month</strong>
                {model.cost.isIncomplete && <span className="text-label-secondary"> plus {plural(model.cost.unknownCount + model.cost.quoteCount, "price")} not published</span>}
                .{" "}
                {figures && (
                  <>
                    At a full caseload it earns <strong className="font-semibold tabular-nums">{formatDollars(figures.annual.operatingProfitCents)} a year</strong> before your own pay
                    {figures.breakEven.sessionsPerWeek !== null && <> and breaks even at {formatSessions(figures.breakEven.sessionsPerWeek)} sessions a week</>}.
                    {model.economics.status === "complete" && model.economics.examples.length > 0 && <span className="text-label-secondary"> Example figures until you enter yours.</span>}
                  </>
                )}
              </>
            )}
          </p>
        )}
      </section>

      {/* Other versions ----------------------------------------------------- */}
      {!firstRun && decision && versionViews.length > 1 && (
        <section aria-labelledby="versions" className="mx-auto mt-16 max-w-[1440px] px-4 sm:px-5">
          <h2 id="versions" className="font-display text-[26px] leading-tight text-label-primary sm:text-[30px]">Other ways to build it</h2>
          <p className="mb-5 mt-1 max-w-2xl text-[15px] text-label-secondary">Complete versions of this practice the setup optimizer found, each best at something. Choose one to see it on your map.</p>
          <PracticeVersions
            views={versionViews}
            decision={decision}
            colors={colors}
            previewingId={preview?.id ?? null}
            onPreview={(view) => {
              const move = versionMove(project, ctx, decision, view.version.alternativeId, view.version.label, new Date().toISOString());
              if (move) {
                setSelectedLane(null);
                setSelectedStation(null);
                setPreview(move);
              }
            }}
            onOpenAll={() => setDetail("setups")}
          />
        </section>
      )}

      {/* The first two years ------------------------------------------------ */}
      {!firstRun && model && (
        <section aria-labelledby="future" className="mx-auto mt-16 max-w-[1440px] px-4 sm:px-5">
          <h2 id="future" className="font-display text-[26px] leading-tight text-label-primary sm:text-[30px]">Its first two years</h2>
          <div className="mt-4">
            <PracticeFuture
              model={model}
              baseline={baseline}
              onChange={(next, cause) => {
                markBaseline(cause);
                setEconomics(next);
                trackArchitectEvent("architect_economics_edit", { source: "studio" });
              }}
              onHeadcount={(n) => changeProfile({ ...project.profile, size: bucketFor(n), providerCount: n })}
              onClearBaseline={() => setBaseline(null)}
              onOpenModel={() => setDetail("numbers")}
            />
          </div>
        </section>
      )}

      {/* Deeper ------------------------------------------------------------- */}
      {!firstRun && (
        <nav aria-label="Go deeper" className="mx-auto mt-16 max-w-[1440px] border-t border-separator px-4 pt-6 sm:px-5">
          <ul className="flex flex-wrap gap-x-8 gap-y-3 text-[15px]">
            <li><DeepLink onClick={() => setDetail("plan")} title="Launch plan" note="What to set up, in order" /></li>
            <li><DeepLink onClick={() => setDetail("numbers")} title="Full financial model" note="Every assumption, editable" /></li>
            <li><DeepLink onClick={() => setDetail("setups")} title="Compare every setup" note="The optimizer's complete results" /></li>
            <li><a href="/blueprint" className="group block"><span className="font-medium text-label-primary group-hover:underline">Launch Blueprint</span><span className="block text-[13px] text-label-secondary">The written report</span></a></li>
          </ul>
        </nav>
      )}

      {/* A change, previewed ------------------------------------------------ */}
      {preview && consequences && diff && (
        <div role="region" aria-label="Proposed change" className="fixed inset-x-0 bottom-0 z-50 border-t border-separator bg-surface/95 px-4 py-4 shadow-floating backdrop-blur motion-safe:animate-[sheetIn_200ms_ease-out] sm:px-5">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-label-primary">{preview.label}</p>
              <p className="mt-0.5 text-[14px] tabular-nums text-label-secondary">{consequenceText(consequences, diff, previewMap!)}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={() => setPreview(null)} className="min-h-11 rounded-full border border-separator bg-surface px-5 text-[15px] font-medium text-label-primary hover:bg-fill-quaternary">
                Keep my practice
              </button>
              <button type="button" onClick={() => apply(preview)} className="min-h-11 rounded-full bg-label-primary px-5 text-[15px] font-medium text-white hover:bg-accent">
                Make this change
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inspectors ---------------------------------------------------------- */}
      {lane && model && !preview && (
        <ProductInspector
          lane={lane}
          map={map}
          project={project}
          model={model}
          metadataMap={metadataMap}
          displayMap={displayMap}
          color={colors[lane.slug] ?? "#4F5D66"}
          now={now}
          previewingId={null}
          onPreview={(move) => {
            setSelectedLane(null);
            setPreview(move);
            trackArchitectEvent("architect_replacement_preview", { productSlug: lane.slug, source: move.kind });
          }}
          onClose={() => setSelectedLane(null)}
        />
      )}
      <ObjectInspector
        object={station}
        fingerprint={fingerprint}
        metadataMap={metadataMap}
        displayMap={displayMap}
        consensus={live.consensus}
        isLoadingProducts={isInitialLoading}
        assignedSlugs={project.assignments.map((a) => a.productSlug)}
        onClose={() => setSelectedStation(null)}
        onSelectProduct={(option) => {
          const plan = planSelection(option);
          if (!plan) return;
          setUndo({ label: `${option.productName} for ${station?.definition.name.toLowerCase()}`, assignments: project.assignments, economics: project.economics, profile: project.profile });
          markBaseline(`Adding ${option.productName}`);
          if (plan.replaced) removeProductFromCapabilities(plan.replaced.productSlug, plan.replaced.capabilityIds);
          assignProduct(plan.assignment);
          trackArchitectEvent(plan.replaced ? "architect_product_replace" : "architect_product_add", { productSlug: option.productSlug, previousProductSlug: plan.replaced?.productSlug });
        }}
        previewSelection={previewSelection}
        onRemoveProduct={(slug) => station && removeProductFromCapabilities(slug, station.definition.capabilityIds)}
        objectNamesByProduct={new Map(map.lanes.map((l) => [l.slug, l.carries.map((id) => map.stations.find((s) => s.objectId === id)!.name)]))}
        onMarkHandledElsewhere={() => stationTargets().forEach((capabilityId) => recordDecision({ capabilityId, decision: "handled-elsewhere" }))}
        onMarkNotNeeded={() => stationTargets().forEach((capabilityId) => recordDecision({ capabilityId, decision: "not-needed" }))}
        onClearDecision={() => stationTargets().forEach((capabilityId) => clearDecision(capabilityId))}
        onKeepSuggestion={(slug) => {
          confirmSuggestion(slug);
          trackArchitectEvent("architect_recommendation_accepted", { productSlug: slug, recommendationType: "primary" });
        }}
      />
    </div>
  );
}

function consequenceText(c: ReturnType<typeof consequencesOf>, d: ReturnType<typeof diffPracticeMaps>, after: { stations: { objectId: string; outcome: string }[] }): string {
  const out: string[] = [];
  if (c.softwareDeltaCents !== 0) out.push(`Software ${c.softwareDeltaCents < 0 ? "−" : "+"}${formatDollars(Math.abs(c.softwareDeltaCents))} a month`);
  else out.push("Same software cost");
  if (c.unpricedAfter !== c.unpricedBefore) out.push(`${c.unpricedAfter > c.unpricedBefore ? "adds" : "removes"} ${plural(Math.abs(c.unpricedAfter - c.unpricedBefore), "unpublished price")}`);
  if (c.vendorsAfter !== c.vendorsBefore) out.push(`${plural(c.vendorsAfter, "product")} instead of ${c.vendorsBefore}`);
  const lost = Object.entries(d.stations).filter(([, v]) => v === "lost").map(([id]) => after.stations.find((s) => s.objectId === id)?.outcome ?? id);
  if (lost.length) out.push(lost.length <= 2 ? `${lost.join(" and ")} would be open` : `${lost.length} things your practice does would be open`);
  const thinner = Object.values(d.stations).filter((v) => v === "thinner").length;
  const deeper = Object.values(d.stations).filter((v) => v === "deeper").length;
  if (thinner) out.push(`${plural(thinner, "part")} only partly carried`);
  if (deeper) out.push(`${plural(deeper, "part")} carried more fully`);
  if (d.gained) out.push(`${plural(d.gained, "open part")} carried`);
  if (c.profitBefore !== null && c.profitAfter !== null && c.profitAfter !== c.profitBefore) {
    const delta = c.profitAfter - c.profitBefore;
    out.push(`operating profit ${delta > 0 ? "+" : "−"}${formatDollars(Math.abs(delta))} a year`);
  }
  return out.join(" · ");
}

function orderLikeBefore<T extends { slug: string }>(before: string[], after: T[], added: string[]): T[] {
  const bySlug = new Map(after.map((l) => [l.slug, l]));
  const incoming = after.filter((l) => added.includes(l.slug));
  const out: T[] = [];
  for (const slug of before) {
    const kept = bySlug.get(slug);
    if (kept) out.push(kept);
    else if (incoming.length) out.push(incoming.shift()!);
  }
  out.push(...incoming);
  return out;
}

function InlineAction({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="font-semibold text-accent-700 underline decoration-2 underline-offset-4">
      {children}
    </button>
  );
}

function DeepLink({ onClick, title, note }: { onClick: () => void; title: string; note: string }) {
  return (
    <button type="button" onClick={onClick} className="group block text-left">
      <span className="font-medium text-label-primary group-hover:underline">{title}</span>
      <span className="block text-[13px] text-label-secondary">{note}</span>
    </button>
  );
}
