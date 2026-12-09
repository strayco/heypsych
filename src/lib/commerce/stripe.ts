/**
 * Minimal Stripe REST client and webhook signature verification.
 *
 * Server only. Uses fetch against the documented REST API (no SDK): two
 * calls (create and retrieve a Checkout Session) and signature checks are
 * all HeyPsych needs, and a small, auditable surface is easier to test.
 *
 * - API version is pinned so response shapes do not shift under us.
 * - The base URL can point at the local mock (scripts/dev/stripe-mock.mjs)
 *   only outside production, so a misconfigured environment can never send
 *   a live key anywhere but api.stripe.com.
 * - Never pass `payment_method_types`: dynamic payment methods are managed in
 *   the Stripe Dashboard.
 */

import { createHmac, timingSafeEqual } from "crypto";

export const STRIPE_API_VERSION = "2026-11-18.endive";
const DEFAULT_BASE = "https://api.stripe.com";
const TIMEOUT_MS = 10_000;

export class StripeApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly type?: string,
    readonly code?: string
  ) {
    super(message);
    this.name = "StripeApiError";
  }
}

export function stripeApiBase(env: Record<string, string | undefined> = process.env): string {
  if (env.NODE_ENV !== "production" && env.STRIPE_API_BASE) {
    return env.STRIPE_API_BASE.replace(/\/+$/, "");
  }
  return DEFAULT_BASE;
}

// ============================================================================
// FORM ENCODING (Stripe bracket syntax)
// ============================================================================

function encodeInto(pairs: string[], prefix: string, value: unknown): void {
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    value.forEach((item, i) => encodeInto(pairs, `${prefix}[${i}]`, item));
    return;
  }
  if (typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      encodeInto(pairs, prefix ? `${prefix}[${k}]` : k, v);
    }
    return;
  }
  pairs.push(`${encodeURIComponent(prefix)}=${encodeURIComponent(String(value))}`);
}

/** `{ a: { b: [ { c: 1 } ] } }` → `a[b][0][c]=1` (keys percent-encoded). */
export function encodeForm(params: Record<string, unknown>): string {
  const pairs: string[] = [];
  encodeInto(pairs, "", params);
  return pairs.join("&");
}

// ============================================================================
// REQUESTS
// ============================================================================

async function stripeRequest<T>(
  method: "GET" | "POST",
  path: string,
  params?: Record<string, unknown>,
  idempotencyKey?: string
): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new StripeApiError("Stripe is not configured", 0, "configuration_error");

  const headers: Record<string, string> = {
    Authorization: `Bearer ${key}`,
    "Stripe-Version": STRIPE_API_VERSION,
  };
  let body: string | undefined;
  if (method === "POST") {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = encodeForm(params ?? {});
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  }

  let response: Response;
  try {
    response = await fetch(`${stripeApiBase()}${path}`, {
      method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new StripeApiError(
      `Stripe request failed: ${error instanceof Error ? error.message : "network error"}`,
      0,
      "network_error"
    );
  }

  const text = await response.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // fall through with null
  }
  if (!response.ok) {
    const err = (json as { error?: { message?: string; type?: string; code?: string } } | null)?.error;
    throw new StripeApiError(err?.message ?? `Stripe returned ${response.status}`, response.status, err?.type, err?.code);
  }
  return json as T;
}

export interface CheckoutSession {
  id: string;
  object?: "checkout.session";
  url: string | null;
  status: "open" | "complete" | "expired" | null;
  payment_status: "paid" | "unpaid" | "no_payment_required";
  client_reference_id: string | null;
  metadata: Record<string, string> | null;
  amount_total: number | null;
  currency: string | null;
  payment_intent: string | { id: string } | null;
  customer_details?: { email?: string | null } | null;
  customer_email?: string | null;
  livemode?: boolean;
  /** "payment" for the Blueprint, "subscription" for Professional. */
  mode?: "payment" | "subscription" | "setup";
  customer?: string | { id: string } | null;
  subscription?: string | { id: string } | null;
}

const SESSION_ID = /^cs_[A-Za-z0-9_]{1,250}$/;

export function createCheckoutSession(
  params: Record<string, unknown>,
  idempotencyKey: string
): Promise<CheckoutSession> {
  return stripeRequest<CheckoutSession>("POST", "/v1/checkout/sessions", params, idempotencyKey);
}

export function retrieveCheckoutSession(id: string): Promise<CheckoutSession> {
  if (!SESSION_ID.test(id)) {
    return Promise.reject(new StripeApiError("Invalid Checkout Session id", 400, "invalid_request_error"));
  }
  return stripeRequest<CheckoutSession>("GET", `/v1/checkout/sessions/${id}`);
}

export interface BillingPortalSession {
  id: string;
  url: string;
}

/** A Stripe Billing Portal session where the customer manages or cancels. */
export function createBillingPortalSession(customer: string, returnUrl: string): Promise<BillingPortalSession> {
  if (!/^cus_[A-Za-z0-9_]{1,250}$/.test(customer)) {
    return Promise.reject(new StripeApiError("Invalid customer id", 400, "invalid_request_error"));
  }
  return stripeRequest<BillingPortalSession>("POST", "/v1/billing_portal/sessions", { customer, return_url: returnUrl });
}

export function paymentIntentId(session: Pick<CheckoutSession, "payment_intent">): string | null {
  const pi = session.payment_intent;
  if (!pi) return null;
  return typeof pi === "string" ? pi : pi.id ?? null;
}

// ============================================================================
// WEBHOOK SIGNATURES
// ============================================================================

export type SignatureResult = { ok: true; timestamp: number } | { ok: false; reason: string };

/**
 * Verify a `Stripe-Signature` header: `t=<unix>,v1=<hex>[,v1=<hex>…]`.
 * HMAC-SHA256 of `${t}.${rawBody}` with the endpoint secret, compared in
 * constant time against every v1 entry; rejects timestamps outside the
 * tolerance (replay protection).
 */
export function verifyStripeSignature(
  rawBody: string,
  header: string | null | undefined,
  secret: string,
  toleranceSec = 300,
  now: number = Math.floor(Date.now() / 1000)
): SignatureResult {
  if (!secret) return { ok: false, reason: "No webhook secret configured" };
  if (!header) return { ok: false, reason: "Missing Stripe-Signature header" };

  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of header.split(",")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k === "t" && /^\d+$/.test(v)) timestamp = Number(v);
    else if (k === "v1" && /^[0-9a-f]+$/i.test(v)) signatures.push(v.toLowerCase());
  }
  if (timestamp === null) return { ok: false, reason: "No timestamp in signature header" };
  if (signatures.length === 0) return { ok: false, reason: "No v1 signature in header" };
  if (Math.abs(now - timestamp) > toleranceSec) return { ok: false, reason: "Timestamp outside tolerance" };

  const expected = Buffer.from(
    createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex"),
    "utf8"
  );
  const match = signatures.some((sig) => {
    const candidate = Buffer.from(sig, "utf8");
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  });
  return match ? { ok: true, timestamp } : { ok: false, reason: "Signature mismatch" };
}

/** Build a valid `Stripe-Signature` header (tests and the local mock). */
export function signStripePayload(payload: string, secret: string, t: number = Math.floor(Date.now() / 1000)): string {
  const sig = createHmac("sha256", secret).update(`${t}.${payload}`, "utf8").digest("hex");
  return `t=${t},v1=${sig}`;
}
