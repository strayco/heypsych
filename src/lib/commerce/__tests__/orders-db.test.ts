/**
 * Commerce against a real Postgres: the order lifecycle driven by signed
 * Stripe events, exactly as the webhook route would deliver them.
 *
 * Runs only with COMMERCE_TEST_DB pointing at a LOCAL database, e.g.
 *   createdb heypsych_commerce_test
 *   COMMERCE_TEST_DB=postgres://localhost/heypsych_commerce_test \
 *     npx vitest run src/lib/commerce
 * It drops and recreates the commerce tables in that database.
 */

import { randomBytes } from "crypto";
import { Client } from "pg";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createProject } from "@/domains/architect/schemas/practice-project";

const gen = vi.hoisted(() => ({ fail: false, calls: 0 }));
vi.mock("@/lib/blueprint/generate", () => ({
  generateBlueprintDocument: vi.fn(async (input: { project: { name: string } }, meta: { id: string; generatedAt: string }) => {
    gen.calls++;
    if (gen.fail) throw new Error("generator unavailable");
    return {
      kind: "practice-launch-blueprint",
      id: meta.id,
      title: "Practice Launch Blueprint",
      practiceName: input.project.name,
      generatedAt: meta.generatedAt,
      sample: false,
      versions: { methodology: "1.0.0", economicsModel: "1.0.0", catalog: "test", evaluator: "test" },
      headline: [],
      sections: [],
    };
  }),
}));

const DB = process.env.COMMERCE_TEST_DB;
const LOCAL = !!DB && /^postgres(ql)?:\/\/[^@]*@?(localhost|127\.0\.0\.1)(:\d+)?\//.test(DB);

