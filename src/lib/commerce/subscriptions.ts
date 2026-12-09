/**
 * Subscriptions: Stripe state mirrored into hp_subscriptions. Server only.
 *
 * Payment and subscription state comes only from signature-verified
 * webhooks. Events are applied per subscription in Stripe's `created`
 * order: an older event arriving late never overwrites a newer state, and a
 * duplicate is a no-op. Entitlements derive from these rows (entitlements.ts).
 */

import { accountsDb, audit, isUuid } from "@/lib/account/store";

export interface StripeSubscriptionObject {
  id: string;
  object?: "subscription";
  customer: string | { id: string } | null;
  status: string;
  cancel_at_period_end?: boolean;
  current_period_end?: number | null;
  metadata?: Record<string, string> | null;
  items?: { data?: { current_period_end?: number | null; price?: { recurring?: { interval?: string } | null } | null; plan?: { interval?: string } | null }[] } | null;
}

export interface Subscription {
  id: string;
  accountId: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string;
  status: string;
  interval: "month" | "year" | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  latestInvoiceStatus: string | null;
  updatedAt: string;
}

const SUB_ID = /^sub_[A-Za-z0-9_]{1,250}$/;
const CUS_ID = /^cus_[A-Za-z0-9_]{1,250}$/;

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : v?.id ?? null);

function toSubscription(r: Record<string, unknown>): Subscription {
  return {
    id: String(r.id),
    accountId: (r.account_id as string | null) ?? null,
    stripeCustomerId: (r.stripe_customer_id as string | null) ?? null,
    stripeSubscriptionId: String(r.stripe_subscription_id),
    status: String(r.status),
    interval: (r.interval as "month" | "year" | null) ?? null,
    currentPeriodEnd: r.current_period_end ? new Date(r.current_period_end as string).toISOString() : null,
    cancelAtPeriodEnd: r.cancel_at_period_end === true,
    latestInvoiceStatus: (r.latest_invoice_status as string | null) ?? null,
    updatedAt: new Date(r.updated_at as string).toISOString(),
  };
}

/** Stripe moved the period end onto subscription items; read either place. */
function periodEnd(sub: StripeSubscriptionObject): Date | null {
  const s = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end ?? null;
  return typeof s === "number" ? new Date(s * 1000) : null;
}

function intervalOf(sub: StripeSubscriptionObject): "month" | "year" | null {
  const item = sub.items?.data?.[0];
  const i = item?.price?.recurring?.interval ?? item?.plan?.interval;
  return i === "month" || i === "year" ? i : null;
}

/**
 * Apply a subscription object from a `customer.subscription.*` event.
 * The account comes from `metadata.account_id` (set at checkout) or an
 * existing row for the same subscription or customer.
 */
export async function applySubscriptionEvent(params: {
  subscription: StripeSubscriptionObject;
  eventCreated: number;
  deleted: boolean;
}): Promise<"applied" | "stale" | "ignored"> {
  const sub = params.subscription;
  if (!SUB_ID.test(sub.id)) return "ignored";
  const customer = idOf(sub.customer);
  const metaAccount = sub.metadata?.account_id;
  const accountId = isUuid(metaAccount) ? metaAccount : null;
  const at = new Date(params.eventCreated * 1000);
  const status = params.deleted ? "canceled" : String(sub.status);
  const pool = await accountsDb();
  const { rows } = await pool.query(
    `insert into hp_subscriptions (account_id, stripe_customer_id, stripe_subscription_id, status, interval, current_period_end, cancel_at_period_end, last_event_at, updated_at)
     values (
       coalesce($1::uuid, (select account_id from hp_subscriptions where stripe_customer_id = $2 and account_id is not null limit 1)),
       $2, $3, $4, $5, $6, $7, $8, now())
     on conflict (stripe_subscription_id) do update set
       account_id = coalesce(hp_subscriptions.account_id, excluded.account_id),
       stripe_customer_id = coalesce(excluded.stripe_customer_id, hp_subscriptions.stripe_customer_id),
       status = excluded.status,
       interval = coalesce(excluded.interval, hp_subscriptions.interval),
       current_period_end = coalesce(excluded.current_period_end, hp_subscriptions.current_period_end),
       cancel_at_period_end = excluded.cancel_at_period_end,
       last_event_at = excluded.last_event_at,
       updated_at = now()
     where hp_subscriptions.last_event_at is null or hp_subscriptions.last_event_at <= excluded.last_event_at
     returning account_id`,
    [accountId, customer && CUS_ID.test(customer) ? customer : null, sub.id, status, intervalOf(sub), periodEnd(sub), sub.cancel_at_period_end === true, at]
  );
  if (rows.length === 0) return "stale";
  await audit((rows[0].account_id as string | null) ?? null, "stripe", "subscription.updated", {
    subscription: sub.id,
    status,
    cancelAtPeriodEnd: sub.cancel_at_period_end === true,
  });
  return "applied";
}

