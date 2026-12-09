/**
 * Purchased Blueprints for an account, matched by the purchase email.
 * Orders are never linked to accounts in the database; this is a read-time
 * match so deleting an account never touches accounting records.
 */

import { reportUrl } from "@/lib/commerce/access";
import { findPaidOrdersByEmail } from "@/lib/commerce/store";
import type { PurchasedBlueprintSummary } from "./types";

export async function purchasedBlueprints(email: string): Promise<PurchasedBlueprintSummary[]> {
  const orders = await findPaidOrdersByEmail(email).catch(() => []);
  return orders.map((o) => {
    let url: string | null = null;
    try {
      url = reportUrl(o.id);
    } catch {
      url = null; // link secret not configured
    }
    return { orderId: o.id, status: o.status, createdAt: o.createdAt, paidAt: o.paidAt, reportUrl: url };
  });
}
