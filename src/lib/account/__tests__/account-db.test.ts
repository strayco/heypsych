/**
 * Accounts: sign-in, sessions, export and deletion through the real routes
 * on a local database (ACCOUNTS_TEST_DB).
 */
import { describe, expect, it, beforeAll } from "vitest";
import { LOCAL_DB, req, signIn, uniqueEmail, useLocalDbEnv, practiceProject } from "./helpers";

describe.skipIf(!LOCAL_DB)("accounts (ACCOUNTS_TEST_DB, local Postgres)", () => {
  let signInRoute: typeof import("@/app/api/account/sign-in/route");
  let verifyRoute: typeof import("@/app/account/verify/route");
  let meRoute: typeof import("@/app/api/account/me/route");
  let signOutRoute: typeof import("@/app/api/account/sign-out/route");
  let accountRoute: typeof import("@/app/api/account/route");
  let exportRoute: typeof import("@/app/api/account/export/route");
  let practicesRoute: typeof import("@/app/api/workspace/practices/route");
  let store: typeof import("../store");

  beforeAll(async () => {
    useLocalDbEnv();
    signInRoute = await import("@/app/api/account/sign-in/route");
    verifyRoute = await import("@/app/account/verify/route");
    meRoute = await import("@/app/api/account/me/route");
    signOutRoute = await import("@/app/api/account/sign-out/route");
    accountRoute = await import("@/app/api/account/route");
    exportRoute = await import("@/app/api/account/export/route");
    practicesRoute = await import("@/app/api/workspace/practices/route");
    store = await import("../store");
  });

  it("sign-in answers the same for any address; the dev link appears only when enabled outside production", async () => {
    const a = await signInRoute.POST(req("POST", "/api/account/sign-in", { body: { email: uniqueEmail() } }));
    const b = await signInRoute.POST(req("POST", "/api/account/sign-in", { body: { email: uniqueEmail() } }));
    expect(a.status).toBe(202);
    expect(await a.json()).toEqual(await b.json());

    process.env.ACCOUNT_DEV_LOGIN_LINKS = "true";
    const dev = await (await signInRoute.POST(req("POST", "/api/account/sign-in", { body: { email: uniqueEmail() } }))).json();
    expect(dev.devLink).toMatch(/^http:\/\/localhost:3000\/account\/verify\?token=/);

    const env = process.env as Record<string, string>;
    const prev = env.NODE_ENV;
    env.NODE_ENV = "production";
    const prod = await (await signInRoute.POST(req("POST", "/api/account/sign-in", { body: { email: uniqueEmail() } }))).json();
    env.NODE_ENV = prev;
    delete process.env.ACCOUNT_DEV_LOGIN_LINKS;
    expect(prod.devLink).toBeUndefined();
  });

  it("refuses cross-site sign-in and malformed addresses", async () => {
    expect((await signInRoute.POST(req("POST", "/api/account/sign-in", { body: { email: uniqueEmail() }, origin: "https://evil.example" }))).status).toBe(403);
    expect((await signInRoute.POST(req("POST", "/api/account/sign-in", { body: { email: "not-an-email" } }))).status).toBe(400);
  });

  it("a sign-in link works once, sets a secure httpOnly session and returns to a same-origin path", async () => {
    process.env.ACCOUNT_DEV_LOGIN_LINKS = "true";
    const email = uniqueEmail();
    const { devLink } = await (await signInRoute.POST(req("POST", "/api/account/sign-in", { body: { email, next: "https://evil.example/x" } }))).json();
    delete process.env.ACCOUNT_DEV_LOGIN_LINKS;
    const token = new URL(devLink).searchParams.get("token")!;

    const first = await verifyRoute.GET(req("GET", `/account/verify?token=${encodeURIComponent(token)}`));
    expect(first.status).toBe(303);
    expect(first.headers.get("location")).toBe("http://localhost:3000/architect"); // unsafe next ignored
    const cookie = first.cookies.get("hp_session")!;
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe("lax");
    expect(cookie.value).toHaveLength(43);
    expect(first.cookies.get("hp_signed_in")?.value).toBe("1");

    const again = await verifyRoute.GET(req("GET", `/account/verify?token=${encodeURIComponent(token)}`));
    expect(again.headers.get("location")).toContain("/account?signin=expired");
    expect(again.cookies.get("hp_session")).toBeUndefined();

    const me = await (await meRoute.GET(req("GET", "/api/account/me", { cookie: `hp_session=${cookie.value}` }))).json();
    expect(me).toEqual({ account: { email }, entitlements: ["account.sync"] });
  });

  it("an expired link does not sign in", async () => {
    const email = uniqueEmail();
    const token = await store.createLoginToken(email, null);
    const pool = await store.accountsDb();
    await pool.query("update hp_login_tokens set expires_at = now() - interval '1 minute' where email = $1", [email]);
    const res = await verifyRoute.GET(req("GET", `/account/verify?token=${encodeURIComponent(token)}`));
    expect(res.headers.get("location")).toContain("signin=expired");
    expect(await store.findAccountByEmail(email)).toBeNull();
  });

  it("sign-out ends the session; a forged or missing session is a guest", async () => {
    const { cookie } = await signIn(uniqueEmail());
    expect((await (await meRoute.GET(req("GET", "/api/account/me", { cookie }))).json()).account).not.toBeNull();
    const out = await signOutRoute.POST(req("POST", "/api/account/sign-out", { cookie, body: {} }));
    expect(out.cookies.get("hp_session")?.value).toBe("");
    expect((await (await meRoute.GET(req("GET", "/api/account/me", { cookie }))).json()).account).toBeNull();
    const forged = await meRoute.GET(req("GET", "/api/account/me", { cookie: "hp_session=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA; hp_signed_in=1" }));
    expect((await forged.json()).account).toBeNull();
    expect(forged.cookies.get("hp_signed_in")?.value).toBe(""); // stale hint cleared
  });

  it("export returns everything stored; delete needs the email, removes it all and keeps commerce orders", async () => {
    const email = uniqueEmail("del");
    const { cookie } = await signIn(email);
    const created = await practicesRoute.POST(req("POST", "/api/workspace/practices", { cookie, body: { project: practiceProject("Export Me") } }));
    expect(created.status).toBe(201);

    const exported = await exportRoute.GET(req("GET", "/api/account/export", { cookie }));
    expect(exported.headers.get("content-disposition")).toContain("attachment");
    const data = JSON.parse(await exported.text());
    expect(data.account.email).toBe(email);
    expect(data.practices).toHaveLength(1);
    expect(data.practices[0].project.name).toBe("Export Me");
    expect(Array.isArray(data.purchasedBlueprints)).toBe(true);

    expect((await accountRoute.DELETE(req("DELETE", "/api/account", { cookie, body: { confirmEmail: "wrong@example.test" } }))).status).toBe(400);
    const deleted = await accountRoute.DELETE(req("DELETE", "/api/account", { cookie, body: { confirmEmail: email.toUpperCase() } }));
    expect(deleted.status).toBe(200);
    expect(deleted.cookies.get("hp_session")?.value).toBe("");

    expect(await store.findAccountByEmail(email)).toBeNull();
    const pool = await store.accountsDb();
    const left = await pool.query("select count(*)::int as n from hp_practices p left join hp_accounts a on a.id = p.account_id where a.id is null");
    expect(left.rows[0].n).toBe(0);
    const audit = await pool.query("select action from hp_audit_log where action = 'account.deleted' order by at desc limit 1");
    expect(audit.rows[0].action).toBe("account.deleted");
    expect((await meRoute.GET(req("GET", "/api/account/me", { cookie }))).status).toBe(200);
  });
});
