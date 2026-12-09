/**
 * Professional subscription lifecycle with signed webhook events through
 * the real routes (local database, ACCOUNTS_TEST_DB). Stripe's REST API is
 * stubbed; nothing leaves the machine.
 */
import { randomBytes } from "crypto";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { LOCAL_DB, req, signIn, uniqueEmail, useLocalDbEnv, WEBHOOK_SECRET } from "@/lib/account/__tests__/helpers";

describe.skipIf(!LOCAL_DB)("subscription lifecycle (ACCOUNTS_TEST_DB, local Postgres)", () => {
  let webhook: typeof import("@/app/api/stripe/webhook/route");
  let checkout: typeof import("@/app/api/billing/checkout/route");
  let portal: typeof import("@/app/api/billing/portal/route");
  let me: typeof import("@/app/api/account/me/route");
  let stripe: typeof import("../stripe");
  let products: typeof import("../products");
  let accounts: typeof import("@/lib/account/store");

  beforeAll(async () => {
    useLocalDbEnv({ COMMERCE_ENABLED: "true", STRIPE_SECRET_KEY: "sk_test_accounts", COMMERCE_SUBSCRIPTIONS_ENABLED: "true" });
    webhook = await import("@/app/api/stripe/webhook/route");
    checkout = await import("@/app/api/billing/checkout/route");
    portal = await import("@/app/api/billing/portal/route");
    me = await import("@/app/api/account/me/route");
    stripe = await import("../stripe");
    products = await import("../products");
    accounts = await import("@/lib/account/store");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    products.PROFESSIONAL_PRODUCT.available = false;
  });

  let clock = Math.floor(Date.now() / 1000);
  async function post(payload: string) {
    const { NextRequest } = await import("next/server");
    return webhook.POST(
      new NextRequest("http://localhost:3000/api/stripe/webhook", {
        method: "POST",
        body: payload,
        headers: { host: "localhost:3000", "content-type": "application/json", "stripe-signature": stripe.signStripePayload(payload, WEBHOOK_SECRET) },
      })
    );
  }

  async function send(type: string, object: Record<string, unknown>, created = ++clock) {
    const payload = JSON.stringify({ id: `evt_${randomBytes(8).toString("hex")}`, object: "event", type, created, data: { object } });
    const res = await post(payload);
    return { status: res.status, body: await res.json(), payload };
  }

  const sub = (id: string, customer: string, accountId: string, status: string, extra: Record<string, unknown> = {}) => ({
    id,
    object: "subscription",
    customer,
    status,
    cancel_at_period_end: false,
    metadata: { account_id: accountId },
    items: { data: [{ current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400, price: { recurring: { interval: "month" } } }] },
    ...extra,
  });

  async function entitlementsOf(cookie: string): Promise<string[]> {
    return (await (await me.GET(req("GET", "/api/account/me", { cookie }))).json()).entitlements;
  }

  it("checkout is 503 until subscriptions are enabled and the product is offered", async () => {
    const { cookie } = await signIn(uniqueEmail());
    const r = await checkout.POST(req("POST", "/api/billing/checkout", { cookie, body: { interval: "month" } }));
    expect(r.status).toBe(503);
    expect((await r.json()).reason).toBe("subscriptions-disabled");
  });

  it("creates a subscription Checkout for the signed-in account, priced from the registry", async () => {
    products.PROFESSIONAL_PRODUCT.available = true;
    const email = uniqueEmail("buy");
    const { cookie } = await signIn(email);
    const account = await accounts.findAccountByEmail(email);
    const calls: { url: string; body: string }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, body: String(init.body) });
      return new Response(JSON.stringify({ id: "cs_test_sub", url: "https://checkout.stripe.com/c/pay/sub", status: "open", payment_status: "unpaid" }), { status: 200 });
    }));
    const r = await checkout.POST(req("POST", "/api/billing/checkout", { cookie, body: { interval: "year" } }));
    expect(r.status).toBe(200);
    const form = new URLSearchParams(calls[0].body);
    expect(calls[0].url).toBe("https://api.stripe.com/v1/checkout/sessions");
    expect(form.get("mode")).toBe("subscription");
    expect(form.get("line_items[0][price_data][unit_amount]")).toBe("39000");
    expect(form.get("line_items[0][price_data][recurring][interval]")).toBe("year");
    expect(form.get("client_reference_id")).toBe(account!.id);
    expect(form.get("subscription_data[metadata][account_id]")).toBe(account!.id);
    expect(form.get("customer_email")).toBe(email);
    expect((await checkout.POST(req("POST", "/api/billing/checkout", { cookie, body: { interval: "week" } }))).status).toBe(400);
  });

  it("full lifecycle: active → duplicate → past_due in period → late stale event ignored → cancel at period end → deleted", async () => {
    const email = uniqueEmail("life");
    const { cookie } = await signIn(email);
    const account = (await accounts.findAccountByEmail(email))!;
    const subId = `sub_test_${randomBytes(6).toString("hex")}`;
    const cus = `cus_test_${randomBytes(6).toString("hex")}`;
    expect(await entitlementsOf(cookie)).toEqual(["account.sync"]);

    const created = await send("customer.subscription.created", sub(subId, cus, account.id, "active"));
    expect(created.status).toBe(200);
    expect(await entitlementsOf(cookie)).toEqual(["account.sync", "professional.analysis", "professional.workspace"]);

    // Same event delivered twice: no-op.
    const dup = await post(created.payload);
    expect((await dup.json()).duplicate).toBe(true);

    await send("checkout.session.completed", { id: "cs_test_x", object: "checkout.session", mode: "subscription", client_reference_id: account.id, customer: cus, subscription: subId, payment_status: "paid" });
    expect(await entitlementsOf(cookie)).toContain("professional.workspace"); // checkout never downgrades

    await send("invoice.payment_failed", { id: "in_1", object: "invoice", subscription: subId });
    const pastDueAt = ++clock;
    await send("customer.subscription.updated", sub(subId, cus, account.id, "past_due"), pastDueAt);
    expect(await entitlementsOf(cookie)).toContain("professional.workspace"); // paid period still running

    // An older "active" update arriving late must not override past_due.
    const stale = await send("customer.subscription.updated", sub(subId, cus, account.id, "active"), pastDueAt - 100);
    expect(stale.body.received).toBe(true);
    const pool = await accounts.accountsDb();
    const row = (await pool.query("select status, latest_invoice_status from hp_subscriptions where stripe_subscription_id = $1", [subId])).rows[0];
    expect(row).toEqual({ status: "past_due", latest_invoice_status: "payment_failed" });

    await send("invoice.paid", { id: "in_2", object: "invoice", subscription: subId });
    await send("customer.subscription.updated", sub(subId, cus, account.id, "active", { cancel_at_period_end: true }));
    expect(await entitlementsOf(cookie)).toContain("professional.analysis"); // cancelled, access until period end

    await send("customer.subscription.deleted", sub(subId, cus, account.id, "canceled"));
    expect(await entitlementsOf(cookie)).toEqual(["account.sync"]);

    // A replayed "updated" from before the deletion cannot resurrect it.
    await send("customer.subscription.updated", sub(subId, cus, account.id, "active"), pastDueAt);
    expect(await entitlementsOf(cookie)).toEqual(["account.sync"]);

    const audit = await pool.query("select count(*)::int as n from hp_audit_log where account_id = $1 and action like 'subscription.%'", [account.id]);
    expect(audit.rows[0].n).toBe(4); // created, past_due, cancel at period end, deleted; both stale replays ignored
  });

  it("the billing portal opens only for this account's own Stripe customer", async () => {
    const email = uniqueEmail("portal");
    const { cookie } = await signIn(email);
    const other = await signIn(uniqueEmail("noportal"));
    const account = (await accounts.findAccountByEmail(email))!;
    const cus = `cus_test_${randomBytes(6).toString("hex")}`;
    await send("customer.subscription.created", sub(`sub_test_${randomBytes(6).toString("hex")}`, cus, account.id, "active"));

    const seen: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
      seen.push(String(init.body));
      return new Response(JSON.stringify({ id: "bps_1", url: "https://billing.stripe.com/p/session/x" }), { status: 200 });
    }));
    const r = await portal.POST(req("POST", "/api/billing/portal", { cookie, body: {} }));
    expect((await r.json()).url).toBe("https://billing.stripe.com/p/session/x");
    expect(new URLSearchParams(seen[0]).get("customer")).toBe(cus);
    expect((await portal.POST(req("POST", "/api/billing/portal", { cookie: other.cookie, body: {} }))).status).toBe(404);
  });

  it("events with an unknown or malformed subscription change nothing", async () => {
    const r = await send("customer.subscription.updated", { id: "not-a-sub", object: "subscription", customer: "cus_x", status: "active" });
    expect(r.status).toBe(200);
    expect(r.body.received).toBe(true);
  });
});
