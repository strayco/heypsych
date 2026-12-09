/**
 * Accounts store: accounts, sign-in tokens, sessions and the audit log, in
 * the existing Postgres (direct connection). Server only.
 *
 * Tables come from supabase/migrations/049_accounts_workspace.sql, with the
 * same SQL as a fallback bootstrap (pattern of src/lib/commerce/store.ts).
 */

import type { PoolClient } from "pg";
import { getDbPool } from "@/lib/config/db-pool";
import { ACCOUNTS_SCHEMA_SQL } from "./schema-sql";
import { hashSecret, newSecret } from "./tokens";

export { ACCOUNTS_SCHEMA_SQL };

export const LOGIN_TOKEN_TTL_MS = 15 * 60 * 1000;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** Refresh last_seen_at at most this often, so reads stay cheap. */
const SEEN_REFRESH_MS = 10 * 60 * 1000;

export interface Account {
  id: string;
  email: string;
  createdAt: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

// ============================================================================
// SCHEMA BOOTSTRAP
// ============================================================================

let schemaPromise: Promise<void> | null = null;

export function ensureAccountsSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const pool = await getDbPool();
      const { rows } = await pool.query(
        "select to_regclass('public.hp_accounts') is not null and to_regclass('public.hp_audit_log') is not null as present"
      );
      if (rows[0]?.present) return;
      const client = await pool.connect();
      try {
        await client.query("begin");
        await client.query("select pg_advisory_xact_lock(hashtext('hp_accounts_schema'))");
        await client.query(ACCOUNTS_SCHEMA_SQL);
        await client.query("commit");
      } catch (error) {
        await client.query("rollback").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  return schemaPromise;
}

export async function accountsDb() {
  await ensureAccountsSchema();
  return getDbPool();
}

export async function accountsTx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const pool = await accountsDb();
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

function toAccount(r: Record<string, unknown>): Account {
  return { id: String(r.id), email: String(r.email), createdAt: iso(r.created_at)! };
}

// ============================================================================
// SIGN-IN TOKENS
// ============================================================================

/** A single-use sign-in secret for this email. Only its hash is stored. */
export async function createLoginToken(email: string, nextPath: string | null): Promise<string> {
  const pool = await accountsDb();
  const token = newSecret();
  await pool.query(
    "insert into hp_login_tokens (token_hash, email, next_path, expires_at) values ($1, $2, $3, now() + make_interval(secs => $4))",
    [hashSecret(token), email, nextPath, Math.floor(LOGIN_TOKEN_TTL_MS / 1000)]
  );
  return token;
}

/** Spend a sign-in token. Null when unknown, expired or already used. */
export async function consumeLoginToken(token: unknown): Promise<{ email: string; nextPath: string | null } | null> {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) return null;
  const pool = await accountsDb();
  const { rows } = await pool.query(
    "update hp_login_tokens set used_at = now() where token_hash = $1 and used_at is null and expires_at > now() returning email, next_path",
    [hashSecret(token)]
  );
  return rows[0] ? { email: String(rows[0].email), nextPath: (rows[0].next_path as string | null) ?? null } : null;
}

// ============================================================================
// ACCOUNTS AND SESSIONS
// ============================================================================

export async function getOrCreateAccount(email: string): Promise<{ account: Account; created: boolean }> {
  const pool = await accountsDb();
  const inserted = await pool.query(
    "insert into hp_accounts (email) values ($1) on conflict (email) do nothing returning id, email, created_at",
    [email]
  );
  if (inserted.rows[0]) {
    await audit(String(inserted.rows[0].id), "account", "account.created", null);
    return { account: toAccount(inserted.rows[0]), created: true };
  }
  const { rows } = await pool.query("select id, email, created_at from hp_accounts where email = $1", [email]);
  return { account: toAccount(rows[0]), created: false };
}

