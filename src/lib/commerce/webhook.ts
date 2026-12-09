/**
 * Stripe webhook event handling (after signature verification). Server only.
 *
 * - Each event id is processed once; a delivery that failed part-way is
 *   reprocessed on Stripe's retry (handlers are idempotent).
 * - Fulfillment runs on `checkout.session.completed` and
 *   `checkout.session.async_payment_succeeded`, only when the session is
 *   paid (delayed methods complete while still unpaid).
 * - Errors from the database propagate so the route returns 500 and Stripe
 *   retries; the event is left unprocessed for that retry.
 * - Subscription events are applied in Stripe's `created` order per
 *   subscription (subscriptions.ts), so late or replayed events never
 *   overwrite newer state.
 */

import { applyPaidSession, orderIdFromSession } from "./payments";
import type { CheckoutSession } from "./stripe";
import { markEventProcessed, markExpired, markFailed, markRefunded, recordEventOnce } from "./store";
import { applyInvoiceEvent, applySubscriptionEvent, linkSubscriptionCheckout, type StripeSubscriptionObject } from "./subscriptions";

export interface StripeEvent {
  id: string;
  type: string;
  data: { object: Record<string, unknown> };
  livemode?: boolean;
  /** Unix seconds; orders subscription updates. */
  created?: number;
}

export type HandleResult =
  | { status: "duplicate" }
  | { status: "ignored"; type: string }
  | { status: "processed"; type: string; detail: string };

export function isStripeEvent(value: unknown): value is StripeEvent {
  const v = value as StripeEvent | null;
  return (
    !!v &&
    typeof v.id === "string" &&
    /^evt_[A-Za-z0-9_]+$/.test(v.id) &&
    typeof v.type === "string" &&
    !!v.data &&
    typeof v.data.object === "object" &&
    v.data.object !== null
  );
}

const HANDLED = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
  "charge.refunded",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
]);

export async function handleStripeEvent(event: StripeEvent): Promise<HandleResult> {
  if (!HANDLED.has(event.type)) return { status: "ignored", type: event.type };

  const claim = await recordEventOnce(event.id, event.type);
  if (claim === "duplicate") return { status: "duplicate" };

  const object = event.data.object;
  let detail: string;

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      if ((object as { mode?: unknown }).mode === "subscription") {
        detail = `subscription checkout ${await linkSubscriptionCheckout(object as unknown as CheckoutSession)}`;
        break;
      }
      const result = await applyPaidSession(object as unknown as CheckoutSession);
      detail = result.outcome === "paid" ? `paid; fulfillment ${result.fulfillment.ok ? "ok" : result.fulfillment.reason}` : `${result.outcome}${"detail" in result ? `: ${result.detail}` : ""}`;
      break;
    }
    case "checkout.session.async_payment_failed": {
      const orderId = orderIdFromSession(object as unknown as CheckoutSession);
      detail = orderId && (await markFailed(orderId, "Payment failed")) ? "marked failed" : "no pending order";
      break;
    }
    case "checkout.session.expired": {
      const orderId = orderIdFromSession(object as unknown as CheckoutSession);
      detail = orderId && (await markExpired(orderId)) ? "marked expired" : "not pending; left as is";
      break;
    }
    case "charge.refunded": {
      const charge = object as { payment_intent?: unknown; refunded?: unknown; amount?: unknown; amount_refunded?: unknown; metadata?: Record<string, string> | null };
      const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : (charge.payment_intent as { id?: string } | null)?.id ?? null;
      const full =
        charge.refunded === true ||
        (typeof charge.amount === "number" && typeof charge.amount_refunded === "number" && charge.amount_refunded >= charge.amount);
      if (!full) {
        detail = "partial refund; access kept";
      } else {
        const { orderIds } = await markRefunded({ paymentIntentId: pi, orderId: charge.metadata?.order_id ?? null, eventId: event.id });
        detail = orderIds.length > 0 ? `refunded ${orderIds.length} order(s)` : "refund recorded before its order";
      }
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const outcome = await applySubscriptionEvent({
        subscription: object as unknown as StripeSubscriptionObject,
        eventCreated: typeof event.created === "number" ? event.created : Math.floor(Date.now() / 1000),
        deleted: event.type === "customer.subscription.deleted",
      });
      detail = `subscription ${outcome}`;
      break;
    }
    case "invoice.paid":
    case "invoice.payment_failed": {
      detail = `invoice ${await applyInvoiceEvent(object as never, event.type === "invoice.paid" ? "paid" : "payment_failed")}`;
      break;
    }
    default:
      detail = "unhandled";
  }

  await markEventProcessed(event.id);
  return { status: "processed", type: event.type, detail };
}
