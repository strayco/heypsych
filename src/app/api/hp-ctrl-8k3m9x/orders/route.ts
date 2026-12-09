/**
 * HeyPsych Admin — retry fulfillment for a paid order.
 *
 * POST (HTML form): action=retry, orderId=<uuid>. Admin session required,
 * same-origin only. Regenerates the report from the order's stored snapshot
 * (never charges again) and returns to the orders page.
 */

import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth/admin-auth";
import { fulfillOrder } from "@/lib/commerce/fulfillment";
import { isOrderId } from "@/lib/commerce/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) {
    return NextResponse.json({ error: "Cross-site request refused" }, { status: 403 });
  }

  const form = await request.formData();
  const orderId = String(form.get("orderId") ?? "");
  if (form.get("action") !== "retry" || !isOrderId(orderId)) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  const result = await fulfillOrder(orderId, { force: true });
  const back = new URL("/hp-ctrl-8k3m9x/orders", request.url);
  back.searchParams.set("retried", orderId);
  back.searchParams.set("result", result.ok ? "ok" : result.reason);
  return NextResponse.redirect(back, 303);
}
