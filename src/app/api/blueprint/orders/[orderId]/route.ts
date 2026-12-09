/**
 * GET /api/blueprint/orders/:orderId?key= — order status for the thank-you
 * page. If the webhook hasn't arrived, asks Stripe directly (server side,
 * with our key) whether the session was paid; the redirect back from Stripe
 * proves nothing on its own. Unknown order and wrong key are both 404.
 */

import { NextRequest, NextResponse } from "next/server";
import { getOrderStatus } from "@/lib/commerce/reports";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest, ctx: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await ctx.params;
  const key = request.nextUrl.searchParams.get("key");
  try {
    const status = await getOrderStatus(orderId, key);
    if (!status) return NextResponse.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
    return NextResponse.json(status, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[commerce] order status failed:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Status unavailable; try again shortly." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
