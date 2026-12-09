/**
 * Fulfillment: turn a paid order into its stored report. Server only.
 *
 * Idempotent and safe to call from the webhook, the order-status poll, the
 * report page (recovery) and Admin (retry) at the same time: the report row
 * is unique per order, the fulfilled transition happens once, and only the
 * call that makes that transition sends the email. A failure never throws to
 * the caller; the order stays `paid` with `last_error` so a later call can
 * retry, and a customer is never asked to pay again.
 */

import { BlueprintInputZ } from "@/domains/blueprint/input";
import { generateBlueprintDocument } from "@/lib/blueprint/generate";
import { reportUrl } from "./access";
import { sendAccessEmail } from "./email";
import { getOrder, getReport, markFulfilled, recordFulfillmentAttempt, saveReport } from "./store";

/** Automatic attempts before only Admin can retry. */
export const MAX_AUTOMATIC_ATTEMPTS = 5;

export type FulfillmentResult =
  | { ok: true; created: boolean }
  | { ok: false; reason: "not-found" | "unpaid" | "refunded" | "failed" | "attempts-exhausted"; error?: string };

export function practiceNameOf(snapshot: unknown): string {
  const name = (snapshot as { project?: { name?: unknown } } | null)?.project?.name;
  return typeof name === "string" && name.trim() ? name.trim().slice(0, 120) : "Your practice";
}

export async function fulfillOrder(orderId: string, options: { force?: boolean } = {}): Promise<FulfillmentResult> {
  const order = await getOrder(orderId);
  if (!order) return { ok: false, reason: "not-found" };
  if (order.status === "refunded") return { ok: false, reason: "refunded" };
  if (order.status !== "paid" && order.status !== "fulfilled") return { ok: false, reason: "unpaid" };

  const existing = await getReport(orderId);
  if (existing) {
    if (order.status === "paid") await markFulfilled(orderId);
    return { ok: true, created: false };
  }
  if (!options.force && order.fulfillmentAttempts >= MAX_AUTOMATIC_ATTEMPTS) {
    return { ok: false, reason: "attempts-exhausted", error: order.lastError ?? undefined };
  }

  const input = BlueprintInputZ.safeParse(order.inputSnapshot);
  if (!input.success) {
    const error = `Stored practice snapshot failed validation: ${input.error.issues
      .slice(0, 3)
      .map((i) => i.path.join("."))
      .join(", ")}`;
    await recordFulfillmentAttempt(orderId, error);
    console.error("[commerce] fulfillment failed", orderId, error);
    return { ok: false, reason: "failed", error };
  }

  try {
    const document = await generateBlueprintDocument(input.data, {
      id: orderId,
      generatedAt: new Date().toISOString(),
    });
    await saveReport({
      orderId,
      document,
      methodologyVersion: document.versions?.methodology ?? null,
      catalogVersion: document.versions?.catalog ?? null,
    });
    await recordFulfillmentAttempt(orderId, null);
    const transitioned = await markFulfilled(orderId);

    if (transitioned && order.customerEmail) {
      // Best effort; the thank-you page and recovery also deliver the link.
      await sendAccessEmail(order.customerEmail, "purchase", [
        { url: reportUrl(orderId), practiceName: practiceNameOf(order.inputSnapshot), purchasedAt: order.paidAt },
      ]).catch(() => false);
    }
    return { ok: true, created: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await recordFulfillmentAttempt(orderId, message).catch(() => {});
    console.error("[commerce] fulfillment failed", orderId, message);
    return { ok: false, reason: "failed", error: message };
  }
}
