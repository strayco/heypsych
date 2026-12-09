/**
 * Practice Project State
 *
 * Owns the single canonical project: load, mutate, autosave, report status.
 *
 * Hydration safety: the project starts as null and is only created or loaded
 * inside an effect. Nothing random or time-dependent is evaluated during
 * render, which is the defect class that produced the hydration mismatch in
 * the previous workspace.
 *
 * Sync (D-019): guests work locally exactly as before. When the browser is
 * signed in, the same project is also saved to the account (debounced, with
 * the server revision it was based on). If the practice changed on another
 * device and here too, the hook reports a conflict and keeps both until the
 * clinician chooses; it never overwrites either side silently. Local saving
 * continues offline and the account catches up when the connection returns.
 */

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CapabilityId } from "@/domains/architect/schemas/lifecycle";
import type { EconomicsAssumptions } from "@/domains/practice-economics/schema";
import type { CoverageExtension } from "@/domains/architect/world/coverage";
import {
  createProject,
  type CapabilityDecision,
  type PracticeProfile,
  type PracticeProject,
  type ToolAssignment,
} from "@/domains/architect/schemas/practice-project";
import {
  clearProject,
  loadProjectWithRecovery,
  migrateLegacyProjectIfNeeded,
  readQuarantinedProject,
  saveProject,
  type RecoveryNotice,
  type SaveStatus,
} from "@/domains/architect/persistence/project-persistence";
import { readLink, reconcile, writeLink, type PracticeLink } from "@/domains/architect/persistence/sync";
import { accountApi, workspaceApi } from "@/lib/workspace/client";
import type { SavedPractice } from "@/lib/workspace/types";

const AUTOSAVE_DELAY_MS = 600;
const SYNC_DELAY_MS = 1500;
const OFFLINE_RETRY_MS = 30_000;
/** Non-secret hint set at sign-in, so guests never call the account API. */
const SIGNED_IN_HINT = "hp_signed_in=1";

export type SyncState = "local" | "saving" | "saved" | "offline" | "conflict";

export interface SyncConflict {
  practiceId: string;
  local: PracticeProject;
  server: PracticeProject;
  serverRevision: number;
}

export interface UsePracticeProjectOptions {
  /** Live catalog version, recorded with each saved revision. */
  catalogVersion?: string;
}

export interface UsePracticeProjectResult {
  /** Null until the client has hydrated and loaded storage. */
  project: PracticeProject | null;
  isHydrated: boolean;
  saveStatus: SaveStatus;
  saveError: string | null;
  /** Set when a stored project had to be repaired or quarantined. */
  recovery: RecoveryNotice | null;
  dismissRecovery: () => void;
  downloadRecoveredOriginal: () => void;

  updateProfile: (changes: Partial<PracticeProfile>) => void;
  completeOnboarding: (profile: PracticeProfile) => void;
  rename: (name: string) => void;

  assignProduct: (assignment: Omit<ToolAssignment, "assignedAt">) => void;
  removeProduct: (productSlug: string) => void;
  /** Remove a product from some functions only, and remember the choice. */
  removeProductFromCapabilities: (
    productSlug: string,
    capabilityIds: CapabilityId[]
  ) => void;
  /** Add functions to products already chosen (automatic coverage). */
  extendCoverage: (extensions: CoverageExtension[]) => void;
  recordDecision: (
    decision: Omit<CapabilityDecision, "decidedAt">
  ) => void;
  clearDecision: (capabilityId: CapabilityId) => void;
  setTaskStatus: (taskId: string, status: "todo" | "in-progress" | "done") => void;
  /** Keep every "Draft my practice" suggestion as the clinician's own choice. */
  confirmSuggestions: () => void;
  /** Keep one suggestion. */
  confirmSuggestion: (productSlug: string) => void;
  /** Accept the current price as the one the clinician has seen. */
  acknowledgePrice: (productSlug: string, monthlyCents: number | null) => void;

  /** Replace the practice's financial assumptions. */
  setEconomics: (economics: EconomicsAssumptions) => void;

  /** Replace every tool assignment at once (apply or undo a complete setup). */
  replaceAssignments: (assignments: ToolAssignment[]) => void;

  /** Force an immediate save, for an explicit Save action. */
  saveNow: () => void;
  reset: () => void;