export async function getAccount(id: string): Promise<Account | null> {
  if (!isUuid(id)) return null;
  const pool = await accountsDb();
  const { rows } = await pool.query("select id, email, created_at from hp_accounts where id = $1", [id]);
  return rows[0] ? toAccount(rows[0]) : null;
}

export async function findAccountByEmail(email: string): Promise<Account | null> {
  const pool = await accountsDb();
  const { rows } = await pool.query("select id, email, created_at from hp_accounts where email = $1", [email.toLowerCase()]);
  return rows[0] ? toAccount(rows[0]) : null;
}

export async function listAccounts(limit = 100): Promise<Account[]> {
  const pool = await accountsDb();
  const { rows } = await pool.query("select id, email, created_at from hp_accounts order by created_at desc limit $1", [
    Math.min(500, Math.max(1, limit)),
  ]);
  return rows.map(toAccount);
}

/** A new session secret for this account (store only its hash). */
export async function createSession(accountId: string): Promise<string> {
  const pool = await accountsDb();
  const secret = newSecret();
  await pool.query(
    "insert into hp_sessions (id_hash, account_id, expires_at) values ($1, $2, now() + make_interval(secs => $3))",
    [hashSecret(secret), accountId, Math.floor(SESSION_TTL_MS / 1000)]
  );
  return secret;
}

export async function accountForSession(secret: unknown): Promise<Account | null> {
  if (typeof secret !== "string" || secret.length < 20 || secret.length > 100) return null;
  const pool = await accountsDb();
  const { rows } = await pool.query(
    `select a.id, a.email, a.created_at, s.last_seen_at
       from hp_sessions s join hp_accounts a on a.id = s.account_id
      where s.id_hash = $1 and s.expires_at > now()`,
    [hashSecret(secret)]
  );
  const row = rows[0];
  if (!row) return null;
  if (Date.now() - new Date(row.last_seen_at as string).getTime() > SEEN_REFRESH_MS) {
    await pool.query("update hp_sessions set last_seen_at = now() where id_hash = $1", [hashSecret(secret)]);
  }
  return toAccount(row);
}

export async function deleteSession(secret: unknown): Promise<void> {
  if (typeof secret !== "string" || secret.length > 100) return;
  const pool = await accountsDb();
  await pool.query("delete from hp_sessions where id_hash = $1", [hashSecret(secret)]);
}

/**
 * Delete the account and, by cascade, its sessions, practices, revisions,
 * scenarios, grants and workspace reports. Commerce orders are kept for
 * accounting; they were never linked to the account (matched by email).
 * Subscriptions keep their Stripe ids with the account link cleared.
 */
export async function deleteAccount(accountId: string, actor: string): Promise<boolean> {
  return accountsTx(async (c) => {
    const { rows } = await c.query("select email from hp_accounts where id = $1 for update", [accountId]);
    if (!rows[0]) return false;
    const counts = await c.query(
      `select (select count(*) from hp_practices where account_id = $1)::int as practices,
              (select count(*) from hp_scenarios where account_id = $1)::int as scenarios,
              (select count(*) from hp_workspace_reports where account_id = $1)::int as reports`,
      [accountId]
    );
    await c.query("delete from hp_accounts where id = $1", [accountId]);
    await c.query("insert into hp_audit_log (account_id, actor, action, detail) values ($1, $2, 'account.deleted', $3)", [
      accountId,
      actor,
      JSON.stringify(counts.rows[0] ?? {}),
    ]);
    return true;
  });
}

// ============================================================================
// AUDIT
// ============================================================================

export async function audit(accountId: string | null, actor: string, action: string, detail: unknown): Promise<void> {
  const pool = await accountsDb();
  await pool.query("insert into hp_audit_log (account_id, actor, action, detail) values ($1, $2, $3, $4)", [
    accountId,
    actor.slice(0, 120),
    action,
    detail === null || detail === undefined ? null : JSON.stringify(detail),
  ]);
}
