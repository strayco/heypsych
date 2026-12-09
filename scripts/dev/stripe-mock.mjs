#!/usr/bin/env node
/**
 * Local Stripe stand-in for developing and testing Blueprint checkout with
 * zero real Stripe. Development only; never deploy.
 *
 *   STRIPE_WEBHOOK_SECRET=whsec_dev_xxx \
 *   WEBHOOK_URL=http://localhost:3000/api/stripe/webhook \
 *   node scripts/dev/stripe-mock.mjs            # listens on :12111
 *
 * Then run the app with STRIPE_API_BASE=http://localhost:12111,
 * STRIPE_SECRET_KEY=sk_test_mock and the same STRIPE_WEBHOOK_SECRET.
 *
 * Endpoints
 *   POST /v1/checkout/sessions      create (honours Idempotency-Key)
 *   GET  /v1/checkout/sessions/:id  retrieve
 *   GET  /pay/:id                   "pay": marks paid, sends a signed
 *        checkout.session.completed webhook, redirects to success_url.
 *        ?webhook=0 skips the webhook (tests the server-side lookup path);
 *        ?email=a@b.c sets the customer email.
 *   GET  /cancel/:id                redirects to cancel_url
 *   POST /mock/expire/:id           sends checkout.session.expired
 *   POST /mock/refund/:id           sends charge.refunded (full) for a paid session
 *   POST /mock/resend/:id           re-sends the last event for a session (duplicate delivery)
 *
 * Subscriptions (HeyPsych Professional)
 *   POST /v1/checkout/sessions with mode=subscription; /pay/:id then sends
 *        customer.subscription.created (active), invoice.paid and
 *        checkout.session.completed (mode=subscription).
 *   POST /v1/billing_portal/sessions → url /portal/:id
 *   GET  /portal/:id                portal page with a cancel link
 *   GET  /portal/:id/cancel         sets cancel_at_period_end, sends customer.subscription.updated
 *   POST /mock/subscription/:sub/(past_due|renew|delete)
 *        past_due sends invoice.payment_failed + customer.subscription.updated(past_due);
 *        renew sends invoice.paid + updated(active, next period); delete sends customer.subscription.deleted
 */

import http from "node:http";
import crypto from "node:crypto";

const PORT = Number(process.env.PORT || 12111);
const SECRET = process.env.STRIPE_WEBHOOK_SECRET || "";
const WEBHOOK_URL = process.env.WEBHOOK_URL || "http://localhost:3000/api/stripe/webhook";

if (!SECRET) {
  console.error("STRIPE_WEBHOOK_SECRET is required (use the same value as the app).");
  process.exit(1);
}

const sessions = new Map();
const subscriptions = new Map();
const portals = new Map();
const byIdempotencyKey = new Map();
const lastEvent = new Map();
const rand = (n = 14) => crypto.randomBytes(n).toString("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, n);

/** a[b][0][c]=1 → { a: { b: [ { c: "1" } ] } } */
function parseForm(body) {
  const root = {};
  for (const pair of body.split("&")) {
    if (!pair) continue;
    const [k, v = ""] = pair.split("=");
    const key = decodeURIComponent(k.replace(/\+/g, " "));
    const value = decodeURIComponent(v.replace(/\+/g, " "));
    const parts = key.split(/\[|\]/).filter(Boolean);
    let node = root;
    parts.forEach((part, i) => {
      const last = i === parts.length - 1;
      const nextIsIndex = !last && /^\d+$/.test(parts[i + 1]);
      if (last) node[part] = value;
      else node = node[part] ??= nextIsIndex ? [] : {};
    });
  }
  return root;
}

function send(res, status, data, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json", ...headers });
  res.end(JSON.stringify(data));
}

function stripeError(res, status, message) {
  send(res, status, { error: { type: "invalid_request_error", message } });
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks).toString("utf8");
}

