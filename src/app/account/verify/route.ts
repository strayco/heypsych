/**
 * GET /account/verify?token= — spend a sign-in link, start a session and
 * return to a same-origin path. A used, expired or unknown token sends the
 * clinician back to /account with a plain explanation.
 */

import { NextRequest, NextResponse } from "next/server";
import { sessionCookie, signedInHintCookie } from "@/lib/account/session";
import { consumeLoginToken, createSession, getOrCreateAccount } from "@/lib/account/store";
import { safeNextPath } from "@/lib/account/tokens";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const base = request.nextUrl.clone();
  base.search = "";
  try {
    const spent = await consumeLoginToken(request.nextUrl.searchParams.get("token"));
    if (!spent) {
      base.pathname = "/account";
      base.searchParams.set("signin", "expired");
      return NextResponse.redirect(base, 303);
    }
    const { account } = await getOrCreateAccount(spent.email);
    const secret = await createSession(account.id);
    const response = NextResponse.redirect(new URL(safeNextPath(spent.nextPath), request.nextUrl.origin), 303);
    response.cookies.set(sessionCookie(secret));
    response.cookies.set(signedInHintCookie(true));
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  } catch (error) {
    console.error("[account] verify failed:", error instanceof Error ? error.message : error);
    base.pathname = "/account";
    base.searchParams.set("signin", "unavailable");
    return NextResponse.redirect(base, 303);
  }
}
