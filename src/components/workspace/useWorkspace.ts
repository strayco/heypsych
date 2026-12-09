"use client";

/**
 * Workspace data for the signed-in clinician: scenarios for a practice,
 * report history and on-demand analyses. Entitlements are reflected here
 * for the interface; every action is re-checked on the server.
 */

import { useCallback, useEffect, useState } from "react";
import type { PracticeProject } from "@/domains/architect/schemas/practice-project";
import { accountApi, workspaceApi } from "@/lib/workspace/client";
import type { PurchasedBlueprintSummary, ScenarioKind, ScenarioSummary, WorkspaceReportSummary } from "@/lib/workspace/types";

export interface UseWorkspaceOptions {
  /** Server practice the scenarios belong to (from usePracticeProject). */
  practiceId: string | null;
  /** Pass when the caller already knows them (usePracticeProject); otherwise fetched. */
  account?: { email: string } | null;
  entitlements?: string[];
}

export interface UseWorkspaceResult {
  account: { email: string } | null;
  entitlements: string[];
  can: { scenarios: boolean; analysis: boolean };
  scenarios: ScenarioSummary[];
  reports: { analyses: WorkspaceReportSummary[]; blueprints: PurchasedBlueprintSummary[] };
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  saveScenario: (input: { kind: ScenarioKind; name: string; project: PracticeProject; decision?: unknown; catalogVersion?: string | null }) => Promise<{ ok: boolean; error?: string }>;
  renameScenario: (id: string, name: string) => Promise<{ ok: boolean; error?: string }>;
  deleteScenario: (id: string) => Promise<{ ok: boolean; error?: string }>;
  /** Load a saved scenario's practice (to compare or restore). */
  loadScenario: (id: string) => Promise<{ project: PracticeProject; decision: unknown | null } | null>;
  generateAnalysis: () => Promise<{ ok: true; url: string } | { ok: false; error: string }>;
}

export function useWorkspace({ practiceId, account: givenAccount, entitlements: givenEntitlements }: UseWorkspaceOptions): UseWorkspaceResult {
  const [fetchedAccount, setFetchedAccount] = useState<{ email: string } | null>(null);
  const [fetchedEntitlements, setFetchedEntitlements] = useState<string[]>([]);
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>([]);
  const [reports, setReports] = useState<UseWorkspaceResult["reports"]>({ analyses: [], blueprints: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const account = givenAccount !== undefined ? givenAccount : fetchedAccount;
  const entitlements = givenEntitlements ?? fetchedEntitlements;
  const can = {
    scenarios: entitlements.includes("professional.workspace"),
    analysis: entitlements.includes("professional.analysis"),
  };

  useEffect(() => {
    if (givenAccount !== undefined) return;
    let cancelled = false;
    void accountApi.me().then((r) => {
      if (cancelled || !r.ok) return;
      setFetchedAccount(r.data.account);
      setFetchedEntitlements(r.data.entitlements);
    });
    return () => {
      cancelled = true;
    };
  }, [givenAccount]);

  const refresh = useCallback(async () => {
    if (!account) return;
    setLoading(true);
    const [s, r] = await Promise.all([practiceId ? workspaceApi.listScenarios(practiceId) : null, workspaceApi.listReports()]);
    if (s?.ok) setScenarios(s.data.scenarios);
    if (r.ok) setReports(r.data);
    setError(s && !s.ok ? s.error : !r.ok ? r.error : null);
    setLoading(false);
  }, [account, practiceId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saveScenario: UseWorkspaceResult["saveScenario"] = useCallback(
    async (input) => {
      if (!practiceId) return { ok: false, error: "Save this practice to your account first." };
      const r = await workspaceApi.saveScenario({ practiceId, ...input });
      if (!r.ok) return { ok: false, error: r.error };
      setScenarios((list) => [r.data.scenario, ...list]);
      return { ok: true };
    },
    [practiceId]
  );

  const renameScenario = useCallback(async (id: string, name: string) => {
    const r = await workspaceApi.renameScenario(id, name);
    if (!r.ok) return { ok: false, error: r.error };
    setScenarios((list) => list.map((x) => (x.id === id ? { ...x, name: r.data.scenario.name, updatedAt: r.data.scenario.updatedAt } : x)));
    return { ok: true };
  }, []);

  const deleteScenario = useCallback(async (id: string) => {
    const r = await workspaceApi.deleteScenario(id);
    if (!r.ok) return { ok: false, error: r.error };
    setScenarios((list) => list.filter((x) => x.id !== id));
    return { ok: true };
  }, []);

  const loadScenario = useCallback(async (id: string) => {
    const r = await workspaceApi.getScenario(id);
    return r.ok ? { project: r.data.scenario.project, decision: r.data.scenario.decision } : null;
  }, []);

  const generateAnalysis: UseWorkspaceResult["generateAnalysis"] = useCallback(async () => {
    if (!practiceId) return { ok: false, error: "Save this practice to your account first." };
    const r = await workspaceApi.generateAnalysis(practiceId);
    if (!r.ok) return { ok: false, error: r.error };
    void refresh();
    return { ok: true, url: r.data.report.url };
  }, [practiceId, refresh]);

  return { account, entitlements, can, scenarios, reports, loading, error, refresh, saveScenario, renameScenario, deleteScenario, loadScenario, generateAnalysis };
}
