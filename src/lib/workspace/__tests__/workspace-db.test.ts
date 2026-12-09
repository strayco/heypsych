/**
 * Workspace: owner scoping, revisions and conflicts, entitlement gates,
 * scenarios, analyses and report history, through the real routes on a
 * local database (ACCOUNTS_TEST_DB).
 */
import { beforeAll, describe, expect, it, vi } from "vitest";
import { LOCAL_DB, params, practiceProject, req, signIn, uniqueEmail, useLocalDbEnv } from "@/lib/account/__tests__/helpers";

vi.mock("@/lib/blueprint/generate", () => ({
  generateBlueprintDocument: vi.fn(async (input: { project: { name: string } }, meta: { id: string; generatedAt: string }) => ({
    kind: "practice-launch-blueprint",
    id: meta.id,
    title: "Practice Launch Blueprint",
    practiceName: input.project.name,
    generatedAt: meta.generatedAt,
    sample: false,
    versions: { methodology: "1.0.0", economicsModel: "1.0.0", catalog: "v7", evaluator: "test" },
    headline: [],
    sections: [],
  })),
}));

describe.skipIf(!LOCAL_DB)("workspace (ACCOUNTS_TEST_DB, local Postgres)", () => {
  let practices: typeof import("@/app/api/workspace/practices/route");
  let practice: typeof import("@/app/api/workspace/practices/[id]/route");
  let revisions: typeof import("@/app/api/workspace/practices/[id]/revisions/route");
  let analysis: typeof import("@/app/api/workspace/practices/[id]/analysis/route");
  let scenarios: typeof import("@/app/api/workspace/scenarios/route");
  let scenario: typeof import("@/app/api/workspace/scenarios/[id]/route");
  let reports: typeof import("@/app/api/workspace/reports/route");
  let entitlements: typeof import("@/lib/commerce/entitlements");
  let accounts: typeof import("@/lib/account/store");
  let workspace: typeof import("../store");

  beforeAll(async () => {
    useLocalDbEnv();
    practices = await import("@/app/api/workspace/practices/route");
    practice = await import("@/app/api/workspace/practices/[id]/route");
    revisions = await import("@/app/api/workspace/practices/[id]/revisions/route");
    analysis = await import("@/app/api/workspace/practices/[id]/analysis/route");
    scenarios = await import("@/app/api/workspace/scenarios/route");
    scenario = await import("@/app/api/workspace/scenarios/[id]/route");
    reports = await import("@/app/api/workspace/reports/route");
    entitlements = await import("@/lib/commerce/entitlements");
    accounts = await import("@/lib/account/store");
    workspace = await import("../store");
  });

  async function pro(email: string) {
    const a = await accounts.findAccountByEmail(email);
    await entitlements.grantAccountEntitlement({ accountId: a!.id, key: "professional.workspace", by: "test" });
    await entitlements.grantAccountEntitlement({ accountId: a!.id, key: "professional.analysis", by: "test" });
  }

  it("requires a session for every route", async () => {
    expect((await practices.GET(req("GET", "/api/workspace/practices"))).status).toBe(401);
    expect((await scenarios.GET(req("GET", "/api/workspace/scenarios"))).status).toBe(401);
    expect((await reports.GET(req("GET", "/api/workspace/reports"))).status).toBe(401);
  });

  it("saves revisions; a stale base revision is a 409 carrying the server version, never an overwrite", async () => {
    const { cookie } = await signIn(uniqueEmail());
    const created = await (await practices.POST(req("POST", "/api/workspace/practices", { cookie, body: { project: practiceProject("Rev"), catalogVersion: "v1" } }))).json();
    const id = created.practice.id as string;
    expect(created.practice.revision).toBe(1);

    const p2 = { ...created.practice.project, name: "Rev two" };
    const saved = await practice.PUT(req("PUT", `/api/workspace/practices/${id}`, { cookie, body: { project: p2, baseRevision: 1 } }), params(id));
    expect((await saved.json()).practice).toMatchObject({ revision: 2, name: "Rev two" });

    // Another device still on revision 1:
    const stale = await practice.PUT(req("PUT", `/api/workspace/practices/${id}`, { cookie, body: { project: { ...p2, name: "Other device" }, baseRevision: 1 } }), params(id));
    expect(stale.status).toBe(409);
    const body = await stale.json();
    expect(body.conflict.serverRevision).toBe(2);
    expect(body.conflict.serverProject.name).toBe("Rev two");
    const now = await (await practice.GET(req("GET", `/api/workspace/practices/${id}`, { cookie }), params(id))).json();
    expect(now.practice.name).toBe("Rev two");

    const revs = await (await revisions.GET(req("GET", `/api/workspace/practices/${id}/revisions`, { cookie }), params(id))).json();
    expect(revs.revisions.map((r: { revision: number }) => r.revision)).toEqual([2, 1]);
    const r1 = await (await revisions.GET(req("GET", `/api/workspace/practices/${id}/revisions?revision=1`, { cookie }), params(id))).json();
    expect(r1.project.name).toBe("Rev");
  });

  it("keeps the last 20 revisions", async () => {
    const { cookie } = await signIn(uniqueEmail());
    const created = await (await practices.POST(req("POST", "/api/workspace/practices", { cookie, body: { project: practiceProject("Many") } }))).json();
    const id = created.practice.id as string;
    let rev = 1;
    for (let i = 0; i < 24; i++) {
      const r = await (await practice.PUT(req("PUT", `/api/workspace/practices/${id}`, { cookie, body: { project: { ...created.practice.project, name: `Many ${i}` }, baseRevision: rev } }), params(id))).json();
      rev = r.practice.revision;
    }
    const revs = await (await revisions.GET(req("GET", `/api/workspace/practices/${id}/revisions`, { cookie }), params(id))).json();
    expect(rev).toBe(25);
    expect(revs.revisions).toHaveLength(20);
    expect(revs.revisions[19].revision).toBe(6);
  });

  it("validates practices and refuses oversized bodies", async () => {
    const { cookie } = await signIn(uniqueEmail());
    expect((await practices.POST(req("POST", "/api/workspace/practices", { cookie, body: { project: { name: "no" } } }))).status).toBe(400);
    const big = { ...practiceProject(), name: "x".repeat(250_000) };
    expect((await practices.POST(req("POST", "/api/workspace/practices", { cookie, body: { project: big } }))).status).toBe(413);
  });

  it("another account's practice, revisions, scenario and report are 404 on every route", async () => {
    const ownerEmail = uniqueEmail("owner");
    const owner = await signIn(ownerEmail);
    await pro(ownerEmail);
    const intruder = await signIn(uniqueEmail("intruder"));

    const created = await (await practices.POST(req("POST", "/api/workspace/practices", { cookie: owner.cookie, body: { project: practiceProject("Private") } }))).json();
    const id = created.practice.id as string;
    const sc = await (await scenarios.POST(req("POST", "/api/workspace/scenarios", { cookie: owner.cookie, body: { practiceId: id, kind: "economics", name: "Mine", project: created.practice.project } }))).json();
    const rep = await (await analysis.POST(req("POST", `/api/workspace/practices/${id}/analysis`, { cookie: owner.cookie, body: {} }), params(id))).json();

    const c = intruder.cookie;
    expect((await practice.GET(req("GET", `/api/workspace/practices/${id}`, { cookie: c }), params(id))).status).toBe(404);
    expect((await practice.PUT(req("PUT", `/api/workspace/practices/${id}`, { cookie: c, body: { project: created.practice.project, baseRevision: 1 } }), params(id))).status).toBe(404);
    expect((await practice.DELETE(req("DELETE", `/api/workspace/practices/${id}`, { cookie: c }), params(id))).status).toBe(404);
    expect((await revisions.GET(req("GET", `/api/workspace/practices/${id}/revisions`, { cookie: c }), params(id))).status).toBe(404);
    expect((await scenario.GET(req("GET", `/api/workspace/scenarios/${sc.scenario.id}`, { cookie: c }), params(sc.scenario.id))).status).toBe(404);
    expect((await scenario.DELETE(req("DELETE", `/api/workspace/scenarios/${sc.scenario.id}`, { cookie: c }), params(sc.scenario.id))).status).toBe(404);
    // A scenario cannot be attached to someone else's practice either.
    const intruderAccount = await accounts.findAccountByEmail((await (await import("@/app/api/account/me/route")).GET(req("GET", "/api/account/me", { cookie: c })).then((r) => r.json())).account.email);
    await entitlements.grantAccountEntitlement({ accountId: intruderAccount!.id, key: "professional.workspace", by: "test" });
    expect((await scenarios.POST(req("POST", "/api/workspace/scenarios", { cookie: c, body: { practiceId: id, kind: "economics", name: "x", project: created.practice.project } }))).status).toBe(404);
    expect(await workspace.getWorkspaceReport(intruderAccount!.id, rep.report.id)).toBeNull();
    expect((await (await practices.GET(req("GET", "/api/workspace/practices", { cookie: c }))).json()).practices).toEqual([]);
    expect((await (await reports.GET(req("GET", "/api/workspace/reports", { cookie: c }))).json()).analyses).toEqual([]);

    // The owner still has everything.
    expect((await practice.GET(req("GET", `/api/workspace/practices/${id}`, { cookie: owner.cookie }), params(id))).status).toBe(200);
  });

  it("refuses cross-site writes", async () => {
    const { cookie } = await signIn(uniqueEmail());
    const r = await practices.POST(req("POST", "/api/workspace/practices", { cookie, origin: "https://evil.example", body: { project: practiceProject() } }));
    expect(r.status).toBe(403);
  });

  it("a free account syncs one practice; Professional removes the limit", async () => {
    const email = uniqueEmail("free");
    const { cookie } = await signIn(email);
    expect((await practices.POST(req("POST", "/api/workspace/practices", { cookie, body: { project: practiceProject("One") } }))).status).toBe(201);
    const second = await practices.POST(req("POST", "/api/workspace/practices", { cookie, body: { project: practiceProject("Two") } }));
    expect(second.status).toBe(403);
    expect((await second.json()).entitlement).toBe("professional.workspace");
    await pro(email);
    expect((await practices.POST(req("POST", "/api/workspace/practices", { cookie, body: { project: practiceProject("Two") } }))).status).toBe(201);
  });

  it("scenarios and analyses need Professional; a revoked grant removes access, deleting stays allowed", async () => {
    const email = uniqueEmail("scen");
    const { cookie } = await signIn(email);
    const created = await (await practices.POST(req("POST", "/api/workspace/practices", { cookie, body: { project: practiceProject("Scen") } }))).json();
    const id = created.practice.id as string;
    const body = { practiceId: id, kind: "architecture", name: "Two vendors", project: created.practice.project, decision: { kind: "architecture-decision", frontier: [1, 2] }, catalogVersion: "v1" };
    expect((await scenarios.POST(req("POST", "/api/workspace/scenarios", { cookie, body }))).status).toBe(403);
    expect((await analysis.POST(req("POST", `/api/workspace/practices/${id}/analysis`, { cookie, body: {} }), params(id))).status).toBe(403);

    await pro(email);
    const saved = await (await scenarios.POST(req("POST", "/api/workspace/scenarios", { cookie, body }))).json();
    expect(saved.scenario).toMatchObject({ kind: "architecture", name: "Two vendors", decision: { frontier: [1, 2] } });
    const sid = saved.scenario.id as string;
    const renamed = await (await scenario.PATCH(req("PATCH", `/api/workspace/scenarios/${sid}`, { cookie, body: { name: "Renamed" } }), params(sid))).json();
    expect(renamed.scenario.name).toBe("Renamed");
    expect(renamed.scenario.decision).toEqual({ kind: "architecture-decision", frontier: [1, 2] });
    const list = await (await scenarios.GET(req("GET", `/api/workspace/scenarios?practiceId=${id}`, { cookie }))).json();
    expect(list.scenarios.map((s: { name: string }) => s.name)).toEqual(["Renamed"]);

    const tooBig = { ...body, decision: { blob: "x".repeat(120_000) } };
    expect((await scenarios.POST(req("POST", "/api/workspace/scenarios", { cookie, body: tooBig }))).status).toBe(400);

    const account = await accounts.findAccountByEmail(email);
    for (const g of await entitlements.listAccountGrants(account!.id)) await entitlements.revokeAccountEntitlement({ grantId: g.id, by: "test" });
    expect((await scenario.PATCH(req("PATCH", `/api/workspace/scenarios/${sid}`, { cookie, body: { name: "No" } }), params(sid))).status).toBe(403);
    expect((await scenario.DELETE(req("DELETE", `/api/workspace/scenarios/${sid}`, { cookie }), params(sid))).status).toBe(200);
  });

  it("generates a current analysis into report history (titled so it is not taken for a purchase)", async () => {
    const email = uniqueEmail("an");
    const { cookie } = await signIn(email);
    await pro(email);
    const created = await (await practices.POST(req("POST", "/api/workspace/practices", { cookie, body: { project: practiceProject("Analysed") } }))).json();
    const id = created.practice.id as string;
    const r = await analysis.POST(req("POST", `/api/workspace/practices/${id}/analysis`, { cookie, body: {} }), params(id));
    expect(r.status).toBe(201);
    const { report } = await r.json();
    expect(report.url).toBe(`/account/reports/${report.id}`);
    const history = await (await reports.GET(req("GET", "/api/workspace/reports", { cookie }))).json();
    expect(history.analyses[0]).toMatchObject({ id: report.id, practiceName: "Analysed", catalogVersion: "v7" });
    const account = await accounts.findAccountByEmail(email);
    const stored = await workspace.getWorkspaceReport(account!.id, report.id);
    expect((stored!.document as { title: string }).title).toBe("Current practice analysis");
  });
});
