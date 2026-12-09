/**
 * Commerce units: webhook signatures, form encoding, report-link keys,
 * product registry and checkout gating, schema/migration parity, email
 * escaping. No network, no database.
 */

import { readFileSync } from "fs";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import { encodeForm, signStripePayload, stripeApiBase, verifyStripeSignature } from "../stripe";
import { accessToken, reportUrl, verifyAccessToken } from "../access";
import {
  BLUEPRINT_PRODUCT,
  COMMERCIAL_PRODUCTS,
  TERMS_REQUIRE_FOUNDER_APPROVAL,
  getCommerceStatus,
  oneTimePrice,
  stripeKeyMode,
} from "../products";
import { COMMERCE_SCHEMA_SQL } from "../schema-sql";
import { composeAccessEmail, emailConfigured } from "../email";

const SECRET = "whsec_test_secret_for_unit_tests";
const BODY = JSON.stringify({ id: "evt_1", type: "checkout.session.completed", data: { object: {} } });

describe("verifyStripeSignature", () => {
  const now = 1_800_000_000;

  it("accepts a correctly signed payload", () => {
    const header = signStripePayload(BODY, SECRET, now);
    expect(verifyStripeSignature(BODY, header, SECRET, 300, now)).toEqual({ ok: true, timestamp: now });
  });

  it("rejects the wrong secret", () => {
    const header = signStripePayload(BODY, "whsec_other", now);
    expect(verifyStripeSignature(BODY, header, SECRET, 300, now).ok).toBe(false);
  });

  it("rejects a tampered body", () => {
    const header = signStripePayload(BODY, SECRET, now);
    expect(verifyStripeSignature(BODY.replace("evt_1", "evt_2"), header, SECRET, 300, now).ok).toBe(false);
  });

  it("rejects a timestamp outside the tolerance (replay)", () => {
    const header = signStripePayload(BODY, SECRET, now - 301);
    expect(verifyStripeSignature(BODY, header, SECRET, 300, now)).toEqual({ ok: false, reason: "Timestamp outside tolerance" });
  });

  it("accepts when any of several v1 signatures matches (secret rolling)", () => {
    const good = signStripePayload(BODY, SECRET, now).split(",")[1];
    const header = `t=${now},v1=${"0".repeat(64)},${good},v0=ignored`;
    expect(verifyStripeSignature(BODY, header, SECRET, 300, now).ok).toBe(true);
  });

  it("rejects a missing or malformed header and a missing secret", () => {
    expect(verifyStripeSignature(BODY, null, SECRET, 300, now).ok).toBe(false);
    expect(verifyStripeSignature(BODY, "v1=abc", SECRET, 300, now).ok).toBe(false);
    expect(verifyStripeSignature(BODY, `t=${now}`, SECRET, 300, now).ok).toBe(false);
    expect(verifyStripeSignature(BODY, signStripePayload(BODY, SECRET, now), "", 300, now).ok).toBe(false);
  });
});

describe("encodeForm", () => {
  it("encodes nested objects and arrays with Stripe bracket syntax", () => {
    const encoded = encodeForm({
      mode: "payment",
      line_items: [{ price_data: { currency: "usd", unit_amount: 4900, product_data: { name: "A & B" } }, quantity: 1 }],
      metadata: { order_id: "x" },
      skipped: undefined,
      nothing: null,
    });
    expect(encoded.split("&").map(decodeURIComponent)).toEqual([
      "mode=payment",
      "line_items[0][price_data][currency]=usd",
      "line_items[0][price_data][unit_amount]=4900",
      "line_items[0][price_data][product_data][name]=A & B",
      "line_items[0][quantity]=1",
      "metadata[order_id]=x",
    ]);
    expect(encoded).toContain("A%20%26%20B");
  });
});

describe("stripeApiBase", () => {
  it("honours STRIPE_API_BASE outside production only", () => {
    expect(stripeApiBase({ NODE_ENV: "development", STRIPE_API_BASE: "http://localhost:12111/" })).toBe("http://localhost:12111");
    expect(stripeApiBase({ NODE_ENV: "production", STRIPE_API_BASE: "http://evil.example" })).toBe("https://api.stripe.com");
  });
});

describe("report link keys", () => {
  const original = process.env.COMMERCE_LINK_SECRET;
  afterEach(() => {
    process.env.COMMERCE_LINK_SECRET = original;
  });
  const id = "6f1f3c1e-2a4b-4c5d-8e9f-0a1b2c3d4e5f";

  it("verifies its own key, rejects others, and changes with the secret", () => {
    process.env.COMMERCE_LINK_SECRET = "a".repeat(40);
    const token = accessToken(id);
    expect(verifyAccessToken(id, token)).toBe(true);
    expect(verifyAccessToken("00000000-0000-4000-8000-000000000000", token)).toBe(false);
    expect(verifyAccessToken(id, token.slice(0, -1))).toBe(false);
    expect(verifyAccessToken(id, undefined)).toBe(false);
    expect(reportUrl(id)).toContain(`/blueprint/r/${id}?key=`);
    process.env.COMMERCE_LINK_SECRET = "b".repeat(40);
    expect(verifyAccessToken(id, token)).toBe(false);
  });

  it("fails closed without a long enough secret", () => {
    process.env.COMMERCE_LINK_SECRET = "short";
    expect(() => accessToken(id)).toThrow();
    expect(verifyAccessToken(id, "anything")).toBe(false);
  });
});

