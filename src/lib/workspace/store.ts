/**
 * Workspace store: saved practices (with revision history), scenarios and
 * workspace analyses, always scoped to one account. Server only.
 *
 * Every read and write takes the account id and filters on it, so another
 * account's resource is indistinguishable from one that does not exist
 * (callers answer 404). Practice JSON is validated before it is stored.
 */

import { accountsDb, accountsTx, iso, isUuid } from "@/lib/account/store";
import type { PracticeProject } from "@/domains/architect/schemas/practice-project";
import {
  REVISIONS_KEPT,
  type PracticeSummary,
  type SavedPractice,
  type SavedScenario,
  type ScenarioKind,
  type ScenarioSummary,
  type WorkspaceReportSummary,
} from "./types";

function toSummary(r: Record<string, unknown>): PracticeSummary {
  return {
    id: String(r.id),
    name: String(r.name),
    revision: Number(r.revision),
    catalogVersion: (r.catalog_version as string | null) ?? null,
    createdAt: iso(r.created_at)!,
    updatedAt: iso(r.updated_at)!,
  };
}

function toPractice(r: Record<string, unknown>): SavedPractice {
  return { ...toSummary(r), project: r.project as PracticeProject };
}

const nameOf = (project: PracticeProject) => (project.name || "My Practice").slice(0, 200);

// ============================================================================
// PRACTICES
// ============================================================================

export async function countPractices(accountId: string): Promise<number> {
  const pool = await accountsDb();
  const { rows } = await pool.query("select count(*)::int as n from hp_practices where account_id = $1", [accountId]);
  return Number(rows[0]?.n ?? 0);
}

export async function listPractices(accountId: string): Promise<PracticeSummary[]> {
  const pool = await accountsDb();
  const { rows } = await pool.query(
    "select id, name, revision, catalog_version, created_at, updated_at from hp_practices where account_id = $1 order by updated_at desc",
    [accountId]
  );
  return rows.map(toSummary);
}

export async function getPractice(accountId: string, id: string): Promise<SavedPractice | null> {
  if (!isUuid(id)) return null;
  const pool = await accountsDb();
  const { rows } = await pool.query("select * from hp_practices where id = $1 and account_id = $2", [id, accountId]);
  return rows[0] ? toPractice(rows[0]) : null;
}

export async function createPractice(accountId: string, project: PracticeProject, catalogVersion: string | null): Promise<SavedPractice> {
  return accountsTx(async (c) => {
    const { rows } = await c.query(
      "insert into hp_practices (account_id, name, project, catalog_version) values ($1, $2, $3, $4) returning *",
      [accountId, nameOf(project), JSON.stringify(project), catalogVersion]
    );
    await c.query("insert into hp_practice_revisions (practice_id, revision, project) values ($1, 1, $2)", [rows[0].id, JSON.stringify(project)]);
    return toPractice(rows[0]);
  });
}

export type UpdatePracticeResult =
  | { kind: "saved"; practice: SavedPractice }
  | { kind: "conflict"; server: SavedPractice }
  | { kind: "not-found" };

/**
 * Save a new revision only if the caller saw the latest one. A stale base
 * returns the server's version so the client can show both; nothing is
 * overwritten silently.
 */
export async function updatePractice(
  accountId: string,
  id: string,
  project: PracticeProject,
  baseRevision: number,
  catalogVersion: string | null
): Promise<UpdatePracticeResult> {
  if (!isUuid(id)) return { kind: "not-found" };
  return accountsTx(async (c) => {
    const current = await c.query("select * from hp_practices where id = $1 and account_id = $2 for update", [id, accountId]);
    if (!current.rows[0]) return { kind: "not-found" as const };
    if (Number(current.rows[0].revision) !== baseRevision) return { kind: "conflict" as const, server: toPractice(current.rows[0]) };
    const { rows } = await c.query(
      "update hp_practices set project = $3, name = $4, revision = revision + 1, catalog_version = coalesce($5, catalog_version), updated_at = now() where id = $1 and account_id = $2 returning *",
      [id, accountId, JSON.stringify(project), nameOf(project), catalogVersion]
    );
    const revision = Number(rows[0].revision);
    await c.query("insert into hp_practice_revisions (practice_id, revision, project) values ($1, $2, $3)", [id, revision, JSON.stringify(project)]);
    await c.query("delete from hp_practice_revisions where practice_id = $1 and revision <= $2", [id, revision - REVISIONS_KEPT]);
    return { kind: "saved" as const, practice: toPractice(rows[0]) };
  });
}

