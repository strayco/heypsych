/**
 * Commerce store: orders, Stripe events, entitlements and reports in the
 * existing Postgres (direct connection). Server only.
 *
 * Every state change is a conditional update, so replays, duplicate
 * deliveries and out-of-order events are safe: a paid order never regresses,
 * a refunded payment is never re-granted, and an expiry never overrides a
 * payment. Tables are created by supabase/migrations/048_commerce.sql, with
 * the same SQL as a fallback bootstrap (pattern of src/lib/live/store.ts).
 */

import type { PoolClient } from "pg";
import { getDbPool } from "@/lib/config/db-pool";
import { COMMERCE_SCHEMA_SQL } from "./schema-sql";

export { COMMERCE_SCHEMA_SQL };

export type OrderStatus = "pending" | "paid" | "fulfilled" | "refunded" | "failed" | "expired";

export interface Order {
  id: string;
  productId: string;
  status: OrderStatus;
  amountCents: number;
  currency: string;
  checkoutSessionId: string | null;
  paymentIntentId: string | null;
  customerEmail: string | null;
  inputSnapshot: unknown;
  createdAt: string;
  paidAt: string | null;
  fulfilledAt: string | null;
  refundedAt: string | null;
  expiredAt: string | null;
  fulfillmentAttempts: number;
  lastError: string | null;
}