  // --- Account sync (all inert for guests) ---------------------------------
  /** "local" for guests and until something is saved to the account. */
  syncState: SyncState;
  /** Plain reason when the account could not take this practice (e.g. the free limit). */
  syncMessage: string | null;
  /** Server practice id once linked. */
  practiceId: string | null;
  account: { email: string } | null;
  entitlements: string[];
  /** Both sides changed; nothing is pushed until one is chosen. */
  conflict: SyncConflict | null;
  /** Keep this device's version and save it over the server's. */
  keepLocal: () => void;
  /** Take the server's version here. */
  keepServer: () => void;
  /** Re-check the session (after signing in or out elsewhere). */
  refreshAccount: () => void;
}

function signedInHint(): boolean {
  try {
    return document.cookie.split(/;\s*/).includes(SIGNED_IN_HINT);
  } catch {
    return false;
  }
}

export function usePracticeProject(options: UsePracticeProjectOptions = {}): UsePracticeProjectResult {
  const [project, setProject] = useState<PracticeProject | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<RecoveryNotice | null>(null);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Suppresses the autosave that would otherwise fire for the initial load.
  const isDirty = useRef(false);

  // --- Sync state ---------------------------------------------------------
  const [syncState, setSyncState] = useState<SyncState>("local");
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [practiceId, setPracticeId] = useState<string | null>(null);
  const [account, setAccount] = useState<{ email: string } | null>(null);
  const [entitlements, setEntitlements] = useState<string[]>([]);
  const [conflict, setConflict] = useState<SyncConflict | null>(null);
  const accountRef = useRef<{ email: string } | null>(null);
  const conflictRef = useRef<SyncConflict | null>(null);
  const projectRef = useRef<PracticeProject | null>(null);
  const catalogRef = useRef<string | null>(options.catalogVersion ?? null);
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(false);
  const pushAgain = useRef(false);
  useEffect(() => {
    catalogRef.current = options.catalogVersion ?? null;
  }, [options.catalogVersion]);
  useEffect(() => {
    projectRef.current = project;
  }, [project]);

  // --- Load ---------------------------------------------------------------
  useEffect(() => {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    const loaded = loadProjectWithRecovery();
    const existing =
      loaded.project ?? migrateLegacyProjectIfNeeded({ id, now });

    setProject(existing ?? createProject({ id, now }));
    setRecovery(loaded.recovery);
    setIsHydrated(true);
  }, []);

  // --- Sync ---------------------------------------------------------------
  const setLink = useCallback((link: PracticeLink | null) => {
    writeLink(link);
    setPracticeId(link?.practiceId ?? null);
  }, []);

  /** Take a server version here without echoing it back as a local edit. */
  const adopt = useCallback(
    (practice: Pick<SavedPractice, "id" | "revision" | "project">) => {
      const email = accountRef.current?.email;
      if (!email) return;
      isDirty.current = false;
      try {
        saveProject(practice.project);
      } catch {
        // local storage full or blocked: the server copy is still authoritative
      }
      setProject(practice.project);
      setLink({ email, practiceId: practice.id, revision: practice.revision, syncedUpdatedAt: practice.project.updatedAt });
      conflictRef.current = null;
      setConflict(null);
      setSyncState("saved");
    },
    [setLink]
  );

  const showConflict = useCallback((c: SyncConflict) => {
    conflictRef.current = c;
    setConflict(c);
    setSyncState("conflict");
  }, []);

  const push = useCallback(async () => {
    const email = accountRef.current?.email;
    const current = projectRef.current;
    if (!email || !current || conflictRef.current) return;
    if (inFlight.current) {
      pushAgain.current = true;
      return;
    }
    inFlight.current = true;
    setSyncState("saving");
    try {
      const link = readLink();
      const usable = link && link.email === email ? link : null;
      if (!usable) {
        if (!current.onboardingComplete) {
          setSyncState("local");
          return;
        }
        const created = await workspaceApi.createPractice(current, catalogRef.current);
        if (created.ok) {
          setLink({ email, practiceId: created.data.practice.id, revision: created.data.practice.revision, syncedUpdatedAt: current.updatedAt });
          setSyncMessage(null);
          setSyncState("saved");
        } else if (created.offline) {
          setSyncState("offline");
        } else {
          setSyncMessage(created.error);
          setSyncState("local");
        }
        return;
      }
      const saved = await workspaceApi.updatePractice(usable.practiceId, current, usable.revision, catalogRef.current);
      if (saved.ok) {
        setLink({ email, practiceId: usable.practiceId, revision: saved.data.practice.revision, syncedUpdatedAt: current.updatedAt });
        setSyncMessage(null);
        setSyncState("saved");
      } else if (saved.status === 409 && saved.conflict) {
        showConflict({ practiceId: usable.practiceId, local: current, server: saved.conflict.serverProject, serverRevision: saved.conflict.serverRevision });
      } else if (saved.status === 404) {
        // Deleted on another device: the next push imports this one again.
        setLink(null);
        pushAgain.current = current.onboardingComplete;
        setSyncState("local");
      } else if (saved.offline) {
        setSyncState("offline");
      } else {
        setSyncMessage(saved.error);
        setSyncState("local");
      }
    } finally {
      inFlight.current = false;
      if (pushAgain.current) {
        pushAgain.current = false;
        void push();
      }
    }
  }, [setLink, showConflict]);

  const schedulePush = useCallback(
    (delay = SYNC_DELAY_MS) => {
      if (!accountRef.current || conflictRef.current) return;
      if (pushTimer.current) clearTimeout(pushTimer.current);
      pushTimer.current = setTimeout(() => void push(), delay);
    },
    [push]
  );

  /** Meet the account: link, import, adopt, push or report a conflict. */
  const connect = useCallback(async () => {
    const current = projectRef.current;
    if (!current) return;
    if (!signedInHint()) {
      accountRef.current = null;
      setAccount(null);
      setEntitlements([]);
      setSyncState("local");
      return;
    }
    const me = await accountApi.me();
    if (!me.ok || !me.data.account) {
      accountRef.current = null;
      setAccount(null);
      setEntitlements([]);
      setSyncState(me.ok || !me.offline ? "local" : "offline");
      return;
    }
    const email = me.data.account.email;
    accountRef.current = { email };
    setAccount({ email });
    setEntitlements(me.data.entitlements);

    const link = readLink();
    let linked: SavedPractice | null = null;
    if (link && link.email === email) {
      const got = await workspaceApi.getPractice(link.practiceId);
      if (got.ok) linked = got.data.practice;
      else if (got.offline) return setSyncState("offline");
    }
    let latest: { id: string; revision: number } | null = null;
    if (!linked) {
      const list = await workspaceApi.listPractices();
      if (!list.ok) return setSyncState(list.offline ? "offline" : "local");
      latest = list.data.practices[0] ? { id: list.data.practices[0].id, revision: list.data.practices[0].revision } : null;
    }

    const latestLocal = projectRef.current ?? current;
    const action = reconcile({
      email,
      local: { updatedAt: latestLocal.updatedAt, hasContent: latestLocal.onboardingComplete },
      link,
      linked: linked ? { id: linked.id, revision: linked.revision } : null,
      latest,
    });

    const serverPractice = async (id: string) => {
      if (linked && linked.id === id) return linked;
      const got = await workspaceApi.getPractice(id);
      return got.ok ? got.data.practice : null;
    };

    switch (action.kind) {
      case "none":
        setSyncState("local");
        return;
      case "in-sync":
        setPracticeId(action.practiceId);
        setSyncState("saved");
        return;
      case "push":
      case "import":
        if (action.kind === "push") setPracticeId(action.practiceId);
        await push();
        return;
      case "adopt": {
        const practice = await serverPractice(action.practiceId);
        if (practice) adopt(practice);
        return;
      }
      case "conflict": {
        const practice = await serverPractice(action.practiceId);
        if (practice) showConflict({ practiceId: practice.id, local: latestLocal, server: practice.project, serverRevision: practice.revision });
        return;
      }
    }
  }, [adopt, push, showConflict]);

  const keepLocal = useCallback(() => {
    const c = conflictRef.current;
    const email = accountRef.current?.email;
    if (!c || !email) return;
    // Rebase this device's version on the server revision it now knows.
    setLink({ email, practiceId: c.practiceId, revision: c.serverRevision, syncedUpdatedAt: "" });
    conflictRef.current = null;
    setConflict(null);
    void push();
  }, [push, setLink]);

  const keepServer = useCallback(() => {
    const c = conflictRef.current;
    if (!c) return;
    adopt({ id: c.practiceId, revision: c.serverRevision, project: c.server });
  }, [adopt]);

  const refreshAccount = useCallback(() => void connect(), [connect]);

  // Connect once storage has been read; retry pushes when back online.
  useEffect(() => {
    if (!isHydrated) return;
    void connect();
    const online = () => {
      if (accountRef.current) schedulePush(0);
      else void connect();
    };
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per hydration
  }, [isHydrated]);

  useEffect(() => {
    if (syncState !== "offline") return;
    const t = setTimeout(() => (accountRef.current ? schedulePush(0) : void connect()), OFFLINE_RETRY_MS);
    return () => clearTimeout(t);
  }, [syncState, schedulePush, connect]);

  useEffect(() => () => {
    if (pushTimer.current) clearTimeout(pushTimer.current);
  }, []);

  // --- Persist ------------------------------------------------------------
  const persist = useCallback((next: PracticeProject) => {
    setSaveStatus("saving");
    try {
      saveProject(next);
      setSaveStatus("saved");
      setSaveError(null);
      schedulePush();
    } catch (error) {
      setSaveStatus("error");
      setSaveError(
        error instanceof Error ? error.message : "Could not save your project"
      );
    }
  }, [schedulePush]);

  // The edit waiting for the debounce, if any. Leaving the page (a sign-in
  // link, a reload, another tab, an in-app link) must not lose it.
  const pendingSave = useRef<PracticeProject | null>(null);

  useEffect(() => {
    if (!isHydrated || !project || !isDirty.current) return;

    if (saveTimer.current) clearTimeout(saveTimer.current);
    pendingSave.current = project;
    saveTimer.current = setTimeout(() => {
      pendingSave.current = null;
      persist(project);
    }, AUTOSAVE_DELAY_MS);

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [project, isHydrated, persist]);

  useEffect(() => {
    const flush = () => {
      const next = pendingSave.current;
      if (!next) return;
      pendingSave.current = null;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      try {
        saveProject(next); // synchronous localStorage write; the server push follows on next load
      } catch {
        // storage full or blocked: the recovery path on next load reports it
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      flush(); // unmount: navigating away inside the app
    };
  }, []);

  // --- Mutation helper ----------------------------------------------------
  const mutate = useCallback(
    (updater: (prev: PracticeProject) => PracticeProject) => {
      isDirty.current = true;
      setProject((prev) => {
        if (!prev) return prev;
        return { ...updater(prev), updatedAt: new Date().toISOString() };
      });
    },
    []
  );

  // --- Profile ------------------------------------------------------------
  const updateProfile = useCallback(
    (changes: Partial<PracticeProfile>) => {
      mutate((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...changes },
      }));
    },
    [mutate]
  );

  const completeOnboarding = useCallback(
    (profile: PracticeProfile) => {
      mutate((prev) => ({ ...prev, profile, onboardingComplete: true }));
    },
    [mutate]
  );

  const rename = useCallback(
    (name: string) => mutate((prev) => ({ ...prev, name })),
    [mutate]
  );

  // --- Assignments --------------------------------------------------------
  const assignProduct = useCallback(
    (assignment: Omit<ToolAssignment, "assignedAt">) => {
      mutate((prev) => {
        const assignedAt = new Date().toISOString();
        const existing = prev.assignments.find(
          (a) => a.productSlug === assignment.productSlug
        );

        // Re-assigning a product the practice already has merges the
        // capability coverage rather than creating a second subscription.
        const assignments = existing
          ? prev.assignments.map((a) =>
              a.productSlug === assignment.productSlug
                ? {
                    ...a,
                    ...assignment,
                    capabilityIds: [
                      ...new Set([
                        ...a.capabilityIds,
                        ...assignment.capabilityIds,
                      ]),
                    ],
                    // Choosing the product again for a function the user
                    // had removed it from reverses that removal.
                    declinedCapabilityIds: (a.declinedCapabilityIds ?? []).filter(
                      (id) => !assignment.capabilityIds.includes(id)
                    ),
                    needsReview: false,
                    reviewReason: undefined,
                    assignedAt: a.assignedAt,
                  }
                : a
            )
          : [...prev.assignments, { ...assignment, assignedAt }];

        // Assigning a product supersedes any "not needed" decision on the
        // capabilities it now covers.
        const decisions = prev.decisions.filter(
          (d) => !(assignment.capabilityIds as string[]).includes(d.capabilityId)
        );

        return { ...prev, assignments, decisions };
      });
    },
    [mutate]
  );

  const removeProductFromCapabilities = useCallback(
    (productSlug: string, capabilityIds: CapabilityId[]) => {
      mutate((prev) => {
        const assignments = prev.assignments.flatMap((a) => {
          if (a.productSlug !== productSlug) return [a];
          const remaining = a.capabilityIds.filter(
            (id) => !capabilityIds.includes(id)
          );
          // Nothing left for this product to do: it leaves the practice.
          if (remaining.length === 0) return [];
          const removed = a.capabilityIds.filter((id) =>
            capabilityIds.includes(id)
          );
          return [
            {
              ...a,
              capabilityIds: remaining,
              declinedCapabilityIds: [
                ...new Set([...(a.declinedCapabilityIds ?? []), ...removed]),
              ],
            },
          ];
        });
        return { ...prev, assignments };
      });
    },
    [mutate]
  );

  const extendCoverage = useCallback(
    (extensions: CoverageExtension[]) => {
      if (extensions.length === 0) return;
      mutate((prev) => ({
        ...prev,
        assignments: prev.assignments.map((a) => {
          const ext = extensions.find((e) => e.productSlug === a.productSlug);
          if (!ext) return a;
          return {
            ...a,
            capabilityIds: [...new Set([...a.capabilityIds, ...ext.capabilityIds])],
          };
        }),
      }));
    },
    [mutate]
  );

  const removeProduct = useCallback(
    (productSlug: string) => {
      mutate((prev) => ({
        ...prev,
        assignments: prev.assignments.filter(
          (a) => a.productSlug !== productSlug
        ),
      }));
    },
    [mutate]
  );

  // --- Decisions ----------------------------------------------------------
  const recordDecision = useCallback(
    (decision: Omit<CapabilityDecision, "decidedAt">) => {
      mutate((prev) => ({
        ...prev,
        decisions: [
          ...prev.decisions.filter(
            (d) => d.capabilityId !== decision.capabilityId
          ),
          { ...decision, decidedAt: new Date().toISOString() },
        ],
      }));
    },
    [mutate]
  );

  const clearDecision = useCallback(
    (capabilityId: CapabilityId) => {
      mutate((prev) => ({
        ...prev,
        decisions: prev.decisions.filter(
          (d) => d.capabilityId !== capabilityId
        ),
      }));
    },
    [mutate]
  );

  // --- Setup tasks --------------------------------------------------------
  const setTaskStatus = useCallback(
    (taskId: string, status: "todo" | "in-progress" | "done") => {
      mutate((prev) => {
        const updatedAt = new Date().toISOString();
        const existing = prev.setupTasks.find((t) => t.taskId === taskId);
        return {
          ...prev,
          setupTasks: existing
            ? prev.setupTasks.map((t) =>
                t.taskId === taskId ? { ...t, status, updatedAt } : t
              )
            : [...prev.setupTasks, { taskId, status, updatedAt }],
        };
      });
    },
    [mutate]
  );

  // --- Explicit save ------------------------------------------------------
  const saveNow = useCallback(() => {
    if (!project) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    persist(project);
  }, [project, persist]);

  const reset = useCallback(() => {
    clearProject();
    isDirty.current = false;
    setProject(
      createProject({ id: crypto.randomUUID(), now: new Date().toISOString() })
    );
    setSaveStatus("idle");
    setSaveError(null);
    setRecovery(null);
    // Signed in: "Start over" starts over on every device. The previous
    // version stays in the account's revision history.
    if (accountRef.current) isDirty.current = true;
  }, []);

  const dismissRecovery = useCallback(() => setRecovery(null), []);

  const downloadRecoveredOriginal = useCallback(() => {
    const raw = readQuarantinedProject();
    if (!raw) return;
    const blob = new Blob([raw], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "practice-architect-recovered.json";
    link.click();
    URL.revokeObjectURL(url);
  }, []);

  const confirmSuggestion = useCallback((productSlug: string) => {
    mutate((prev) => ({
      ...prev,
      assignments: prev.assignments.map((a) => (a.productSlug === productSlug ? { ...a, suggested: false } : a)),
    }));
  }, [mutate]);

  const acknowledgePrice = useCallback((productSlug: string, monthlyCents: number | null) => {
    mutate((prev) => ({
      ...prev,
      assignments: prev.assignments.map((a) => (a.productSlug === productSlug ? { ...a, quotedMonthlyCents: monthlyCents } : a)),
    }));
  }, [mutate]);

  const setEconomics = useCallback((economics: EconomicsAssumptions) => {
    mutate((prev) => ({ ...prev, economics }));
  }, [mutate]);

  const replaceAssignments = useCallback((assignments: ToolAssignment[]) => {
    mutate((prev) => ({ ...prev, assignments }));
  }, [mutate]);

  const confirmSuggestions = useCallback(() => {
    mutate((prev) => ({
      ...prev,
      assignments: prev.assignments.map((a) => (a.suggested ? { ...a, suggested: false } : a)),
    }));
  }, [mutate]);

  return {
    project,
    isHydrated,
    saveStatus,
    saveError,
    recovery,
    dismissRecovery,
    downloadRecoveredOriginal,
    updateProfile,
    completeOnboarding,
    rename,
    assignProduct,
    removeProduct,
    removeProductFromCapabilities,
    extendCoverage,
    recordDecision,
    clearDecision,
    setTaskStatus,
    confirmSuggestions,
    confirmSuggestion,
    acknowledgePrice,
    setEconomics,
    replaceAssignments,
    saveNow,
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
  };
}
