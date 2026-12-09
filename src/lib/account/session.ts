/**
 * Request helpers for signed-in routes. Server only.
 *
 * The session is a 30-day secret in an httpOnly, SameSite=Lax cookie (secure
 * in production); only its hash is stored. Mutating routes also refuse a
 * cross-site Origin, and JSON bodies are required, so a third-party page
 * cannot act for a signed-in clinician.
 */

import { NextResponse, type NextRequest } from "next/server";
import { accountForSession, SESSION_TTL_MS, type Account } from "./store";

export const SESSION_COOKIE = "hp_session";

export function sessionCookie(secret: string) {
  return {
    name: SESSION_COOKIE,
    value: secret,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  };
}

export function clearedSessionCookie() {
  return { ...sessionCookie(""), maxAge: 0 };
}

/**
 * A readable, non-secret hint that this browser has signed in, so client
 * code can skip the account request for guests. It grants nothing: every
 * request is authorized by the httpOnly session cookie.
 */
export const SIGNED_IN_HINT_COOKIE = "hp_signed_in";

export function signedInHintCookie(signedIn: boolean) {
  return {
    name: SIGNED_IN_HINT_COOKIE,
    value: signedIn ? "1" : "",
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: signedIn ? Math.floor(SESSION_TTL_MS / 1000) : 0,
  };
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

/** False when the request carries an Origin from another site. */
export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // non-browser clients; the SameSite cookie still applies
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function accountFromRequest(request: NextRequest): Promise<Account | null> {
  return accountForSession(request.cookies.get(SESSION_COOKIE)?.value);
}

/** For server components and pages. */
export async function accountFromCookies(): Promise<Account | null> {
  const { cookies } = await import("next/headers");
  const store = await cookies();
  return accountForSession(store.get(SESSION_COOKIE)?.value);
}

/** Read a JSON body with a byte cap. */
export async function readJson(request: NextRequest, maxBytes: number): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBytes) return { ok: false, response: json({ error: "Request is too large." }, 413) };
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().includes("application/json")) return { ok: false, response: json({ error: "Send JSON." }, 415) };
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > maxBytes) return { ok: false, response: json({ error: "Request is too large." }, 413) };
  try {
    return { ok: true, body: raw ? JSON.parse(raw) : {} };
  } catch {
    return { ok: false, response: json({ error: "Request body must be JSON." }, 400) };
  }
}

type Guarded =
  | { ok: true; account: Account }
  | { ok: false; response: NextResponse };

/**
 * Signed-in guard. `mutating` also enforces same origin. A missing or
 * expired session answers 401 with no detail.
 */
export async function requireAccount(request: NextRequest, mutating: boolean): Promise<Guarded> {
  if (mutating && !isSameOrigin(request)) return { ok: false, response: json({ error: "Cross-site request refused." }, 403) };
  const account = await accountFromRequest(request);
  if (!account) return { ok: false, response: json({ error: "Sign in to continue." }, 401) };
  return { ok: true, account };
}
