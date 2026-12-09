/**
 * POST /api/billing/checkout { interval: "month" | "year" } — start a Stripe
 * Checkout for HeyPsych Professional. Signed-in only, and 503 until
 * subscriptions are enabled (getSubscriptionStatus). Access is granted only
 * by signed subscription webhooks, never by returning from Checkout.
 */

import { NextRequest } from "next/server";
import { json, readJson, requireAccount } from "@/lib/account/session";
import { siteUrl } from "@/lib/commerce/access";
import { getSubscriptionStatus, PROFESSIONAL_PRODUCT, subscriptionPrice } from "@/lib/commerce/products";
import { createCheckoutSession, StripeApiError } from "@/lib/commerce/stripe";
import { customerForAccount, listAccountSubscriptions } from "@/lib/commerce/subscriptions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const LIVE_STATUSES = new Set(["active", "trialing", "past_due", "incomplete"]);

export async function POST(request: NextRequest) {
  const status = getSubscriptionStatus();
  if (!status.enabled) return json({ error: "HeyPsych Professional isn't offered yet.", reason: "subscriptions-disabled" }, 503);
  const guard = await requireAccount(request, true);
  if (!guard.ok) return guard.response;
  const read = await readJson(request, 500);
  if (!read.ok) return read.response;
  const interval = (read.body as { interval?: unknown })?.interval;
  if (interval !== "month" && interval !== "year") return json({ error: "Choose monthly or yearly." }, 400);

  const account = guard.account;
  const existing = await listAccountSubscriptions(account.id);
  if (existing.some((s) => LIVE_STATUSES.has(s.status))) {
    return json({ error: "You already have a subscription. Manage it from your account." }, 409);
  }

  const price = subscriptionPrice(PROFESSIONAL_PRODUCT, interval);
  const customer = await customerForAccount(account.id);
  try {
    const session = await createCheckoutSession(
      {
        mode: "subscription",
        line_items: [
          {
            price_data: {
              currency: price.currency,
              unit_amount: price.amountCents,
              recurring: { interval },
              product_data: { name: PROFESSIONAL_PRODUCT.name, description: PROFESSIONAL_PRODUCT.description },
            },
            quantity: 1,
          },
        ],
        client_reference_id: account.id,
        ...(customer ? { customer } : { customer_email: account.email }),
        metadata: { account_id: account.id, product_id: PROFESSIONAL_PRODUCT.id },
        subscription_data: { metadata: { account_id: account.id, product_id: PROFESSIONAL_PRODUCT.id } },
        success_url: `${siteUrl()}/account?subscription=started`,
        cancel_url: `${siteUrl()}/account?subscription=cancelled`,
      },
      // One Checkout per account, interval and minute: a double click reuses it.
      `subscribe:${account.id}:${interval}:${Math.floor(Date.now() / 60_000)}`
    );
    if (!session.url) throw new StripeApiError("Stripe returned no checkout URL", 502);
    return json({ url: session.url });
  } catch (error) {
    console.error("[billing] checkout could not start:", error instanceof Error ? error.message : error);
    return json({ error: "Checkout couldn't start. Nothing was charged; please try again." }, 502);
  }
}