/**
 * Link a completed subscription checkout to its account. Never changes the
 * status the subscription events set; creates a placeholder row only if no
 * subscription event has arrived yet.
 */
export async function linkSubscriptionCheckout(session: {
  client_reference_id?: string | null;
  metadata?: Record<string, string> | null;
  customer?: string | { id: string } | null;
  subscription?: string | { id: string } | null;
}): Promise<"linked" | "ignored"> {
  const accountId = isUuid(session.client_reference_id) ? session.client_reference_id : isUuid(session.metadata?.account_id) ? session.metadata!.account_id : null;
  const subscription = idOf(session.subscription ?? null);
  const customer = idOf(session.customer ?? null);
  if (!accountId || !subscription || !SUB_ID.test(subscription)) return "ignored";
  const pool = await accountsDb();
  await pool.query(
    `insert into hp_subscriptions (account_id, stripe_customer_id, stripe_subscription_id, status, updated_at)
     values ($1, $2, $3, 'incomplete', now())
     on conflict (stripe_subscription_id) do update set
       account_id = coalesce(hp_subscriptions.account_id, excluded.account_id),
       stripe_customer_id = coalesce(hp_subscriptions.stripe_customer_id, excluded.stripe_customer_id)`,
    [accountId, customer && CUS_ID.test(customer) ? customer : null, subscription]
  );
  return "linked";
}

/** Record the latest invoice outcome; status changes arrive as subscription events. */
export async function applyInvoiceEvent(invoice: {
  subscription?: string | { id: string } | null;
  parent?: { subscription_details?: { subscription?: string | null } | null } | null;
  status?: string | null;
}, outcome: "paid" | "payment_failed"): Promise<"applied" | "ignored"> {
  const sub = idOf(invoice.subscription ?? null) ?? invoice.parent?.subscription_details?.subscription ?? null;
  if (!sub || !SUB_ID.test(sub)) return "ignored";
  const pool = await accountsDb();
  const { rows } = await pool.query(
    "update hp_subscriptions set latest_invoice_status = $2, updated_at = now() where stripe_subscription_id = $1 returning account_id",
    [sub, outcome]
  );
  if (rows[0]) await audit((rows[0].account_id as string | null) ?? null, "stripe", `invoice.${outcome}`, { subscription: sub });
  return rows.length ? "applied" : "ignored";
}

export async function listAccountSubscriptions(accountId: string): Promise<Subscription[]> {
  if (!isUuid(accountId)) return [];
  const pool = await accountsDb();
  const { rows } = await pool.query("select * from hp_subscriptions where account_id = $1 order by updated_at desc", [accountId]);
  return rows.map(toSubscription);
}

/** The Stripe customer that belongs to this account, if any. */
export async function customerForAccount(accountId: string): Promise<string | null> {
  const subs = await listAccountSubscriptions(accountId);
  return subs.find((s) => s.stripeCustomerId)?.stripeCustomerId ?? null;
}