export async function deletePractice(accountId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const pool = await accountsDb();
  const { rowCount } = await pool.query("delete from hp_practices where id = $1 and account_id = $2", [id, accountId]);
  return (rowCount ?? 0) > 0;
}

export async function listRevisions(accountId: string, id: string): Promise<{ revision: number; savedAt: string }[] | null> {
  if (!(await getPractice(accountId, id))) return null;
  const pool = await accountsDb();
  const { rows } = await pool.query("select revision, saved_at from hp_practice_revisions where practice_id = $1 order by revision desc", [id]);
  return rows.map((r) => ({ revision: Number(r.revision), savedAt: iso(r.saved_at)! }));
}

export async function getRevision(accountId: string, id: string, revision: number): Promise<PracticeProject | null> {
  if (!(await getPractice(accountId, id))) return null;
  const pool = await accountsDb();
  const { rows } = await pool.query("select project from hp_practice_revisions where practice_id = $1 and revision = $2", [id, revision]);
  return (rows[0]?.project as PracticeProject | undefined) ?? null;
}

// ============================================================================
// SCENARIOS
// ============================================================================

function toScenarioSummary(r: Record<string, unknown>): ScenarioSummary {
  return {
    id: String(r.id),
    practiceId: String(r.practice_id),
    kind: r.kind as ScenarioKind,
    name: String(r.name),
    catalogVersion: (r.catalog_version as string | null) ?? null,
    createdAt: iso(r.created_at)!,
    updatedAt: iso(r.updated_at)!,
  };
}

export async function listScenarios(accountId: string, practiceId?: string): Promise<ScenarioSummary[]> {
  const pool = await accountsDb();
  const { rows } = practiceId
    ? await pool.query(
        "select id, practice_id, kind, name, catalog_version, created_at, updated_at from hp_scenarios where account_id = $1 and practice_id = $2 order by updated_at desc",
        [accountId, isUuid(practiceId) ? practiceId : "00000000-0000-0000-0000-000000000000"]
      )
    : await pool.query(
        "select id, practice_id, kind, name, catalog_version, created_at, updated_at from hp_scenarios where account_id = $1 order by updated_at desc",
        [accountId]
      );
  return rows.map(toScenarioSummary);
}

export async function getScenario(accountId: string, id: string): Promise<SavedScenario | null> {
  if (!isUuid(id)) return null;
  const pool = await accountsDb();
  const { rows } = await pool.query("select * from hp_scenarios where id = $1 and account_id = $2", [id, accountId]);
  if (!rows[0]) return null;
  return { ...toScenarioSummary(rows[0]), project: rows[0].project as PracticeProject, decision: rows[0].decision ?? null };
}

/** Null when the practice is not this account's. */
export async function createScenario(
  accountId: string,
  input: { practiceId: string; kind: ScenarioKind; name: string; project: PracticeProject; decision: unknown | null; catalogVersion: string | null }
): Promise<SavedScenario | null> {
  if (!(await getPractice(accountId, input.practiceId))) return null;
  const pool = await accountsDb();
  const { rows } = await pool.query(
    "insert into hp_scenarios (account_id, practice_id, kind, name, project, decision, catalog_version) values ($1, $2, $3, $4, $5, $6, $7) returning *",
    [accountId, input.practiceId, input.kind, input.name, JSON.stringify(input.project), input.decision === null ? null : JSON.stringify(input.decision), input.catalogVersion]
  );
  return { ...toScenarioSummary(rows[0]), project: rows[0].project as PracticeProject, decision: rows[0].decision ?? null };
}

export async function updateScenario(
  accountId: string,
  id: string,
  patch: { name?: string; project?: PracticeProject; decision?: unknown | null; catalogVersion?: string | null }
): Promise<SavedScenario | null> {
  const existing = await getScenario(accountId, id);
  if (!existing) return null;
  const pool = await accountsDb();
  const { rows } = await pool.query(
    "update hp_scenarios set name = $3, project = $4, decision = $5, catalog_version = $6, updated_at = now() where id = $1 and account_id = $2 returning *",
    [
      id,
      accountId,
      patch.name ?? existing.name,
      JSON.stringify(patch.project ?? existing.project),
      (patch.decision === undefined ? existing.decision : patch.decision) === null ? null : JSON.stringify(patch.decision === undefined ? existing.decision : patch.decision),
      patch.catalogVersion === undefined ? existing.catalogVersion : patch.catalogVersion,
    ]
  );
  return { ...toScenarioSummary(rows[0]), project: rows[0].project as PracticeProject, decision: rows[0].decision ?? null };
}

