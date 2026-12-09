/**
 * POST /api/blueprint/checkout — start a Stripe Checkout for the Practice
 * Launch Blueprint.
 *
 * Body: { project } (the Practice Architect project, validated). Creates a
 * pending order holding that snapshot, then a Checkout Session for the
 * registry price. Returns { url, orderId, token }; the browser keeps the
 * token (the report link key) and goes to Stripe. Nothing here grants access:
 * payment is confirmed only by the webhook or a server-side session lookup.
 */

import { NextRequest, NextResponse } from "next/server";
import { BLUEPRINT_INPUT_MAX_BYTES, BlueprintInputZ } from "@/domains/blueprint/input";
import { accessToken, siteUrl, thanksUrl } from "@/lib/commerce/access";
import { BLUEPRINT_PRODUCT, getCommerceStatus, oneTimePrice } from "@/lib/commerce/products";
import { attachCheckoutSession, createPendingOrder, markFailed } from "@/lib/commerce/store";
import { createCheckoutSession, StripeApiError } from "@/lib/commerce/stripe";
import { checkRateLimit, checkoutRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Dashboard label for this checkout flow (Stripe `integration_identifier`). */
const INTEGRATION_IDENTIFIER = "heypsych-blueprint-qzvkmwrt";

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const status = getCommerceStatus();
  if (!status.enabled) {
    return json({ error: "Checkout isn't open yet.", reason: "commerce-disabled" }, 503);
  }

  // Same-origin only: a third-party page cannot start checkouts in our name.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return json({ error: "Cross-site request refused" }, 403);
    } catch {
      return json({ error: "Cross-site request refused" }, 403);
    }
  }

  const limited = await checkRateLimit(request, checkoutRateLimit);
  if (limited) return limited;

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > BLUEPRINT_INPUT_MAX_BYTES) return json({ error: "Your practice is too large to send." }, 413);
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > BLUEPRINT_INPUT_MAX_BYTES) {
    return json({ error: "Your practice is too large to send." }, 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Request body must be JSON." }, 400);
  }
  const parsed = BlueprintInputZ.safeParse(body);
  if (!parsed.success) {
    const paths = parsed.error.issues.slice(0, 5).map((i) => i.path.join(".") || "(root)");
    return json({ error: "Your saved practice couldn't be read. Reload Practice Architect and try again.", fields: paths }, 400);
  }
  const { project } = parsed.data;
  if (!project.onboardingComplete || (project.assignments.length === 0 && !project.economics)) {
    return json({ error: "Describe your practice and choose at least one tool, or set up its economics, before buying the Blueprint." }, 400);
  }

  const price = oneTimePrice(BLUEPRINT_PRODUCT);
  let order;
  try {
    order = await createPendingOrder({
      productId: BLUEPRINT_PRODUCT.id,
      amountCents: price.amountCents,
      currency: price.currency,
      inputSnapshot: parsed.data,
    });
  } catch (error) {
    console.error("[commerce] could not create order:", error instanceof Error ? error.message : error);
    return json({ error: "Checkout couldn't start. Nothing was charged; please try again in a moment." }, 503);
  }

  try {
    const session = await createCheckoutSession(
      {
        mode: "payment",
        line_items: [
          {
            price_data: {
              currency: price.currency,
              unit_amount: price.amountCents,
              product_data: { name: BLUEPRINT_PRODUCT.name, description: BLUEPRINT_PRODUCT.description },
            },
            quantity: 1,
          },
        ],
        client_reference_id: order.id,
        metadata: { order_id: order.id, product_id: BLUEPRINT_PRODUCT.id },
        payment_intent_data: { metadata: { order_id: order.id, product_id: BLUEPRINT_PRODUCT.id } },
        customer_creation: "if_required",
        submit_type: "pay",
        success_url: thanksUrl(order.id),
        cancel_url: `${siteUrl()}/architect?blueprint=cancelled`,
        integration_identifier: INTEGRATION_IDENTIFIER,
      },
      `checkout:${order.id}`
    );
    if (!session.url) throw new StripeApiError("Stripe returned no checkout URL", 502);
    await attachCheckoutSession(order.id, session.id);
    return json({ url: session.url, orderId: order.id, token: accessToken(order.id) });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[commerce] checkout could not start:", message);
    await markFailed(order.id, `Checkout could not start: ${message}`).catch(() => {});
    return json({ error: "Checkout couldn't start. Nothing was charged; please try again in a moment." }, 502);
  }
}
