/** POST /api/account/sign-out — end this browser's session. */

import { NextRequest } from "next/server";
import { clearedSessionCookie, isSameOrigin, json, SESSION_COOKIE, signedInHintCookie } from "@/lib/account/session";
import { deleteSession } from "@/lib/account/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return json({ error: "Cross-site request refused." }, 403);
  await deleteSession(request.cookies.get(SESSION_COOKIE)?.value).catch(() => {});
  const response = json({ ok: true });
  response.cookies.set(clearedSessionCookie());
  response.cookies.set(signedInHintCookie(false));
  return response;
}
