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
    if (s.status === "open") {
      s.status = "complete";
      s.payment_status = "paid";
      s.payment_intent = `pi_test_${rand(24)}`;
      s.customer_details = { email: url.searchParams.get("email") || "buyer@example.test" };
      if (url.searchParams.get("webhook") !== "0") await deliver("checkout.session.completed", s);
    }
    res.writeHead(303, { Location: s.success_url });
    return res.end();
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
