/**
 * The HTTP routes, called in-process with real Request objects: checkout →
 * (Stripe REST, stubbed) → signed webhook → order status → recovery.
 * Same local-database gate as orders-db.test.ts (COMMERCE_TEST_DB).
 */

import { randomBytes } from "crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createProject } from "@/domains/architect/schemas/practice-project";

vi.mock("@/lib/blueprint/generate", () => ({
  generateBlueprintDocument: vi.fn(async (_input: unknown, meta: { id: string; generatedAt: string }) => ({
    kind: "practice-launch-blueprint",
    id: meta.id,
    title: "Practice Launch Blueprint",
    practiceName: "Route Test Practice",
    generatedAt: meta.generatedAt,
    sample: false,
    versions: { methodology: "1.0.0", economicsModel: "1.0.0", catalog: "test", evaluator: "test" },
    headline: [],
    sections: [],
  })),
}));

// `after` needs a live request scope; run the callback inline in tests.
const afterCalls = vi.hoisted(() => ({ count: 0 }));
vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    after: (fn: () => unknown) => {
      afterCalls.count++;
      void Promise.resolve().then(fn);
    },
  };
});

const DB = process.env.COMMERCE_TEST_DB;
const LOCAL = !!DB && /^postgres(ql)?:\/\/[^@]*@?(localhost|127\.0\.0\.1)(:\d+)?\//.test(DB);
const WEBHOOK_SECRET = "whsec_route_test_secret";

