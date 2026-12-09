/**
 * POST /api/billing/portal — open Stripe's Billing Portal for this
 * account's own customer (update card, invoices, cancel at period end).
 */

import { NextRequest } from "next/server";
import { json, requireAccount } from "@/lib/account/session";
import { siteUrl } from "@/lib/commerce/access";
import { getCommerceStatus } from "@/lib/commerce/products";
import { createBillingPortalSession } from "@/lib/commerce/stripe";
import { customerForAccount } from "@/lib/commerce/subscriptions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const guard = await requireAccount(request, true);
  if (!guard.ok) return guard.response;
  if (!getCommerceStatus().enabled) return json({ error: "Billing isn't available right now." }, 503);
  const customer = await customerForAccount(guard.account.id);
  if (!customer) return json({ error: "There is no subscription on this account." }, 404);
  try {
    const session = await createBillingPortalSession(customer, `${siteUrl()}/account`);
    return json({ url: session.url });
  } catch (error) {
    console.error("[billing] portal failed:", error instanceof Error ? error.message : error);
    return json({ error: "Billing couldn't open. Please try again." }, 502);
  }
}
