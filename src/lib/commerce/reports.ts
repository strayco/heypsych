/**
 * Report access for customers. Server only.
 *
 * `getOrderReport` is what the report page calls. A request needs both the
 * link key and a paid order; anything else answers "not-found" or a status,
 * never a document. An invalid key and an unknown order look identical, so
 * the page is no oracle for order ids.
 */

import type { BlueprintDocument } from "@/domains/blueprint/types";
import { reportUrl, verifyAccessToken } from "./access";
import { emailConfigured, sendAccessEmail } from "./email";
import { fulfillOrder, practiceNameOf } from "./fulfillment";
import { reconcileOrderWithStripe } from "./payments";
import { findPaidOrdersByEmail, getOrder, getReport, isOrderId, type OrderStatus } from "./store";

export type OrderReportResult =
  | {
      ok: true;
      document: BlueprintDocument;
      order: { id: string; status: OrderStatus; createdAt: string; paidAt: string | null };
    }
  | { ok: false; reason: "not-found" | "unpaid" | "refunded" | "generating" | "failed" };

export async function getOrderReport(orderId: string, token: unknown): Promise<OrderReportResult> {
  if (!isOrderId(orderId) || !verifyAccessToken(orderId, token)) return { ok: false, reason: "not-found" };

  let order = await getOrder(orderId);
  if (!order) return { ok: false, reason: "not-found" };
  if (order.status === "pending") order = await reconcileOrderWithStripe(order);
  if (order.status === "refunded") return { ok: false, reason: "refunded" };
  if (order.status !== "paid" && order.status !== "fulfilled") return { ok: false, reason: "unpaid" };

  let report = await getReport(orderId);
  if (!report) {
    // Recovery: paid but not yet generated (webhook failed or is in flight).
    const result = await fulfillOrder(orderId);
    report = await getReport(orderId);
    if (!report) {
      return { ok: false, reason: !result.ok && (result.reason === "failed" || result.reason === "attempts-exhausted") ? "failed" : "generating" };
    }
  }

  return {
    ok: true,
    document: report.document as BlueprintDocument,
    order: { id: order.id, status: order.status, createdAt: order.createdAt, paidAt: order.paidAt },
  };
}

export interface OrderStatusView {
  status: OrderStatus;
  reportReady: boolean;
  reportUrl?: string;
}

/** For the thank-you page poll. Null = unknown order or bad key. */
export async function getOrderStatus(orderId: string, token: unknown): Promise<OrderStatusView | null> {
  if (!isOrderId(orderId) || !verifyAccessToken(orderId, token)) return null;
  let order = await getOrder(orderId);
  if (!order) return null;
  if (order.status === "pending") order = await reconcileOrderWithStripe(order);

  let ready = false;
  if (order.status === "paid" || order.status === "fulfilled") {
    ready = (await getReport(orderId)) !== null;
    if (!ready) {
      await fulfillOrder(orderId);
      ready = (await getReport(orderId)) !== null;
      order = (await getOrder(orderId)) ?? order;
    }
  }
  return { status: order.status, reportReady: ready, ...(ready ? { reportUrl: reportUrl(orderId) } : {}) };
}

/**
 * Lost-link recovery. Always resolves the same way whatever the email, so
 * the endpoint cannot reveal who has bought. Returns how many links were
 * sent (for tests and logs only, never for the response).
 */
export async function recoveryLinksFor(email: string) {
  const orders = await findPaidOrdersByEmail(email);
  return orders.map((o) => ({
    url: reportUrl(o.id),
    practiceName: practiceNameOf(o.inputSnapshot),
    purchasedAt: o.paidAt,
  }));
}

export async function processRecoveryRequest(email: string): Promise<number> {
  const links = await recoveryLinksFor(email);
  if (links.length === 0 || !emailConfigured()) return 0;
  return (await sendAccessEmail(email, "recovery", links)) ? links.length : 0;
}

export const RECOVERY_RESPONSE = {
  ok: true,
  message: "If that email address has a Blueprint purchase, we've sent its links. Check your inbox and spam folder.",
} as const;
