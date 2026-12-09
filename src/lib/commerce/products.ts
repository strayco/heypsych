/**
 * Commercial product registry.
 *
 * Every paid offering is defined here once: what the customer gets, what it
 * costs, which entitlement it grants and how it is delivered. Checkout,
 * fulfillment, the admin panel and public pricing copy all read this file,
 * so a price can never be stated one way on the page and charged another.
 *
 * An offering is `available` only when its promised value is operational.
 * Subscriptions stay listed (so the roadmap is honest) but cannot be bought.
 */

export type CommercialProductId =
  | "practice-launch-blueprint"
  | "heypsych-professional"
  | "heypsych-practice";

export interface CommercialPrice {
  amountCents: number;
  currency: "usd";
  /** Absent for one-time purchases. */
  interval?: "month" | "year";
}

export interface CommercialProduct {
  id: CommercialProductId;
  name: string;
  description: string;
  kind: "one-time" | "subscription";
  prices: CommercialPrice[];
  /** Stable entitlement identifier granted on payment. */
  entitlementKey: string;
  delivery: string;
  terms: string;
  available: boolean;
  unavailableReason?: string;
}

/**
 * Refund and access terms shown at checkout.
 *
 * DRAFT — requires founder approval before live activation (commercial
 * policy is the founder's decision, not the code's). See
 * `TERMS_REQUIRE_FOUNDER_APPROVAL`.
 */
export const BLUEPRINT_TERMS =
  "Full refund within 14 days if it isn't useful: email hello@heypsych.com.";

/** True until the founder approves the refund and access terms above. */
export const TERMS_REQUIRE_FOUNDER_APPROVAL = true;

export const BLUEPRINT_PRODUCT: CommercialProduct = {
  id: "practice-launch-blueprint",
  name: "Practice Launch Blueprint",
  description:
    "Your practice's technology plan, financial model, break-even, startup capital, sensitivities and implementation sequence in one report.",
  kind: "one-time",
  prices: [{ amountCents: 4900, currency: "usd" }],
  entitlementKey: "blueprint.report",
  delivery: "web report + printable PDF via browser",
  terms: BLUEPRINT_TERMS,
  available: true,
};

export const COMMERCIAL_PRODUCTS: Record<CommercialProductId, CommercialProduct> = {
  "practice-launch-blueprint": BLUEPRINT_PRODUCT,
  "heypsych-professional": {
    id: "heypsych-professional",
    name: "HeyPsych Professional",
    description: "Persistent practice intelligence across devices, saved scenarios and monitored price changes.",
    kind: "subscription",
    prices: [
      { amountCents: 3900, currency: "usd", interval: "month" },
      { amountCents: 39000, currency: "usd", interval: "year" },
    ],
    entitlementKey: "professional.workspace",
    delivery: "signed-in workspace",
    terms: "Not yet offered.",
    available: false,
    unavailableReason:
      "Not offered yet: sales stay off until the founder approves the offer and terms and HeyPsych's own Stripe account is configured.",
  },
  "heypsych-practice": {
    id: "heypsych-practice",
    name: "HeyPsych Practice",
    description: "Organization workspace for group practices.",
    kind: "subscription",
    prices: [{ amountCents: 14900, currency: "usd", interval: "month" }],
    entitlementKey: "practice.organization",
    delivery: "organization workspace",
    terms: "Not yet offered.",
    available: false,
    unavailableReason:
      "Not offered yet: organizations, seats and shared workspaces do not exist.",
  },
};

export function getCommercialProduct(id: string): CommercialProduct | null {
  return (COMMERCIAL_PRODUCTS as Record<string, CommercialProduct>)[id] ?? null;
}

export const PROFESSIONAL_PRODUCT = COMMERCIAL_PRODUCTS["heypsych-professional"];

export function subscriptionPrice(product: CommercialProduct, interval: "month" | "year"): CommercialPrice {
  const price = product.prices.find((p) => p.interval === interval);
  if (!price) throw new Error(`${product.id} has no ${interval} price`);
  return price;
}

export function oneTimePrice(product: CommercialProduct): CommercialPrice {
  const price = product.prices.find((p) => !p.interval);
  if (!price) throw new Error(`${product.id} has no one-time price`);
  return price;
}

// ============================================================================
// STATUS (kill switch + configuration)
// ============================================================================

export interface CommerceStatus {
  enabled: boolean;
  mode: "test" | "live" | null;
  /** Why checkout is off. Never contains a secret. */
  reason?: string;
}

type Env = Record<string, string | undefined>;

export function stripeKeyMode(key: string | undefined): "test" | "live" | null {
  if (!key) return null;
  if (/^(sk|rk)_test_/.test(key)) return "test";
  if (/^(sk|rk)_live_/.test(key)) return "live";
  return null;
}

/**
 * Whether checkout may run. Off unless explicitly enabled and fully
 * configured; live keys are refused unless live mode is explicitly allowed.
 */
export function getCommerceStatus(env: Env = process.env): CommerceStatus {
  const mode = stripeKeyMode(env.STRIPE_SECRET_KEY);
  if (env.COMMERCE_ENABLED !== "true") {
    return { enabled: false, mode, reason: "Checkout is switched off (COMMERCE_ENABLED is not \"true\")." };
  }
  if (!env.STRIPE_SECRET_KEY) return { enabled: false, mode, reason: "STRIPE_SECRET_KEY is not set." };
  if (mode === null) return { enabled: false, mode, reason: "STRIPE_SECRET_KEY is not a recognised Stripe key." };
  if (!env.STRIPE_WEBHOOK_SECRET) return { enabled: false, mode, reason: "STRIPE_WEBHOOK_SECRET is not set." };
  if (!env.COMMERCE_LINK_SECRET || env.COMMERCE_LINK_SECRET.length < 32) {
    return { enabled: false, mode, reason: "COMMERCE_LINK_SECRET must be at least 32 characters." };
  }
  if (mode === "live" && env.COMMERCE_ALLOW_LIVE !== "true") {
    return { enabled: false, mode, reason: "Live Stripe keys are refused until COMMERCE_ALLOW_LIVE is \"true\"." };
  }
  if (!(env.SUPABASE_DB_URL || env.DATABASE_URL)) {
    return { enabled: false, mode, reason: "No database is configured for orders." };
  }
  return { enabled: true, mode };
}

/**
 * Whether Professional subscriptions may be sold. Off unless checkout is
 * enabled and configured, COMMERCE_SUBSCRIPTIONS_ENABLED is "true", and the
 * registry marks the product available (a deliberate code change).
 */
export function getSubscriptionStatus(env: Env = process.env, product: CommercialProduct = PROFESSIONAL_PRODUCT): CommerceStatus {
  const base = getCommerceStatus(env);
  if (!base.enabled) return base;
  if (env.COMMERCE_SUBSCRIPTIONS_ENABLED !== "true") {
    return { enabled: false, mode: base.mode, reason: "Subscriptions are switched off (COMMERCE_SUBSCRIPTIONS_ENABLED is not \"true\")." };
  }
  if (!product.available) return { enabled: false, mode: base.mode, reason: product.unavailableReason ?? "Not offered yet." };
  return base;
}