export async function deleteScenario(accountId: string, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const pool = await accountsDb();
  const { rowCount } = await pool.query("delete from hp_scenarios where id = $1 and account_id = $2", [id, accountId]);
  return (rowCount ?? 0) > 0;
}

// ============================================================================
// WORKSPACE ANALYSES (current reports for entitled accounts)
// ============================================================================

export async function saveWorkspaceReport(params: {
  id: string;
  accountId: string;
  practiceId: string;
  document: unknown;
  methodologyVersion: string | null;
  catalogVersion: string | null;
}): Promise<void> {
  const pool = await accountsDb();
  await pool.query(
    "insert into hp_workspace_reports (id, account_id, practice_id, document, methodology_version, catalog_version) values ($1, $2, $3, $4, $5, $6)",
    [params.id, params.accountId, params.practiceId, JSON.stringify(params.document), params.methodologyVersion, params.catalogVersion]
  );
}

export async function listWorkspaceReports(accountId: string): Promise<WorkspaceReportSummary[]> {
  const pool = await accountsDb();
  const { rows } = await pool.query(
    "select id, practice_id, document->>'practiceName' as practice_name, methodology_version, catalog_version, generated_at from hp_workspace_reports where account_id = $1 order by generated_at desc limit 200",
    [accountId]
  );
  return rows.map((r) => ({
    id: String(r.id),
    practiceId: (r.practice_id as string | null) ?? null,
    practiceName: String(r.practice_name ?? "Practice"),
    methodologyVersion: (r.methodology_version as string | null) ?? null,
    catalogVersion: (r.catalog_version as string | null) ?? null,
    generatedAt: iso(r.generated_at)!,
  }));
}

export async function getWorkspaceReport(accountId: string, id: string): Promise<{ document: unknown; generatedAt: string } | null> {
  if (!isUuid(id)) return null;
  const pool = await accountsDb();
  const { rows } = await pool.query("select document, generated_at from hp_workspace_reports where id = $1 and account_id = $2", [id, accountId]);
  return rows[0] ? { document: rows[0].document, generatedAt: iso(rows[0].generated_at)! } : null;
}

// ============================================================================
// EXPORT
// ============================================================================

/** Everything stored for an account, as plain JSON (D-019 export). */
export async function exportAccountData(accountId: string) {
  const pool = await accountsDb();
  const [account, practices, revisions, scenarios, reports, grants, subscriptions] = await Promise.all([
    pool.query("select id, email, created_at from hp_accounts where id = $1", [accountId]),
    pool.query("select * from hp_practices where account_id = $1 order by created_at", [accountId]),
    pool.query(
      "select r.practice_id, r.revision, r.saved_at from hp_practice_revisions r join hp_practices p on p.id = r.practice_id where p.account_id = $1 order by r.practice_id, r.revision",
      [accountId]
    ),
    pool.query("select * from hp_scenarios where account_id = $1 order by created_at", [accountId]),
    pool.query("select id, practice_id, document, methodology_version, catalog_version, generated_at from hp_workspace_reports where account_id = $1 order by generated_at", [accountId]),
    pool.query("select entitlement_key, source, granted_at, revoked_at, granted_by, note from hp_account_entitlements where account_id = $1", [accountId]),
    pool.query("select status, interval, current_period_end, cancel_at_period_end, updated_at from hp_subscriptions where account_id = $1", [accountId]),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    account: account.rows[0] ? { email: account.rows[0].email, createdAt: iso(account.rows[0].created_at) } : null,
    practices: practices.rows.map(toPractice),
    practiceRevisions: revisions.rows.map((r) => ({ practiceId: String(r.practice_id), revision: Number(r.revision), savedAt: iso(r.saved_at) })),
    scenarios: scenarios.rows.map((r) => ({ ...toScenarioSummary(r), project: r.project, decision: r.decision ?? null })),
    analyses: reports.rows.map((r) => ({ id: String(r.id), practiceId: r.practice_id ?? null, generatedAt: iso(r.generated_at), methodologyVersion: r.methodology_version, catalogVersion: r.catalog_version, document: r.document })),
    entitlementGrants: grants.rows.map((r) => ({ key: r.entitlement_key, source: r.source, grantedAt: iso(r.granted_at), revokedAt: iso(r.revoked_at), grantedBy: r.granted_by, note: r.note })),
    subscriptions: subscriptions.rows.map((r) => ({ status: r.status, interval: r.interval, currentPeriodEnd: iso(r.current_period_end), cancelAtPeriodEnd: r.cancel_at_period_end, updatedAt: iso(r.updated_at) })),
  };
}