describe("product registry and checkout gating", () => {
  const ready = {
    COMMERCE_ENABLED: "true",
    STRIPE_SECRET_KEY: "rk_test_abc",
    STRIPE_WEBHOOK_SECRET: "whsec_abc",
    COMMERCE_LINK_SECRET: "x".repeat(32),
    DATABASE_URL: "postgres://localhost/db",
  };

  it("sells the Blueprint at $49 once, and nothing else yet", () => {
    expect(oneTimePrice(BLUEPRINT_PRODUCT)).toEqual({ amountCents: 4900, currency: "usd" });
    expect(BLUEPRINT_PRODUCT.entitlementKey).toBe("blueprint.report");
    const available = Object.values(COMMERCIAL_PRODUCTS).filter((p) => p.available).map((p) => p.id);
    expect(available).toEqual(["practice-launch-blueprint"]);
    for (const p of Object.values(COMMERCIAL_PRODUCTS)) {
      if (!p.available) expect(p.unavailableReason).toBeTruthy();
    }
    expect(TERMS_REQUIRE_FOUNDER_APPROVAL).toBe(true);
  });

  it("is off unless explicitly enabled and fully configured", () => {
    expect(getCommerceStatus({ ...ready, COMMERCE_ENABLED: undefined }).enabled).toBe(false);
    expect(getCommerceStatus({ ...ready, STRIPE_WEBHOOK_SECRET: undefined }).enabled).toBe(false);
    expect(getCommerceStatus({ ...ready, COMMERCE_LINK_SECRET: "short" }).enabled).toBe(false);
    expect(getCommerceStatus({ ...ready, STRIPE_SECRET_KEY: "pk_test_publishable" }).enabled).toBe(false);
    expect(getCommerceStatus({ ...ready, DATABASE_URL: undefined }).enabled).toBe(false);
    expect(getCommerceStatus(ready)).toEqual({ enabled: true, mode: "test" });
  });

  it("refuses live keys unless live mode is explicitly allowed", () => {
    const live = { ...ready, STRIPE_SECRET_KEY: "sk_live_abc" };
    const refused = getCommerceStatus(live);
    expect(refused.enabled).toBe(false);
    expect(refused.mode).toBe("live");
    expect(refused.reason).not.toContain("sk_live_abc");
    expect(getCommerceStatus({ ...live, COMMERCE_ALLOW_LIVE: "true" })).toEqual({ enabled: true, mode: "live" });
  });

  it("classifies key modes", () => {
    expect(stripeKeyMode("sk_test_1")).toBe("test");
    expect(stripeKeyMode("rk_live_1")).toBe("live");
    expect(stripeKeyMode("whatever")).toBeNull();
  });
});

describe("schema", () => {
  it("the migration and the bootstrap SQL are identical", () => {
    const migration = readFileSync(path.join(process.cwd(), "supabase/migrations/048_commerce.sql"), "utf8");
    const body = migration.split("begin;")[1].split("commit;")[0];
    const norm = (s: string) => s.replace(/\s+/g, " ").trim();
    expect(norm(body)).toBe(norm(COMMERCE_SCHEMA_SQL));
  });

  it("keeps every commerce table private (RLS on, no policies)", () => {
    for (const t of ["hp_orders", "hp_stripe_events", "hp_entitlements", "hp_reports", "hp_refunded_payments"]) {
      expect(COMMERCE_SCHEMA_SQL).toContain(`alter table public.${t} enable row level security`);
    }
    expect(COMMERCE_SCHEMA_SQL).not.toMatch(/create policy/i);
  });
});

describe("email", () => {
  it("never sends under test", () => {
    expect(emailConfigured({ VITEST: "true", RESEND_API_KEY: "re_x", COMMERCE_FROM_EMAIL: "a@b.c" })).toBe(false);
    expect(emailConfigured({ RESEND_API_KEY: "re_x" })).toBe(false);
    expect(emailConfigured({ RESEND_API_KEY: "re_x", COMMERCE_FROM_EMAIL: "a@b.c" })).toBe(true);
  });

  it("escapes practice names", () => {
    const { html, text } = composeAccessEmail("purchase", [
      { url: "https://heypsych.com/blueprint/r/x?key=y", practiceName: "<script>x</script>", purchasedAt: "2026-12-08T00:00:00Z" },
    ]);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(text).toContain("https://heypsych.com/blueprint/r/x?key=y");
  });
});
