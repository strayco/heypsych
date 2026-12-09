/**
 * POST /api/account/sign-in { email, next? } — email a single-use sign-in
 * link. Always 202 with the same body, so the response never reveals
 * whether an account exists. In development only, with
 * ACCOUNT_DEV_LOGIN_LINKS=true, the link is also returned as `devLink`.
 */

import { NextRequest } from "next/server";
import { devLoginLinksEnabled, sendSignInEmail } from "@/lib/account/email";
import { isSameOrigin, json, readJson } from "@/lib/account/session";
import { createLoginToken } from "@/lib/account/store";
import { normalizeEmail, safeNextPath } from "@/lib/account/tokens";
import { siteUrl } from "@/lib/commerce/access";
import { checkRateLimit, signInRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BODY = { ok: true, message: "If that address can sign in, a link is on its way. It works once and expires in 15 minutes." };

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return json({ error: "Cross-site request refused." }, 403);
  // Sign-in sends email, so it shares the strict email limiter.
  const limited = await checkRateLimit(request, signInRateLimit);
  if (limited) return limited;
  const read = await readJson(request, 2_000);
  if (!read.ok) return read.response;
  const { email: rawEmail, next } = (read.body ?? {}) as { email?: unknown; next?: unknown };
  const email = normalizeEmail(rawEmail);
  if (!email) return json({ error: "Enter a valid email address." }, 400);

  const nextPath = safeNextPath(next);
  try {
    const token = await createLoginToken(email, nextPath);
    const link = `${siteUrl()}/account/verify?token=${encodeURIComponent(token)}`;
    await sendSignInEmail(email, link);
    return json(devLoginLinksEnabled() ? { ...BODY, devLink: link } : BODY, 202);
  } catch (error) {
    console.error("[account] sign-in failed:", error instanceof Error ? error.message : error);
    return json({ error: "Sign-in is unavailable right now. Please try again shortly." }, 503);
  }
}