export interface StoredReport {
  orderId: string;
  document: unknown;
  methodologyVersion: string | null;
  catalogVersion: string | null;
  generatedAt: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isOrderId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

// ============================================================================
// SCHEMA BOOTSTRAP
// ============================================================================

let schemaPromise: Promise<void> | null = null;

/**
 * Fallback bootstrap for environments where migration 048 hasn't run.
 * Lock-free check first; DDL serialised across processes by an advisory lock.
 */
export function ensureCommerceSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const pool = await getDbPool();
      const { rows } = await pool.query(
        "select to_regclass('public.hp_orders') is not null and to_regclass('public.hp_refunded_payments') is not null as present"
      );
      if (rows[0]?.present) return;
      const client = await pool.connect();
      try {
        await client.query("begin");
        await client.query("select pg_advisory_xact_lock(hashtext('hp_commerce_schema'))");
        await client.query(COMMERCE_SCHEMA_SQL);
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

async function db() {
  await ensureCommerceSchema();
  return getDbPool();
}

async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const pool = await db();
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

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

function toOrder(r: Record<string, unknown>): Order {
  return {
    id: String(r.id),
    productId: String(r.product_id),
    status: r.status as OrderStatus,
    amountCents: Number(r.amount_cents),
    currency: String(r.currency),
    checkoutSessionId: (r.stripe_checkout_session_id as string | null) ?? null,
    paymentIntentId: (r.stripe_payment_intent_id as string | null) ?? null,
    customerEmail: (r.customer_email as string | null) ?? null,
    inputSnapshot: r.input_snapshot,
    createdAt: iso(r.created_at)!,
    paidAt: iso(r.paid_at),
    fulfilledAt: iso(r.fulfilled_at),
    refundedAt: iso(r.refunded_at),
    expiredAt: iso(r.expired_at),
    fulfillmentAttempts: Number(r.fulfillment_attempts ?? 0),
    lastError: (r.last_error as string | null) ?? null,
  };
}

const truncate = (s: string, n = 1000) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// ============================================================================
// ORDERS
// ============================================================================

export async function createPendingOrder(params: {
  productId: string;
  amountCents: number;
  currency: string;
  inputSnapshot: unknown;
}): Promise<Order> {
  const pool = await db();
  const { rows } = await pool.query(
    `insert into public.hp_orders (product_id, status, amount_cents, currency, input_snapshot)
     values ($1, 'pending', $2, $3, $4::jsonb) returning *`,
    [params.productId, params.amountCents, params.currency, JSON.stringify(params.inputSnapshot)]
  );
  return toOrder(rows[0]);
}

export async function attachCheckoutSession(orderId: string, sessionId: string): Promise<void> {
  const pool = await db();
  await pool.query(
    `update public.hp_orders set stripe_checkout_session_id = $2
      where id = $1 and (stripe_checkout_session_id is null or stripe_checkout_session_id = $2)`,
    [orderId, sessionId]
  );
}

export async function getOrder(orderId: string): Promise<Order | null> {
  if (!isOrderId(orderId)) return null;
  const pool = await db();
  const { rows } = await pool.query("select * from public.hp_orders where id = $1", [orderId]);
  return rows[0] ? toOrder(rows[0]) : null;
}

/**
 * Mark an order paid from a verified Checkout Session. Idempotent; only from
 * pending, expired or failed (a late payment on an expired session is still
 * a payment). If the payment intent was already refunded (refund delivered
 * first), the order becomes refunded instead and nothing is granted.
 */
export async function markPaidFromSession(params: {
  orderId: string;
  sessionId: string;
  paymentIntentId: string | null;
  customerEmail: string | null;
}): Promise<{ order: Order | null; changed: boolean }> {
  return tx(async (c) => {
    const refunded =
      params.paymentIntentId !== null &&
      (await c.query("select 1 from public.hp_refunded_payments where payment_intent_id = $1", [params.paymentIntentId]))
        .rowCount! > 0;

    const { rows } = await c.query(
      refunded
        ? `update public.hp_orders
              set status = 'refunded', refunded_at = coalesce(refunded_at, now()), paid_at = coalesce(paid_at, now()),
                  stripe_checkout_session_id = coalesce(stripe_checkout_session_id, $2),
                  stripe_payment_intent_id = coalesce(stripe_payment_intent_id, $3),
                  customer_email = coalesce(customer_email, $4)
            where id = $1 and status <> 'refunded' returning *`
        : `update public.hp_orders
              set status = 'paid', paid_at = coalesce(paid_at, now()),
                  stripe_checkout_session_id = coalesce(stripe_checkout_session_id, $2),
                  stripe_payment_intent_id = coalesce(stripe_payment_intent_id, $3),
                  customer_email = coalesce(customer_email, $4)
            where id = $1 and status in ('pending', 'expired', 'failed') and refunded_at is null
            returning *`,
      [params.orderId, params.sessionId, params.paymentIntentId, params.customerEmail?.trim().toLowerCase() ?? null]
    );
    if (rows[0]) return { order: toOrder(rows[0]), changed: true };
    const { rows: current } = await c.query("select * from public.hp_orders where id = $1", [params.orderId]);
    return { order: current[0] ? toOrder(current[0]) : null, changed: false };
  });
}

/** Session expired without payment. Only from pending. */
export async function markExpired(orderId: string): Promise<boolean> {
  const pool = await db();
  const { rowCount } = await pool.query(
    "update public.hp_orders set status = 'expired', expired_at = now() where id = $1 and status = 'pending'",
    [orderId]
  );
  return (rowCount ?? 0) > 0;
}

/** Payment failed (async method) or checkout could not start. Only from pending. */
export async function markFailed(orderId: string, error?: string): Promise<boolean> {
  const pool = await db();
  const { rowCount } = await pool.query(
    "update public.hp_orders set status = 'failed', last_error = coalesce($2, last_error) where id = $1 and status = 'pending'",
    [orderId, error ? truncate(error) : null]
  );
  return (rowCount ?? 0) > 0;
}

/**
 * Record a full refund and revoke access. Works whichever arrives first: the
 * payment intent is remembered so a later completion is not granted.
 */
export async function markRefunded(params: {
  paymentIntentId: string | null;
  orderId?: string | null;
  eventId?: string;
}): Promise<{ orderIds: string[] }> {
  return tx(async (c) => {
    if (params.paymentIntentId) {
      await c.query(
        `insert into public.hp_refunded_payments (payment_intent_id, event_id) values ($1, $2)
         on conflict (payment_intent_id) do nothing`,
        [params.paymentIntentId, params.eventId ?? null]
      );
    }
    const orderId = isOrderId(params.orderId) ? params.orderId : null;
    if (!params.paymentIntentId && !orderId) return { orderIds: [] };
    const { rows } = await c.query(
      `update public.hp_orders set status = 'refunded', refunded_at = coalesce(refunded_at, now())
        where (($1::text is not null and stripe_payment_intent_id = $1) or ($2::uuid is not null and id = $2::uuid))
          and status <> 'refunded'
        returning id`,
      [params.paymentIntentId, orderId]
    );
    const orderIds = rows.map((r) => String(r.id));
    if (orderIds.length > 0) {
      await c.query(
        "update public.hp_entitlements set revoked_at = now() where order_id = any($1::uuid[]) and revoked_at is null",
        [orderIds]
      );
    }
    return { orderIds };
  });
}

export async function markFulfilled(orderId: string): Promise<boolean> {
  const pool = await db();
  const { rowCount } = await pool.query(
    "update public.hp_orders set status = 'fulfilled', fulfilled_at = now(), last_error = null where id = $1 and status = 'paid'",
    [orderId]
  );
  return (rowCount ?? 0) > 0;
}

export async function recordFulfillmentAttempt(orderId: string, error: string | null): Promise<void> {
  const pool = await db();
  await pool.query(
    "update public.hp_orders set fulfillment_attempts = fulfillment_attempts + 1, last_error = $2 where id = $1",
    [orderId, error ? truncate(error) : null]
  );
}

export async function findPaidOrdersByEmail(email: string): Promise<Order[]> {
  const pool = await db();
  const { rows } = await pool.query(
    `select * from public.hp_orders
      where lower(customer_email) = lower($1) and status in ('paid', 'fulfilled')
      order by created_at desc limit 20`,
    [email.trim()]
  );
  return rows.map(toOrder);
}

export async function listRecentOrders(limit = 50): Promise<Order[]> {
  const pool = await db();
  const { rows } = await pool.query(
    "select * from public.hp_orders order by created_at desc limit $1",
    [Math.min(200, Math.max(1, Math.floor(limit)))]
  );
  return rows.map(toOrder);
}

// ============================================================================
// ENTITLEMENTS
// ============================================================================

export async function grantEntitlement(
  orderId: string,
  entitlementKey: string,
  source: "purchase" | "admin-grant"
): Promise<void> {
  const pool = await db();
  await pool.query(
    `insert into public.hp_entitlements (order_id, entitlement_key, source) values ($1, $2, $3)
     on conflict (order_id, entitlement_key) do nothing`,
    [orderId, entitlementKey, source]
  );
}

export async function hasActiveEntitlement(orderId: string, entitlementKey: string): Promise<boolean> {
  if (!isOrderId(orderId)) return false;
  const pool = await db();
  const { rowCount } = await pool.query(
    `select 1 from public.hp_entitlements e join public.hp_orders o on o.id = e.order_id
      where e.order_id = $1 and e.entitlement_key = $2 and e.revoked_at is null and o.status in ('paid', 'fulfilled')`,
    [orderId, entitlementKey]
  );
  return (rowCount ?? 0) > 0;
}

// ============================================================================
// STRIPE EVENTS (idempotency)
// ============================================================================

/**
 * Claim an event for processing.
 * - "new": first delivery.
 * - "retry": seen before but never finished (an earlier attempt failed);
 *   process again. Handlers are idempotent, so overlap is safe.
 * - "duplicate": already processed; do nothing.
 */
export async function recordEventOnce(id: string, type: string): Promise<"new" | "retry" | "duplicate"> {
  const pool = await db();
  const inserted = await pool.query(
    `insert into public.hp_stripe_events (id, type) values ($1, $2)
     on conflict (id) do nothing returning id`,
    [id, type]
  );
  if ((inserted.rowCount ?? 0) > 0) return "new";
  const { rows } = await pool.query(
    `update public.hp_stripe_events set attempts = attempts + 1
      where id = $1 and processed_at is null returning id`,
    [id]
  );
  return rows[0] ? "retry" : "duplicate";
}

export async function markEventProcessed(id: string, error?: string): Promise<void> {
  const pool = await db();
  await pool.query(
    "update public.hp_stripe_events set processed_at = now(), error = $2 where id = $1",
    [id, error ? truncate(error) : null]
  );
}

// ============================================================================
// REPORTS
// ============================================================================

export async function saveReport(params: {
  orderId: string;
  document: unknown;
  methodologyVersion?: string | null;
  catalogVersion?: string | null;
}): Promise<boolean> {
  const pool = await db();
  const { rowCount } = await pool.query(
    `insert into public.hp_reports (order_id, document, methodology_version, catalog_version)
     values ($1, $2::jsonb, $3, $4) on conflict (order_id) do nothing`,
    [params.orderId, JSON.stringify(params.document), params.methodologyVersion ?? null, params.catalogVersion ?? null]
  );
  return (rowCount ?? 0) > 0;
}

export async function getReport(orderId: string): Promise<StoredReport | null> {
  if (!isOrderId(orderId)) return null;
  const pool = await db();
  const { rows } = await pool.query("select * from public.hp_reports where order_id = $1", [orderId]);
  const r = rows[0];
  if (!r) return null;
  return {
    orderId: String(r.order_id),
    document: r.document,
    methodologyVersion: r.methodology_version ?? null,
    catalogVersion: r.catalog_version ?? null,
    generatedAt: iso(r.generated_at)!,
  };
}
