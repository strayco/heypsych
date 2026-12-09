/**
 * Entitlements: one place that says what an account may use. Server only.
 *
 * Keys are stable identifiers. Interfaces may reflect them, but every
 * workspace route checks them on the server.
 *
 *   account.sync            any signed-in account: one practice synced across devices
 *   professional.workspace  unlimited practices, saved scenarios and alternatives
 *   professional.analysis   on-demand current analysis and report history
 *   blueprint.report        per purchased Blueprint (granted on the order)
 *
 * Professional keys come from a subscription that is active or trialing,
 * or past_due while its paid period lasts, and from audited admin grants.
 * Subscription keys are derived from hp_subscriptions on every read, never
 * copied, so a Stripe update can never leave a stale grant behind.
 */

import { accountsDb, audit, isUuid } from "@/lib/account/store";

export const ENTITLEMENTS = {
  sync: "account.sync",
  workspace: "professional.workspace",
  analysis: "professional.analysis",
  blueprint: "blueprint.report",
} as const;

export type EntitlementKey = (typeof ENTITLEMENTS)[keyof typeof ENTITLEMENTS];

/** What the Professional subscription grants. */
export const PROFESSIONAL_ENTITLEMENTS: EntitlementKey[] = [ENTITLEMENTS.workspace, ENTITLEMENTS.analysis];

/** Keys an admin may grant to an account. */
export const GRANTABLE: EntitlementKey[] = [ENTITLEMENTS.workspace, ENTITLEMENTS.analysis];

/** Practices an account without professional.workspace may sync. */
export const FREE_PRACTICE_LIMIT = 1;

export interface SubscriptionState {
  status: string;
  currentPeriodEnd: string | null;
}

export interface GrantState {
  entitlementKey: string;
  revokedAt: string | null;
}

/** Pure: entitlements from subscription and grant rows at a point in time. */
export function deriveEntitlements(state: { subscriptions: SubscriptionState[]; grants: GrantState[]; now: Date }): EntitlementKey[] {
  const keys = new Set<EntitlementKey>([ENTITLEMENTS.sync]);
  for (const s of state.subscriptions) {
    const inPaidPeriod = s.currentPeriodEnd !== null && new Date(s.currentPeriodEnd).getTime() > state.now.getTime();
    if (s.status === "active" || s.status === "trialing" || (s.status === "past_due" && inPaidPeriod)) {
      for (const k of PROFESSIONAL_ENTITLEMENTS) keys.add(k);
    }
  }
  for (const g of state.grants) {
    if (g.revokedAt === null && (GRANTABLE as string[]).includes(g.entitlementKey)) keys.add(g.entitlementKey as EntitlementKey);
  }
  return [...keys].sort();
}

export async function getAccountEntitlements(accountId: string): Promise<EntitlementKey[]> {
  if (!isUuid(accountId)) return [];
  const pool = await accountsDb();
  const [subs, grants] = await Promise.all([
    pool.query("select status, current_period_end from hp_subscriptions where account_id = $1", [accountId]),
    pool.query("select entitlement_key, revoked_at from hp_account_entitlements where account_id = $1", [accountId]),
  ]);
  return deriveEntitlements({
    subscriptions: subs.rows.map((r) => ({
      status: String(r.status),
      currentPeriodEnd: r.current_period_end ? new Date(r.current_period_end).toISOString() : null,
    })),
    grants: grants.rows.map((r) => ({ entitlementKey: String(r.entitlement_key), revokedAt: r.revoked_at ? String(r.revoked_at) : null })),
    now: new Date(),
  });
}

export async function hasEntitlement(accountId: string, key: EntitlementKey): Promise<boolean> {
  return (await getAccountEntitlements(accountId)).includes(key);
}

export interface AccountGrant {
  id: number;
  accountId: string;
  entitlementKey: string;
  grantedAt: string;
  revokedAt: string | null;
  grantedBy: string;
  note: string | null;
}

export async function listAccountGrants(accountId: string): Promise<AccountGrant[]> {
  const pool = await accountsDb();
  const { rows } = await pool.query(
    "select id, account_id, entitlement_key, granted_at, revoked_at, granted_by, note from hp_account_entitlements where account_id = $1 order by granted_at desc",
    [accountId]
  );
  return rows.map((r) => ({
    id: Number(r.id),
    accountId: String(r.account_id),
    entitlementKey: String(r.entitlement_key),
    grantedAt: new Date(r.granted_at).toISOString(),
    revokedAt: r.revoked_at ? new Date(r.revoked_at).toISOString() : null,
    grantedBy: String(r.granted_by),
    note: (r.note as string | null) ?? null,
  }));
}

/** Admin grant (audited). Refuses keys that are not grantable. */
export async function grantAccountEntitlement(params: { accountId: string; key: string; by: string; note?: string }): Promise<boolean> {
  if (!isUuid(params.accountId) || !(GRANTABLE as string[]).includes(params.key)) return false;
  const pool = await accountsDb();
  const { rowCount } = await pool.query(
    `insert into hp_account_entitlements (account_id, entitlement_key, source, granted_by, note)
     select $1, $2, 'admin-grant', $3, $4 where exists (select 1 from hp_accounts where id = $1)`,
    [params.accountId, params.key, params.by.slice(0, 120), params.note?.slice(0, 500) ?? null]
  );
  if (rowCount) await audit(params.accountId, params.by, "entitlement.granted", { key: params.key, note: params.note ?? null });
  return (rowCount ?? 0) > 0;
}

/** Admin revoke (audited). */
export async function revokeAccountEntitlement(params: { grantId: number; by: string }): Promise<boolean> {
  const pool = await accountsDb();
  const { rows } = await pool.query(
    "update hp_account_entitlements set revoked_at = now() where id = $1 and revoked_at is null returning account_id, entitlement_key",
    [params.grantId]
  );
  if (rows[0]) await audit(String(rows[0].account_id), params.by, "entitlement.revoked", { key: rows[0].entitlement_key, grantId: params.grantId });
  return rows.length > 0;
}