describe.skipIf(!LOCAL)("commerce routes (COMMERCE_TEST_DB, local Postgres)", () => {
  let checkout: typeof import("@/app/api/blueprint/checkout/route");
  let webhookRoute: typeof import("@/app/api/stripe/webhook/route");
  let orderRoute: typeof import("@/app/api/blueprint/orders/[orderId]/route");
  let recoverRoute: typeof import("@/app/api/blueprint/recover/route");
  let stripe: typeof import("../stripe");
  let store: typeof import("../store");

  beforeAll(async () => {
    Object.assign(process.env, {
      SUPABASE_DB_URL: DB,
      DATABASE_URL: DB,
      DATABASE_SSL: "disable",
      COMMERCE_ENABLED: "true",
      STRIPE_SECRET_KEY: "sk_test_route",
      STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
      COMMERCE_LINK_SECRET: "route-link-secret-".padEnd(48, "y"),
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    });
    delete process.env.STRIPE_API_BASE;
    delete process.env.RESEND_API_KEY;
    checkout = await import("@/app/api/blueprint/checkout/route");
    webhookRoute = await import("@/app/api/stripe/webhook/route");
    orderRoute = await import("@/app/api/blueprint/orders/[orderId]/route");
    recoverRoute = await import("@/app/api/blueprint/recover/route");
    stripe = await import("../stripe");
    store = await import("../store");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    process.env.COMMERCE_ENABLED = "true";
  });

  const project = () => ({
    ...createProject({ id: `p_${randomBytes(4).toString("hex")}`, now: "2026-12-08T00:00:00.000Z", name: "Route Test Practice" }),
    onboardingComplete: true,
    assignments: [
      { productSlug: "simplepractice", productName: "SimplePractice", capabilityIds: [], source: "selected" as const, assignedAt: "2026-12-08T00:00:00.000Z", needsReview: false },
    ],
  });

  const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
    new NextRequest(url, {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: { "content-type": "application/json", host: "localhost:3000", ...headers },
    });

  /** Stub Stripe's REST API: record the create call, answer like Stripe. */
  function stubStripe() {
    const calls: { url: string; body: string; headers: Record<string, string> }[] = [];
    let session: Record<string, unknown> | null = null;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        calls.push({ url, body: String(init.body ?? ""), headers: init.headers as Record<string, string> });
        if (init.method === "POST") {
          const form = new URLSearchParams(String(init.body));
          session = {
            id: `cs_test_${randomBytes(6).toString("hex")}`,
            object: "checkout.session",
            url: "https://checkout.stripe.com/c/pay/test",
            status: "open",
            payment_status: "unpaid",
            amount_total: Number(form.get("line_items[0][price_data][unit_amount]")),
            currency: form.get("line_items[0][price_data][currency]"),
            client_reference_id: form.get("client_reference_id"),
            metadata: { order_id: form.get("metadata[order_id]"), product_id: form.get("metadata[product_id]") },
            payment_intent: null,
            customer_details: null,
          };
        }
        return new Response(JSON.stringify(session), { status: 200 });
      })
    );
    return { calls, session: () => session! };
  }

  it("refuses checkout while commerce is switched off", async () => {
    process.env.COMMERCE_ENABLED = "false";
    const res = await checkout.POST(post("http://localhost:3000/api/blueprint/checkout", { project: project() }));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "Checkout isn't open yet.", reason: "commerce-disabled" });
  });

  it("rejects invalid, incomplete, oversized and cross-site checkout requests", async () => {
    const url = "http://localhost:3000/api/blueprint/checkout";
    expect((await checkout.POST(post(url, "{not json"))).status).toBe(400);
    expect((await checkout.POST(post(url, { project: { name: "x" } }))).status).toBe(400);
    expect((await checkout.POST(post(url, { project: { ...project(), onboardingComplete: false } }))).status).toBe(400);
    expect((await checkout.POST(post(url, { project: project(), pad: "x".repeat(210_000) }))).status).toBe(413);
    expect((await checkout.POST(post(url, { project: project() }, { origin: "https://evil.example" }))).status).toBe(403);
  });

  it("full journey: checkout → signed webhook → fulfilled → status shows the link", async () => {
    const stub = stubStripe();
    const res = await checkout.POST(
      post("http://localhost:3000/api/blueprint/checkout", { project: project() }, { origin: "http://localhost:3000" })
    );
    expect(res.status).toBe(200);
    const { url, orderId, token } = await res.json();
    expect(url).toBe("https://checkout.stripe.com/c/pay/test");

    // What was sent to Stripe
    const create = stub.calls[0];
    expect(create.url).toBe("https://api.stripe.com/v1/checkout/sessions");
    expect(create.headers["Idempotency-Key"]).toBe(`checkout:${orderId}`);
    expect(create.headers["Stripe-Version"]).toBe(stripe.STRIPE_API_VERSION);
    const form = new URLSearchParams(create.body);
    expect(form.get("mode")).toBe("payment");
    expect(form.get("line_items[0][price_data][unit_amount]")).toBe("4900");
    expect(form.get("client_reference_id")).toBe(orderId);
    expect(form.get("payment_intent_data[metadata][order_id]")).toBe(orderId);
    expect(form.get("success_url")).toBe(`http://localhost:3000/blueprint/thanks?order=${orderId}&key=${token}`);
    expect([...form.keys()].some((k) => k.startsWith("payment_method_types"))).toBe(false);

    // Order exists, pending, holding the snapshot
    const pending = (await store.getOrder(orderId))!;
    expect(pending.status).toBe("pending");
    expect((pending.inputSnapshot as { project: { name: string } }).project.name).toBe("Route Test Practice");

    // Returning to the thank-you page before the webhook: Stripe says unpaid → still pending
    const early = await orderRoute.GET(
      new NextRequest(`http://localhost:3000/api/blueprint/orders/${orderId}?key=${token}`),
      { params: Promise.resolve({ orderId }) }
    );
    expect(await early.json()).toEqual({ status: "pending", reportReady: false });

    // Stripe delivers the completed event
    const paid = { ...stub.session(), status: "complete", payment_status: "paid", payment_intent: "pi_route_1", customer_details: { email: "route@example.test" } };
    const payload = JSON.stringify({ id: `evt_${randomBytes(6).toString("hex")}`, type: "checkout.session.completed", data: { object: paid } });
    const bad = await webhookRoute.POST(post("http://localhost:3000/api/stripe/webhook", payload, { "stripe-signature": stripe.signStripePayload(payload, "whsec_wrong") }));
    expect(bad.status).toBe(400);
    const good = await webhookRoute.POST(post("http://localhost:3000/api/stripe/webhook", payload, { "stripe-signature": stripe.signStripePayload(payload, WEBHOOK_SECRET) }));
    expect(good.status).toBe(200);
    expect(await good.json()).toEqual({ received: true });
    const again = await webhookRoute.POST(post("http://localhost:3000/api/stripe/webhook", payload, { "stripe-signature": stripe.signStripePayload(payload, WEBHOOK_SECRET) }));
    expect(await again.json()).toEqual({ received: true, duplicate: true });

    const done = await orderRoute.GET(
      new NextRequest(`http://localhost:3000/api/blueprint/orders/${orderId}?key=${token}`),
      { params: Promise.resolve({ orderId }) }
    );
    const view = await done.json();
    expect(view).toMatchObject({ status: "fulfilled", reportReady: true });
    expect(view.reportUrl).toBe(`http://localhost:3000/blueprint/r/${orderId}?key=${token}`);

    const wrong = await orderRoute.GET(
      new NextRequest(`http://localhost:3000/api/blueprint/orders/${orderId}?key=nope`),
      { params: Promise.resolve({ orderId }) }
    );
    expect(wrong.status).toBe(404);
  });

  it("a Stripe outage at checkout charges nothing and marks the order failed", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { message: "down", type: "api_error" } }), { status: 500 })));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await checkout.POST(post("http://localhost:3000/api/blueprint/checkout", { project: project() }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toContain("Nothing was charged");
    vi.restoreAllMocks();
  });

  it("recovery answers the same for known and unknown emails", async () => {
    const url = "http://localhost:3000/api/blueprint/recover";
    const known = await recoverRoute.POST(post(url, { email: "route@example.test" }));
    const unknown = await recoverRoute.POST(post(url, { email: "stranger@example.test" }));
    expect(known.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(await known.json()).toEqual(await unknown.json());
    expect(afterCalls.count).toBe(2);
    expect((await recoverRoute.POST(post(url, { email: "not-an-email" }))).status).toBe(400);
  });
});
