/** GET /api/account/me — the signed-in account and its entitlements, or { account: null }. */

import { NextRequest } from "next/server";
import { accountFromRequest, json, SIGNED_IN_HINT_COOKIE, signedInHintCookie } from "@/lib/account/session";
import { getAccountEntitlements } from "@/lib/commerce/entitlements";
import type { MeResponse } from "@/lib/workspace/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const account = await accountFromRequest(request);
    if (!account) {
      const response = json({ account: null, entitlements: [] } satisfies MeResponse);
      // Expired or revoked session: drop the hint so guests stop asking.
      if (request.cookies.get(SIGNED_IN_HINT_COOKIE)) response.cookies.set(signedInHintCookie(false));
      return response;
    }
    const entitlements = await getAccountEntitlements(account.id);
    return json({ account: { email: account.email }, entitlements } satisfies MeResponse);
  } catch (error) {
    // Accounts unavailable: the product keeps working locally.
    console.error("[account] me failed:", error instanceof Error ? error.message : error);
    return json({ account: null, entitlements: [], unavailable: true }, 503);
  }
}
