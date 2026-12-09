/**
 * Browser client for the account and workspace API. No server imports.
 * Every call is same-origin with JSON; errors come back as values, never
 * thrown, so callers can degrade to local-only work.
 */

import type { PracticeProject } from "@/domains/architect/schemas/practice-project";
import type {
  MeResponse,
  PracticeConflict,
  PracticeSummary,
  PurchasedBlueprintSummary,
  SavedPractice,
  SavedScenario,
  ScenarioKind,
  ScenarioSummary,
  WorkspaceReportSummary,
} from "./types";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string; entitlement?: string; conflict?: PracticeConflict; offline?: boolean };

async function call<T>(method: string, url: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: typeof data.error === "string" ? data.error : `Request failed (${res.status})`,
        entitlement: typeof data.entitlement === "string" ? data.entitlement : undefined,
        conflict: data.conflict as PracticeConflict | undefined,
      };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, error: "You appear to be offline.", offline: true };
  }
}

export const accountApi = {
  me: () => call<MeResponse>("GET", "/api/account/me"),
  signIn: (email: string, next?: string) => call<{ ok: true; message: string; devLink?: string }>("POST", "/api/account/sign-in", { email, next }),
  signOut: () => call<{ ok: true }>("POST", "/api/account/sign-out", {}),
  deleteAccount: (confirmEmail: string) => call<{ ok: true }>("DELETE", "/api/account", { confirmEmail }),
};

export const workspaceApi = {
  listPractices: () => call<{ practices: PracticeSummary[] }>("GET", "/api/workspace/practices"),
  getPractice: (id: string) => call<{ practice: SavedPractice }>("GET", `/api/workspace/practices/${id}`),
  createPractice: (project: PracticeProject, catalogVersion?: string | null) =>
    call<{ practice: SavedPractice }>("POST", "/api/workspace/practices", { project, catalogVersion: catalogVersion ?? null }),
  updatePractice: (id: string, project: PracticeProject, baseRevision: number, catalogVersion?: string | null) =>
    call<{ practice: SavedPractice }>("PUT", `/api/workspace/practices/${id}`, { project, baseRevision, catalogVersion: catalogVersion ?? null }),
  deletePractice: (id: string) => call<{ ok: true }>("DELETE", `/api/workspace/practices/${id}`),

  listScenarios: (practiceId?: string) =>
    call<{ scenarios: ScenarioSummary[] }>("GET", `/api/workspace/scenarios${practiceId ? `?practiceId=${encodeURIComponent(practiceId)}` : ""}`),
  getScenario: (id: string) => call<{ scenario: SavedScenario }>("GET", `/api/workspace/scenarios/${id}`),
  saveScenario: (input: { practiceId: string; kind: ScenarioKind; name: string; project: PracticeProject; decision?: unknown; catalogVersion?: string | null }) =>
    call<{ scenario: SavedScenario }>("POST", "/api/workspace/scenarios", input),
  renameScenario: (id: string, name: string) => call<{ scenario: SavedScenario }>("PATCH", `/api/workspace/scenarios/${id}`, { name }),
  deleteScenario: (id: string) => call<{ ok: true }>("DELETE", `/api/workspace/scenarios/${id}`),

  generateAnalysis: (practiceId: string) =>
    call<{ report: { id: string; generatedAt: string; catalogVersion: string; url: string } }>("POST", `/api/workspace/practices/${practiceId}/analysis`, {}),
  listReports: () => call<{ analyses: WorkspaceReportSummary[]; blueprints: PurchasedBlueprintSummary[] }>("GET", "/api/workspace/reports"),
};

export const billingApi = {
  checkout: (interval: "month" | "year") => call<{ url: string }>("POST", "/api/billing/checkout", { interval }),
  portal: () => call<{ url: string }>("POST", "/api/billing/portal", {}),
};
