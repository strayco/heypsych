/**
 * POST /api/stripe/webhook — Stripe events for HeyPsych commerce.
 *
 * Reads the raw body, verifies the Stripe-Signature header against
 * STRIPE_WEBHOOK_SECRET (400 if it fails), then hands the event to
 * handleStripeEvent. Database errors return 500 so Stripe retries. Runs even
 * when checkout is switched off, so refunds and late payments still apply.
 *
 * Subscribe the endpoint to: checkout.session.completed,
 * checkout.session.async_payment_succeeded, checkout.session.async_payment_failed,
 * checkout.session.expired, charge.refunded, customer.subscription.created,
 * customer.subscription.updated, customer.subscription.deleted, invoice.paid,
 * invoice.payment_failed.
 */

import { NextRequest, NextResponse } from "next/server";
import { verifyStripeSignature } from "@/lib/commerce/stripe";
import { handleStripeEvent, isStripeEvent } from "@/lib/commerce/webhook";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY = 1_000_000;

export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });

  const raw = await request.text();
  if (raw.length > MAX_BODY) return NextResponse.json({ error: "Payload too large" }, { status: 413 });

  const verified = verifyStripeSignature(raw, request.headers.get("stripe-signature"), secret);
  if (!verified.ok) return NextResponse.json({ error: "Invalid signature" }, { status: 400 });

  let event: unknown;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!isStripeEvent(event)) return NextResponse.json({ error: "Not a Stripe event" }, { status: 400 });

  try {
    const result = await handleStripeEvent(event);
    return NextResponse.json({ received: true, ...(result.status === "duplicate" ? { duplicate: true } : {}) });
  } catch (error) {
    console.error("[commerce] webhook failed; Stripe will retry:", event.id, error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Temporary failure" }, { status: 500 });
  }
}