describe.skipIf(!LOCAL)("commerce lifecycle (COMMERCE_TEST_DB, local Postgres)", () => {
  // Loaded after the environment points at the local database.
  let store: typeof import("../store");
  let webhook: typeof import("../webhook");
  let reports: typeof import("../reports");
  let access: typeof import("../access");

  beforeAll(async () => {
    process.env.SUPABASE_DB_URL = DB; // db-pool prefers this; never the real one here
    process.env.DATABASE_URL = DB;
    process.env.DATABASE_SSL = "disable";
    process.env.COMMERCE_LINK_SECRET = "test-link-secret-".padEnd(48, "x");
    delete process.env.RESEND_API_KEY;

    const client = new Client({ connectionString: DB });
    await client.connect();
    await client.query(
      "drop table if exists public.hp_reports, public.hp_entitlements, public.hp_stripe_events, public.hp_refunded_payments, public.hp_orders cascade"
    );
    await client.end();

    store = await import("../store");
    webhook = await import("../webhook");
    reports = await import("../reports");
    access = await import("../access");
  });

  beforeEach(() => {
    gen.fail = false;
    gen.calls = 0;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.STRIPE_SECRET_KEY;
  });

  const rand = () => randomBytes(8).toString("hex");

  async function newOrder(name = "Maple Street Counseling") {
    const project = { ...createProject({ id: `p_${rand()}`, now: "2026-12-08T00:00:00.000Z", name }), onboardingComplete: true };
    const order = await store.createPendingOrder({
      productId: "practice-launch-blueprint",
      amountCents: 4900,
      currency: "usd",
      inputSnapshot: { project },
    });
    const sessionId = `cs_test_${rand()}`;
    await store.attachCheckoutSession(order.id, sessionId);
    return { order, sessionId };
  }

  function sessionEvent(
    type: string,
    orderId: string,
    sessionId: string,
    overrides: Record<string, unknown> = {}
  ): import("../webhook").StripeEvent {
    return {
      id: `evt_${rand()}`,
      type,
      data: {
        object: {
          id: sessionId,
          object: "checkout.session",
          status: "complete",
          payment_status: "paid",
          amount_total: 4900,
          currency: "usd",
          client_reference_id: orderId,
          metadata: { order_id: orderId, product_id: "practice-launch-blueprint" },
          payment_intent: `pi_${rand()}`,
          customer_details: { email: "Buyer@Example.test" },
          ...overrides,
        },
      },
    };
  }

  function refundEvent(paymentIntent: string, metadata: Record<string, string> = {}): import("../webhook").StripeEvent {
    return {
      id: `evt_${rand()}`,
      type: "charge.refunded",
      data: { object: { id: `ch_${rand()}`, object: "charge", amount: 4900, amount_refunded: 4900, refunded: true, payment_intent: paymentIntent, metadata } },
    };
  }

  it("completion: grants the entitlement, stores the report, marks fulfilled", async () => {
    const { order, sessionId } = await newOrder();
    const result = await webhook.handleStripeEvent(sessionEvent("checkout.session.completed", order.id, sessionId));
    expect(result).toMatchObject({ status: "processed" });

    const after = (await store.getOrder(order.id))!;
    expect(after.status).toBe("fulfilled");
    expect(after.customerEmail).toBe("buyer@example.test");
    expect(after.paidAt).not.toBeNull();
    expect(await store.hasActiveEntitlement(order.id, "blueprint.report")).toBe(true);
    expect((await store.getReport(order.id))?.catalogVersion).toBe("test");

    const view = await reports.getOrderReport(order.id, access.accessToken(order.id));
    expect(view.ok).toBe(true);
    if (view.ok) expect(view.document.practiceName).toBe("Maple Street Counseling");
  });

  it("a duplicate delivery of the same event is a no-op", async () => {
    const { order, sessionId } = await newOrder();
    const event = sessionEvent("checkout.session.completed", order.id, sessionId);
    await webhook.handleStripeEvent(event);
    const calls = gen.calls;
    expect(await webhook.handleStripeEvent(event)).toEqual({ status: "duplicate" });
    expect(gen.calls).toBe(calls);
  });

  it("an event that failed part-way is reprocessed on retry", async () => {
    const { order, sessionId } = await newOrder();
    const event = sessionEvent("checkout.session.completed", order.id, sessionId);
    expect(await store.recordEventOnce(event.id, event.type)).toBe("new"); // first attempt crashed before finishing
    expect(await webhook.handleStripeEvent(event)).toMatchObject({ status: "processed" });
    expect((await store.getOrder(order.id))!.status).toBe("fulfilled");
  });

  it("refund delivered before completion: nothing is granted", async () => {
    const { order, sessionId } = await newOrder();
    const pi = `pi_${rand()}`;
    await webhook.handleStripeEvent(refundEvent(pi)); // order doesn't know its payment intent yet
    await webhook.handleStripeEvent(sessionEvent("checkout.session.completed", order.id, sessionId, { payment_intent: pi }));

    const after = (await store.getOrder(order.id))!;
    expect(after.status).toBe("refunded");
    expect(await store.hasActiveEntitlement(order.id, "blueprint.report")).toBe(false);
    expect(await store.getReport(order.id)).toBeNull();
    expect(await reports.getOrderReport(order.id, access.accessToken(order.id))).toEqual({ ok: false, reason: "refunded" });
  });

  it("refund after fulfillment revokes access", async () => {
    const { order, sessionId } = await newOrder();
    const pi = `pi_${rand()}`;
    await webhook.handleStripeEvent(sessionEvent("checkout.session.completed", order.id, sessionId, { payment_intent: pi }));
    await webhook.handleStripeEvent(refundEvent(pi));
    expect((await store.getOrder(order.id))!.status).toBe("refunded");
    expect(await store.hasActiveEntitlement(order.id, "blueprint.report")).toBe(false);
    expect(await reports.getOrderReport(order.id, access.accessToken(order.id))).toEqual({ ok: false, reason: "refunded" });
  });

  it("a partial refund keeps access", async () => {
    const { order, sessionId } = await newOrder();
    const pi = `pi_${rand()}`;
    await webhook.handleStripeEvent(sessionEvent("checkout.session.completed", order.id, sessionId, { payment_intent: pi }));
    const partial = refundEvent(pi);
    partial.data.object = { ...partial.data.object, refunded: false, amount_refunded: 1000 };
    await webhook.handleStripeEvent(partial);
    expect((await store.getOrder(order.id))!.status).toBe("fulfilled");
  });

  it("an expiry arriving after payment does not undo it", async () => {
    const { order, sessionId } = await newOrder();
    await webhook.handleStripeEvent(sessionEvent("checkout.session.completed", order.id, sessionId));
    await webhook.handleStripeEvent(sessionEvent("checkout.session.expired", order.id, sessionId, { status: "expired", payment_status: "unpaid" }));
    expect((await store.getOrder(order.id))!.status).toBe("fulfilled");
  });

  it("an unpaid session expiring marks the order expired", async () => {
    const { order, sessionId } = await newOrder();
    await webhook.handleStripeEvent(sessionEvent("checkout.session.expired", order.id, sessionId, { status: "expired", payment_status: "unpaid" }));
    expect((await store.getOrder(order.id))!.status).toBe("expired");
  });

  it("amount or currency mismatch: logged, nothing granted", async () => {
    const { order, sessionId } = await newOrder();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await webhook.handleStripeEvent(sessionEvent("checkout.session.completed", order.id, sessionId, { amount_total: 100 }));
    await webhook.handleStripeEvent(sessionEvent("checkout.session.completed", order.id, sessionId, { currency: "eur" }));
    await webhook.handleStripeEvent(sessionEvent("checkout.session.completed", order.id, `cs_test_${rand()}`));
    spy.mockRestore();
    expect((await store.getOrder(order.id))!.status).toBe("pending");
    expect(await store.hasActiveEntitlement(order.id, "blueprint.report")).toBe(false);
  });

  it("delayed payment methods: complete-but-unpaid waits; async success fulfills; async failure fails", async () => {
    const a = await newOrder();
    await webhook.handleStripeEvent(sessionEvent("checkout.session.completed", a.order.id, a.sessionId, { payment_status: "unpaid" }));
    expect((await store.getOrder(a.order.id))!.status).toBe("pending");
    await webhook.handleStripeEvent(sessionEvent("checkout.session.async_payment_succeeded", a.order.id, a.sessionId));
    expect((await store.getOrder(a.order.id))!.status).toBe("fulfilled");

    const b = await newOrder();
    await webhook.handleStripeEvent(sessionEvent("checkout.session.async_payment_failed", b.order.id, b.sessionId, { payment_status: "unpaid" }));
    expect((await store.getOrder(b.order.id))!.status).toBe("failed");
  });

  it("failed fulfillment stays paid and recovers when the report is opened", async () => {
    const { order, sessionId } = await newOrder();
    gen.fail = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    await webhook.handleStripeEvent(sessionEvent("checkout.session.completed", order.id, sessionId));
    const failed = (await store.getOrder(order.id))!;
    expect(failed.status).toBe("paid");
    expect(failed.fulfillmentAttempts).toBe(1);
    expect(failed.lastError).toContain("generator unavailable");
    expect(await store.hasActiveEntitlement(order.id, "blueprint.report")).toBe(true);

    gen.fail = false;
    const view = await reports.getOrderReport(order.id, access.accessToken(order.id));
    expect(view.ok).toBe(true);
    const recovered = (await store.getOrder(order.id))!;
    expect(recovered.status).toBe("fulfilled");
    expect(recovered.lastError).toBeNull();
    vi.restoreAllMocks();
  });

  it("the report page is no oracle: bad key and unknown order look the same", async () => {
    const { order, sessionId } = await newOrder();
    await webhook.handleStripeEvent(sessionEvent("checkout.session.completed", order.id, sessionId));
    expect(await reports.getOrderReport(order.id, "wrong")).toEqual({ ok: false, reason: "not-found" });
    const unknown = "00000000-0000-4000-8000-000000000000";
    expect(await reports.getOrderReport(unknown, access.accessToken(unknown))).toEqual({ ok: false, reason: "not-found" });
    expect(await reports.getOrderReport("not-a-uuid", "x")).toEqual({ ok: false, reason: "not-found" });
  });

  it("an unpaid order shows no report", async () => {
    const { order } = await newOrder();
    expect(await reports.getOrderReport(order.id, access.accessToken(order.id))).toEqual({ ok: false, reason: "unpaid" });
  });

  it("returning before the webhook: the status poll asks Stripe and fulfills", async () => {
    const { order, sessionId } = await newOrder();
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    const paid = sessionEvent("x", order.id, sessionId).data.object;
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(paid), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const status = await reports.getOrderStatus(order.id, access.accessToken(order.id));
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://api.stripe.com/v1/checkout/sessions/${sessionId}`);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk_test_unit");
    expect(status).toMatchObject({ status: "fulfilled", reportReady: true });
    expect(status?.reportUrl).toContain(`/blueprint/r/${order.id}?key=`);
    expect(await reports.getOrderStatus(order.id, "wrong")).toBeNull();
  });

  it("a status poll for an unpaid session leaves the order pending", async () => {
    const { order, sessionId } = await newOrder();
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    const open = { ...sessionEvent("x", order.id, sessionId).data.object, status: "open", payment_status: "unpaid", payment_intent: null };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(open), { status: 200 })));
    expect(await reports.getOrderStatus(order.id, access.accessToken(order.id))).toEqual({ status: "pending", reportReady: false });
  });

  it("recovery finds paid orders by email (any case) and nothing for strangers", async () => {
    const { order, sessionId } = await newOrder("Recovery Practice");
    await webhook.handleStripeEvent(
      sessionEvent("checkout.session.completed", order.id, sessionId, { customer_details: { email: "Recover.Me@Example.test" } })
    );
    const links = await reports.recoveryLinksFor("recover.me@example.TEST");
    expect(links.map((l) => l.practiceName)).toEqual(["Recovery Practice"]);
    expect(links[0].url).toContain(order.id);
    expect(await reports.recoveryLinksFor("nobody@example.test")).toEqual([]);
    // Email is never configured under test, so nothing is sent either way.
    expect(await reports.processRecoveryRequest("recover.me@example.test")).toBe(0);
    expect(await reports.processRecoveryRequest("nobody@example.test")).toBe(0);
  });

  it("events for unknown orders are acknowledged, not retried forever", async () => {
    const unknown = "00000000-0000-4000-8000-000000000001";
    const result = await webhook.handleStripeEvent(sessionEvent("checkout.session.completed", unknown, `cs_test_${rand()}`));
    expect(result).toMatchObject({ status: "processed" });
  });
});
