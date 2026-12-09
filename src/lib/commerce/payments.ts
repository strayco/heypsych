/**
 * Applying verified payment state to orders. Server only.
 *
 * Two authoritative sources feed this, never the browser:
 * - a signature-verified Stripe webhook (webhook.ts);
 * - a server-side Checkout Session lookup with our secret key, used when
 *   the customer returns before the webhook lands (`reconcileOrderWithStripe`).
 *
 * A session is applied only if it names a known order and its amount,
 * currency and session id match what that order was created for.
 */

import { getCommercialProduct } from "./products";
import { fulfillOrder, type FulfillmentResult } from "./fulfillment";
import { paymentIntentId, retrieveCheckoutSession, type CheckoutSession } from "./stripe";
import { getOrder, grantEntitlement, isOrderId, markExpired, markPaidFromSession, type Order } from "./store";

export type ApplySessionOutcome =
  | { outcome: "paid"; order: Order; fulfillment: FulfillmentResult }
  | { outcome: "refunded"; order: Order }
  | { outcome: "not-paid" | "unknown-order" | "mismatch"; detail: string };

export function orderIdFromSession(session: Pick<CheckoutSession, "metadata" | "client_reference_id">): string | null {
  const id = session.metadata?.order_id ?? session.client_reference_id ?? null;
  return isOrderId(id) ? id : null;
}

export async function applyPaidSession(session: CheckoutSession): Promise<ApplySessionOutcome> {
  const orderId = orderIdFromSession(session);
  if (!orderId) return { outcome: "unknown-order", detail: "Session names no HeyPsych order" };
  const order = await getOrder(orderId);
  if (!order) return { outcome: "unknown-order", detail: `No order ${orderId}` };

  if (session.payment_status !== "paid") {
    return { outcome: "not-paid", detail: `payment_status is ${session.payment_status}` };
  }

  const mismatch: string[] = [];
  if (session.amount_total !== order.amountCents) mismatch.push(`amount ${session.amount_total} ≠ ${order.amountCents}`);
  if ((session.currency ?? "").toLowerCase() !== order.currency.toLowerCase()) mismatch.push(`currency ${session.currency} ≠ ${order.currency}`);
  if (order.checkoutSessionId && order.checkoutSessionId !== session.id) mismatch.push("session id differs from the order's");
  if (session.metadata?.order_id && session.client_reference_id && session.metadata.order_id !== session.client_reference_id) {
    mismatch.push("metadata and client_reference_id disagree");
  }
  if (mismatch.length > 0) {
    console.error("[commerce] session does not match order; not granting", orderId, mismatch.join("; "));
    return { outcome: "mismatch", detail: mismatch.join("; ") };
  }

  const email = session.customer_details?.email ?? session.customer_email ?? null;
  const { order: updated } = await markPaidFromSession({
    orderId,
    sessionId: session.id,
    paymentIntentId: paymentIntentId(session),
    customerEmail: email,
  });
  if (!updated) return { outcome: "unknown-order", detail: `Order ${orderId} disappeared` };
  if (updated.status === "refunded") return { outcome: "refunded", order: updated };
  if (updated.status !== "paid" && updated.status !== "fulfilled") {
    return { outcome: "not-paid", detail: `Order is ${updated.status}` };
  }

  const product = getCommercialProduct(updated.productId);
  if (product) await grantEntitlement(orderId, product.entitlementKey, "purchase");
  const fulfillment = await fulfillOrder(orderId);
  return { outcome: "paid", order: updated, fulfillment };
}

/**
 * For a pending order with a Checkout Session, ask Stripe directly whether
 * it was paid. Returns the order as it stands afterwards. Network or Stripe
 * errors leave the order untouched (the webhook will still arrive).
 */
export async function reconcileOrderWithStripe(order: Order): Promise<Order> {
  if (order.status !== "pending" || !order.checkoutSessionId || !process.env.STRIPE_SECRET_KEY) return order;
  try {
    const session = await retrieveCheckoutSession(order.checkoutSessionId);
    if (orderIdFromSession(session) !== order.id) return order;
    if (session.payment_status === "paid") {
      await applyPaidSession(session);
    } else if (session.status === "expired") {
      await markExpired(order.id);
    }
  } catch (error) {
    console.error("[commerce] could not reconcile with Stripe:", error instanceof Error ? error.message : error);
    return order;
  }
  return (await getOrder(order.id)) ?? order;
}
