/**
 * Shared setup for account and workspace route tests: local Postgres only
 * (ACCOUNTS_TEST_DB), real route handlers called in-process.
 */

import { randomBytes } from "crypto";
import { NextRequest } from "next/server";
import { createProject, type PracticeProject } from "@/domains/architect/schemas/practice-project";

export const ACCOUNTS_DB = process.env.ACCOUNTS_TEST_DB;
export const LOCAL_DB = !!ACCOUNTS_DB && /^postgres(ql)?:\/\/[^@]*@?(localhost|127\.0\.0\.1)(:\d+)?\//.test(ACCOUNTS_DB);

export const WEBHOOK_SECRET = "whsec_accounts_test_secret";

export function useLocalDbEnv(extra: Record<string, string> = {}) {
  Object.assign(process.env, {
    SUPABASE_DB_URL: ACCOUNTS_DB,
    DATABASE_URL: ACCOUNTS_DB,
    DATABASE_SSL: "disable",
    NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    COMMERCE_LINK_SECRET: "accounts-link-secret-".padEnd(48, "z"),
    STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
    ...extra,
  });
  delete process.env.RESEND_API_KEY;
  delete process.env.STRIPE_API_BASE;
}

export const uniqueEmail = (tag = "t") => `${tag}-${randomBytes(5).toString("hex")}@example.test`;

const BASE = "http://localhost:3000";

export function req(method: string, url: string, opts: { body?: unknown; cookie?: string; origin?: string; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { host: "localhost:3000", ...(opts.headers ?? {}) };
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.origin) headers.origin = opts.origin;
  return new NextRequest(`${BASE}${url}`, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
}

export const params = (id: string) => ({ params: Promise.resolve({ id }) });

export function practiceProject(name = "Test Practice"): PracticeProject {
  const base = createProject({ id: `p_${randomBytes(4).toString("hex")}`, now: new Date().toISOString(), name });
  return {
    ...base,
    onboardingComplete: true,
    profile: { ...base.profile, roles: ["therapist"], size: "solo", delivery: "hybrid", payment: "cash", states: ["CA"], services: ["psychotherapy"] },
  };
}

/** Sign in through the real routes; returns the cookie header for later requests. */
export async function signIn(email: string): Promise<{ cookie: string }> {
  const signInRoute = await import("@/app/api/account/sign-in/route");
  const verifyRoute = await import("@/app/account/verify/route");
  const prevNodeEnv = process.env.ACCOUNT_DEV_LOGIN_LINKS;
  process.env.ACCOUNT_DEV_LOGIN_LINKS = "true";
  const res = await signInRoute.POST(req("POST", "/api/account/sign-in", { body: { email } }));
  process.env.ACCOUNT_DEV_LOGIN_LINKS = prevNodeEnv;
  const { devLink } = (await res.json()) as { devLink: string };
  const token = new URL(devLink).searchParams.get("token")!;
  const verified = await verifyRoute.GET(req("GET", `/account/verify?token=${encodeURIComponent(token)}`));
  const session = verified.cookies.get("hp_session")?.value;
  if (!session) throw new Error("no session cookie");
  return { cookie: `hp_session=${session}; hp_signed_in=1` };
}