async function deliver(type, object) {
  const event = {
    id: `evt_mock_${rand()}`,
    object: "event",
    type,
    created: Math.floor(Date.now() / 1000),
    livemode: false,
    api_version: "2026-11-18.endive",
    data: { object },
  };
  const payload = JSON.stringify(event);
  const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac("sha256", SECRET).update(`${t}.${payload}`).digest("hex");
  const key = object.object === "charge" ? object.metadata?.session_id : object.id;
  lastEvent.set(key, payload);
  try {
    const r = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${t},v1=${sig}` },
      body: payload,
    });
    console.log(`[stripe-mock] ${type} → ${r.status}`);
    return r.status;
  } catch (e) {
    console.error(`[stripe-mock] ${type} delivery failed:`, e.message);
    return 0;
  }
}

async function resend(payload) {
  const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac("sha256", SECRET).update(`${t}.${payload}`).digest("hex");
  const r = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${t},v1=${sig}` },
    body: payload,
  });
  return r.status;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const path = url.pathname;

  if (path.startsWith("/v1/")) {
    const auth = req.headers.authorization || "";
    if (!/^Bearer (sk|rk)_test_/.test(auth)) return stripeError(res, 401, "Mock accepts test keys only.");
  }

  if (req.method === "POST" && path === "/v1/checkout/sessions") {
    const idem = req.headers["idempotency-key"];
    if (idem && byIdempotencyKey.has(idem)) return send(res, 200, sessions.get(byIdempotencyKey.get(idem)));
    const p = parseForm(await readBody(req));
    if ("payment_method_types" in p) return stripeError(res, 400, "Do not pass payment_method_types (dynamic payment methods).");
    const item = p.line_items?.[0];
    const amount = Number(item?.price_data?.unit_amount ?? 0) * Number(item?.quantity ?? 1);
    const id = `cs_test_${rand(24)}`;
    const session = {
      id,
      object: "checkout.session",
      url: `http://localhost:${PORT}/pay/${id}`,
      mode: p.mode,
      status: "open",
      payment_status: "unpaid",
      amount_total: amount,
      currency: item?.price_data?.currency ?? "usd",
      client_reference_id: p.client_reference_id ?? null,
      metadata: p.metadata ?? {},
      payment_intent: null,
      customer_details: null,
      success_url: p.success_url,
      cancel_url: p.cancel_url,
      livemode: false,
      customer: p.customer ?? null,
      customer_email: p.customer_email ?? null,
      subscription: null,
      subscription_data: p.subscription_data ?? null,
      recurring_interval: item?.price_data?.recurring?.interval ?? null,
    };
    sessions.set(id, session);
    if (idem) byIdempotencyKey.set(idem, id);
    return send(res, 200, session);
  }

  const get = path.match(/^\/v1\/checkout\/sessions\/(cs_[A-Za-z0-9_]+)$/);
  if (req.method === "GET" && get) {
    const s = sessions.get(get[1]);
    return s ? send(res, 200, s) : stripeError(res, 404, "No such checkout.session");
  }

  const pay = path.match(/^\/pay\/(cs_[A-Za-z0-9_]+)$/);
  if (req.method === "GET" && pay) {
    const s = sessions.get(pay[1]);
    if (!s) return stripeError(res, 404, "No such session");
    if (s.status === "open" && s.mode === "subscription") {
      s.status = "complete";
      s.payment_status = "paid";
      s.customer = s.customer || `cus_test_${rand(14)}`;
      s.customer_details = { email: s.customer_email || "buyer@example.test" };
      const sub = {
        id: `sub_test_${rand(14)}`,
        object: "subscription",
        customer: s.customer,
        status: "active",
        cancel_at_period_end: false,
        metadata: s.subscription_data?.metadata ?? {},
        items: { data: [{ current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400, price: { recurring: { interval: s.recurring_interval || "month" } } }] },
      };
      subscriptions.set(sub.id, sub);
      s.subscription = sub.id;
      if (url.searchParams.get("webhook") !== "0") {
        await deliver("customer.subscription.created", sub);
        await deliver("invoice.paid", { id: `in_test_${rand(14)}`, object: "invoice", subscription: sub.id, status: "paid" });
        await deliver("checkout.session.completed", s);
      }
    } else if (s.status === "open") {
      s.status = "complete";
      s.payment_status = "paid";
      s.payment_intent = `pi_test_${rand(24)}`;
      s.customer_details = { email: url.searchParams.get("email") || "buyer@example.test" };
      if (url.searchParams.get("webhook") !== "0") await deliver("checkout.session.completed", s);
    }
    res.writeHead(303, { Location: s.success_url });
    return res.end();
  }

  if (req.method === "POST" && path === "/v1/billing_portal/sessions") {
    const p = parseForm(await readBody(req));
    if (!/^cus_/.test(p.customer || "")) return stripeError(res, 400, "No such customer");
    const id = `bps_test_${rand(14)}`;
    portals.set(id, { customer: p.customer, return_url: p.return_url });
    return send(res, 200, { id, object: "billing_portal.session", url: `http://localhost:${PORT}/portal/${id}`, return_url: p.return_url });
  }

  const portal = path.match(/^\/portal\/(bps_[A-Za-z0-9_]+)(\/cancel)?$/);
  if (req.method === "GET" && portal) {
    const session = portals.get(portal[1]);
    if (!session) return stripeError(res, 404, "No such portal session");
    const sub = [...subscriptions.values()].find((x) => x.customer === session.customer && x.status !== "canceled");
    if (portal[2] && sub) {
      sub.cancel_at_period_end = true;
      await deliver("customer.subscription.updated", sub);
      res.writeHead(303, { Location: session.return_url });
      return res.end();
    }
    res.writeHead(200, { "Content-Type": "text/html" });
    return res.end(`<!doctype html><title>Mock billing portal</title><h1>Mock billing portal</h1><p>Customer ${session.customer}</p>${
      sub ? `<p>Subscription ${sub.id}: ${sub.status}${sub.cancel_at_period_end ? " (cancels at period end)" : ""}</p><p><a href="/portal/${portal[1]}/cancel">Cancel at period end</a></p>` : "<p>No subscription.</p>"
    }<p><a href="${session.return_url}">Return</a></p>`);
  }

  const subMock = path.match(/^\/mock\/subscription\/(sub_[A-Za-z0-9_]+)\/(past_due|renew|delete)$/);
  if (req.method === "POST" && subMock) {
    const sub = subscriptions.get(subMock[1]);
    if (!sub) return stripeError(res, 404, "No such subscription");
    const action = subMock[2];
    if (action === "past_due") {
      sub.status = "past_due";
      await deliver("invoice.payment_failed", { id: `in_test_${rand(14)}`, object: "invoice", subscription: sub.id, status: "open" });
      return send(res, 200, { status: await deliver("customer.subscription.updated", sub) });
    }
    if (action === "renew") {
      sub.status = "active";
      sub.items.data[0].current_period_end += 30 * 86400;
      await deliver("invoice.paid", { id: `in_test_${rand(14)}`, object: "invoice", subscription: sub.id, status: "paid" });
      return send(res, 200, { status: await deliver("customer.subscription.updated", sub) });
    }
    sub.status = "canceled";
    return send(res, 200, { status: await deliver("customer.subscription.deleted", sub) });
  }

  const cancel = path.match(/^\/cancel\/(cs_[A-Za-z0-9_]+)$/);
  if (req.method === "GET" && cancel) {
    const s = sessions.get(cancel[1]);
    if (!s) return stripeError(res, 404, "No such session");
    res.writeHead(303, { Location: s.cancel_url });
    return res.end();
  }

  const mock = path.match(/^\/mock\/(expire|refund|resend)\/(cs_[A-Za-z0-9_]+)$/);
  if (req.method === "POST" && mock) {
    const [, action, id] = mock;
    const s = sessions.get(id);
    if (!s) return stripeError(res, 404, "No such session");
    if (action === "expire") {
      if (s.status === "open") s.status = "expired";
      return send(res, 200, { status: await deliver("checkout.session.expired", s) });
    }
    if (action === "refund") {
      if (!s.payment_intent) return stripeError(res, 400, "Session not paid");
      const charge = {
        id: `ch_test_${rand(24)}`,
        object: "charge",
        amount: s.amount_total,
        amount_refunded: s.amount_total,
        refunded: true,
        currency: s.currency,
        payment_intent: s.payment_intent,
        metadata: { ...s.metadata, session_id: s.id },
      };
      return send(res, 200, { status: await deliver("charge.refunded", charge) });
    }
    const payload = lastEvent.get(id);
    if (!payload) return stripeError(res, 400, "No event sent yet");
    return send(res, 200, { status: await resend(payload) });
  }

  stripeError(res, 404, `Mock has no route ${req.method} ${path}`);
});

server.listen(PORT, () => {
  console.log(`[stripe-mock] listening on http://localhost:${PORT}; webhooks → ${WEBHOOK_URL}`);
});
