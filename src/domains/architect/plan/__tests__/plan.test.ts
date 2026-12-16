/**
 * The plan, on the real catalog: the work a practice needs follows its
 * shape (relevance engine), a change becomes a whole practice (numbers and
 * tools following), every "what if" is explained only with the engines' own
 * figures, and the practice's answers never present unknown as zero.
 */
import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "../../services/architect-catalog";
import { isCapabilityApplicable } from "../../adapters/profile-to-fingerprint";
import { createProject, type PracticeProfile, type PracticeProject } from "../../schemas/practice-project";
import { composeMove, fillOpenMove } from "../../services/architecture-moves";
import { buildArchitectureDecision } from "@/domains/decision/architecture-decision";
import { EQUAL_PRIORITIES } from "../../engines/architecture-optimizer";
import { deriveWorldState } from "../../world/world-state";
import { WORLD_OBJECTS } from "../../world/object-registry";
import {
  answerPractice,
  CHOOSABLE_JOBS,
  compareScenarios,
  explainChange,
  generateWhatIfs,
  planWhatIfs,
  snapshotOf,
  startingProfile,
  toolOptions,
  withHeadcount,
  withProfile,
} from "..";
import { compareWithSalary, confirmAssumption, computeEconomics, exampleAssumptions, firstYearOperatingCash, followProfile } from "@/domains/practice-economics";

const NOW = "2026-12-15T00:00:00.000Z";
const OPTS = { compose: true, now: NOW };

function practice(profile: Partial<PracticeProfile>): PracticeProject {
  const base = createProject({ id: "p", now: NOW });
  return { ...base, onboardingComplete: true, profile: { ...startingProfile("start"), ...profile } };
}
async function ctx() {
  const c = await loadArchitectCatalog();
  return { metadataMap: c.metadataMap, displayMap: c.displayMap };
}
async function composed(profile: Partial<PracticeProfile> = {}) {
  const c = await ctx();
  return { c, project: composeMove(practice(profile), c, NOW)!.project };
}

describe("the work follows the practice's shape", () => {
  it("a private-pay practice needs no clearinghouse or denial follow-up; one taking insurance does", () => {
    const cash = practice({ payment: "cash" }).profile;
    const both = practice({ payment: "both" }).profile;
    for (const c of ["clearinghouse", "denial-management", "claims-submission", "eligibility-verification"] as const) {
      expect(isCapabilityApplicable(c, cash)).toBe(false);
      expect(isCapabilityApplicable(c, both)).toBe(true);
    }
    expect(isCapabilityApplicable("patient-payments", cash)).toBe(true);
  });

  it("prescribing only with medication management; payer credentialing only with insurance", () => {
    expect(isCapabilityApplicable("prescribing-erx", practice({}).profile)).toBe(false);
    expect(isCapabilityApplicable("prescribing-erx", startingProfile("start", "psychiatric-np"))).toBe(true);
    expect(isCapabilityApplicable("credentialing-payer-enrollment", practice({ payment: "cash" }).profile)).toBe(false);
    expect(isCapabilityApplicable("credentialing-payer-enrollment", practice({ payment: "insurance" }).profile)).toBe(true);
  });

  it("an unanswered payment model hides nothing", () => {
    expect(isCapabilityApplicable("clearinghouse", practice({ payment: undefined }).profile)).toBe(true);
  });

  it("a group practice needs team operations; a solo one does not", () => {
    const solo = deriveWorldState(practice({}));
    const group = deriveWorldState(practice(withHeadcount(practice({}).profile, 3)));
    expect(solo.byId.has("team_workspace")).toBe(false);
    expect(group.byId.has("team_workspace")).toBe(true);
    // Being found stays part of the practice at every size.
    expect(group.byId.has("practice_sign")).toBe(true);
  });
});

describe("transitions", () => {
  it("taking insurance deepens billing and says which of the new work the tools do not cover", async () => {
    const { c, project } = await composed();
    const next = withProfile(project, { ...project.profile, payment: "both" }, c, OPTS);
    const change = explainChange(snapshotOf(project, c.metadataMap), snapshotOf(next, c.metadataMap), "payment");
    const billing = change.work.deepened.find((d) => d.id === "billing_ledger");
    expect(billing?.capabilities).toEqual(expect.arrayContaining(["claims-submission", "clearinghouse", "denial-management", "eligibility-verification"]));
    expect(change.lines.some((l) => l.topic === "work" && /now includes insurance claims/.test(l.text))).toBe(true);
    expect(change.lines.some((l) => l.topic === "unknowns" && /insurance rate .* is an example/.test(l.text))).toBe(true);
  });

  it("a composed practice is recomposed for its new shape; chosen tools stay", async () => {
    const { c, project } = await composed();
    const grown = withProfile(project, withHeadcount(project.profile, 2), c, OPTS);
    expect(grown.assignments.every((a) => a.suggested)).toBe(true);

    const chosen: PracticeProject = { ...project, assignments: project.assignments.map((a) => ({ ...a, suggested: false })) };
    const next = withProfile(chosen, withHeadcount(chosen.profile, 2), c, OPTS);
    for (const a of chosen.assignments) expect(next.assignments.some((b) => b.productSlug === a.productSlug)).toBe(true);
  });

  it("chosen tools are filled only for work a change opens, never for work already open", async () => {
    const { c, project } = await composed();
    // Keep only the platform: being found and the books are open before any change.
    const top = project.assignments.reduce((a, b) => (b.capabilityIds.length > a.capabilityIds.length ? b : a));
    const partial: PracticeProject = { ...project, assignments: [{ ...top, suggested: false }] };
    const online = withProfile(partial, { ...partial.profile, delivery: "telehealth" }, c, OPTS);
    expect(online.assignments.map((a) => a.productSlug)).toEqual([top.productSlug]);
  });

  it("filling what is open can be limited to some functions", async () => {
    const { c, project } = await composed();
    const top = project.assignments.reduce((a, b) => (b.capabilityIds.length > a.capabilityIds.length ? b : a));
    const partial: PracticeProject = { ...project, assignments: [{ ...top, suggested: false }] };
    const open = deriveWorldState(partial).objects.filter((o) => o.state === "unconfigured" && !o.definition.isExternal).map((o) => o.definition.objectId as string);
    expect(open.length).toBeGreaterThan(1);
    const move = fillOpenMove(partial, c, NOW, [open[0]]);
    expect(move).not.toBeNull();
    const after = deriveWorldState(move!.project);
    expect(after.byId.get(open[0] as never)?.state).toBe("configured");
    for (const id of open.slice(1)) expect(after.byId.get(id as never)?.state).toBe("unconfigured");
  });
});

describe("what if you…", () => {
  it("offers the other payment and delivery models, a clinician more, and only services the roles allow", async () => {
    const { c, project } = await composed();
    const decision = buildArchitectureDecision({ project, metadataMap: c.metadataMap, displayMap: c.displayMap, catalogVersion: "t", now: NOW, priorities: EQUAL_PRIORITIES });
    const plans = planWhatIfs({ project, ctx: c, decision, opts: OPTS });
    const ids = plans.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(["payment:both", "payment:insurance", "delivery:telehealth", "team:+1", "service:outcome-measurement"]));
    expect(ids).not.toContain("payment:cash");
    expect(ids).not.toContain("service:medication-management");
    expect(ids).not.toContain("team:-1");
  });

  it("every consequence of adding a clinician is the engines' own figure", async () => {
    const { c, project } = await composed();
    const w = generateWhatIfs({ project, ctx: c, decision: null, opts: OPTS }).find((x) => x.id === "team:+1")!;
    const before = snapshotOf(project, c.metadataMap);
    const after = snapshotOf(w.project, c.metadataMap);
    expect(after.model.headcount).toBe(2);
    const change = explainChange(before, after, "team");
    const fb = before.model.economics.status === "complete" ? before.model.economics.figures : null;
    const fa = after.model.economics.status === "complete" ? after.model.economics.figures : null;
    const delta = fa!.annual.operatingProfitCents - fb!.annual.operatingProfitCents;
    const dollars = `$${Math.round(Math.abs(delta) / 100).toLocaleString("en-US")}`;
    expect(change.lines.some((l) => l.topic === "money" && l.text.includes(dollars))).toBe(true);
    expect(change.headline[0]?.text).toContain(dollars);
  });

  it("a change that alters nothing explains as empty", async () => {
    const { c, project } = await composed();
    const same = explainChange(snapshotOf(project, c.metadataMap), snapshotOf(project, c.metadataMap), "delivery");
    expect(same.isEmpty).toBe(true);
  });
});

describe("the practice's answers", () => {
  it("one line per tool, and a tool without a published price is never shown as $0", async () => {
    const { c, project } = await composed();
    const s = snapshotOf(project, c.metadataMap);
    const answers = answerPractice(project, s.model, s.map);
    expect(new Set(answers.roster.map((t) => t.slug)).size).toBe(answers.roster.length);
    for (const t of answers.roster) {
      if (t.monthlyCents === null) expect(t.priceText).not.toMatch(/\$0/);
    }
    expect(answers.steps.next.length).toBeLessThanOrEqual(3);
    expect(answers.runway?.points[0]).toEqual({ month: 0, cents: -(answers.runway?.oneTimeCents ?? 0) });
    expect(answers.salary).toBeNull();
  });
});

describe("the practice against a salary", () => {
  it("reads the salary match and the income to bridge from the monthly projection", () => {
    const a = confirmAssumption({ ...exampleAssumptions(startingProfile("leave-job")), ownerTargetAnnualCents: 7_200_000 }, "ownerIncome");
    const r = computeEconomics(a, { knownMonthlyCents: 18_800, unpricedCount: 0, toolCount: 3 });
    expect(r.status).toBe("complete");
    if (r.status !== "complete") return;
    const s = compareWithSalary(r.figures)!;
    const monthly = 7_200_000 / 12;
    const match = r.figures.monthly.find((m) => m.netCents >= monthly)!;
    expect(s.matchMonth).toBe(match.month);
    const bridge = r.figures.monthly.filter((m) => m.month < match.month).reduce((t, m) => t + Math.max(0, monthly - Math.max(0, m.netCents)), 0);
    expect(s.bridgeCents).toBe(Math.round(bridge));
    expect(s.fullCaseloadGapCents).toBe(r.figures.annual.operatingProfitCents - 7_200_000);
  });

  it("draws level with the job counting the setup costs once, and the savings cover the deepest point plus the reserve", () => {
    const a = confirmAssumption({ ...exampleAssumptions(startingProfile("leave-job")), ownerTargetAnnualCents: 9_500_000 }, "ownerIncome");
    const r = computeEconomics(a, { knownMonthlyCents: 18_800, unpricedCount: 0, toolCount: 3 });
    if (r.status !== "complete") throw new Error("incomplete");
    const s = compareWithSalary(r.figures)!;
    const monthly = 9_500_000 / 12;
    // Independently: behind the job by the salary not earned plus setup costs, less what the practice brought in.
    let cash = -r.figures.startup.oneTimeCents;
    let peak = r.figures.startup.oneTimeCents;
    let level: number | null = null;
    for (const m of r.figures.monthly) {
      cash += m.netCents;
      const gap = m.month * monthly - cash;
      peak = Math.max(peak, gap);
      if (level === null && gap <= 0) level = m.month;
    }
    expect(s.levelMonth).toBe(level);
    expect(s.peakGapCents).toBe(Math.round(peak));
    expect(s.savingsNeededCents).toBe(Math.round(peak + r.figures.startup.reserveCents));
    // A month that covers a month of salary is not having caught up.
    expect(s.levelMonth === null || s.matchMonth === null || s.levelMonth > s.matchMonth).toBe(true);
    expect(s.peakGapCents).toBeGreaterThan(s.bridgeCents);
  });

  it("has nothing to say without a salary", () => {
    const r = computeEconomics(exampleAssumptions(startingProfile("start")));
    expect(r.status === "complete" && compareWithSalary(r.figures)).toBeNull();
  });
});

describe("numbers follow a change in how the practice is paid", () => {
  it("keeps the clinician's own fee when they start taking insurance, and the new mix is an example", () => {
    const cash = startingProfile("start");
    const mine = confirmAssumption({ ...exampleAssumptions(cash), payers: [{ ...exampleAssumptions(cash).payers[0], ratePerSessionCents: 20_000 }] }, "payers");
    const next = followProfile(mine, { ...cash, payment: "both" });
    expect(next.payers.map((p) => p.kind).sort()).toEqual(["insurance", "private-pay"]);
    expect(next.payers.find((p) => p.kind === "private-pay")?.ratePerSessionCents).toBe(20_000);
    expect(next.confirmed).not.toContain("payers");
    expect(next.payers.reduce((t, p) => t + p.share, 0)).toBeCloseTo(1);
  });
});

describe("scenarios side by side", () => {
  it("every column is the engines' own figures, row for row", async () => {
    const { c, project } = await composed();
    const base = snapshotOf(project, c.metadataMap);
    const w = generateWhatIfs({ project, ctx: c, decision: null, opts: OPTS }).find((x) => x.id === "team:+1")!;
    const after = snapshotOf(w.project, c.metadataMap);
    const rows = compareScenarios([base, after].map((s) => ({ snapshot: s, answers: answerPractice(s.project, s.model, s.map) })));
    const fig = (s: typeof base) => (s.model.economics.status === "complete" ? s.model.economics.figures : null)!;
    const byId = (id: string) => rows.find((r) => r.id === id)!;
    expect(byId("profit").numbers).toEqual([fig(base).annual.operatingProfitCents, fig(after).annual.operatingProfitCents]);
    expect(byId("revenue").numbers).toEqual([fig(base).annual.revenueCents, fig(after).annual.revenueCents]);
    expect(byId("first-year").numbers).toEqual([firstYearOperatingCash(fig(base)), firstYearOperatingCash(fig(after))]);
    // An associate is paid, and their pay is its own line, apart from other costs.
    const pay = byId("clinician-pay");
    expect(pay.numbers[0]).toBe(0);
    expect(pay.numbers[1]).toBeGreaterThan(0);
    expect((byId("other-costs").numbers[1] ?? 0) + (pay.numbers[1] ?? 0)).toBe(fig(after).annual.totalExpensesCents);
    // Profit is revenue less every operating cost.
    expect(fig(after).annual.revenueCents - fig(after).annual.totalExpensesCents).toBe(byId("profit").numbers[1]);
  });

  it("a slower start changes the first year, not a full one, and says so first", async () => {
    const { c, project } = await composed();
    const before = snapshotOf(project, c.metadataMap);
    const slow = generateWhatIfs({ project, ctx: c, decision: null, opts: OPTS }).find((x) => x.id === "pace:slower");
    expect(slow).toBeTruthy();
    const after = snapshotOf(slow!.project, c.metadataMap);
    const fb = before.model.economics.status === "complete" ? before.model.economics.figures : null;
    const fa = after.model.economics.status === "complete" ? after.model.economics.figures : null;
    expect(fa!.annual.operatingProfitCents).toBe(fb!.annual.operatingProfitCents);
    expect(firstYearOperatingCash(fa!)).toBeLessThan(firstYearOperatingCash(fb!));
    const change = explainChange(before, after, "pace");
    expect(change.headline[0].text).toMatch(/less in the first 12 months$/);
    expect(change.headline[0].tone).toBe("worse");
    expect(change.lines.some((l) => l.topic === "money" && /first 12 months; a year at a full caseload is the same/.test(l.text))).toBe(true);
  });

  it("an established practice has no opening rows and no slower start to try", async () => {
    const { c, project } = await composed({ stage: "established" });
    const s = snapshotOf(project, c.metadataMap);
    const rows = compareScenarios([{ snapshot: s, answers: answerPractice(project, s.model, s.map) }]);
    expect(rows.some((r) => r.id === "to-open")).toBe(false);
    expect(generateWhatIfs({ project, ctx: c, decision: null, opts: OPTS }).some((x) => x.id === "pace:slower")).toBe(false);
  });
});

describe("a prescribing practice", () => {
  it("leaves malpractice not entered and withholds its money until its own visits and fees are set", async () => {
    const profile = { ...startingProfile("start", "psychiatrist") };
    expect(exampleAssumptions(profile).fixedMonthly.malpractice).toBeNull();
    const { c, project } = await composed(profile);
    const s = snapshotOf(project, c.metadataMap);
    const answers = answerPractice(project, s.model, s.map);
    expect(answers.withheld).toMatch(/visits a week and fees/);
    // Only what runs the practice is compared until then.
    const rows = compareScenarios([{ snapshot: s, answers }]);
    expect(rows.every((r) => r.group === "tools")).toBe(true);
    // Once the clinician sets them, the money is shown.
    const own = confirmAssumption(confirmAssumption(s.model.assumptions, "clinicians"), "payers");
    const mine = snapshotOf({ ...project, economics: own }, c.metadataMap);
    expect(answerPractice(mine.project, mine.model, mine.map).withheld).toBeNull();
  });

  it("a therapy practice is not withheld", async () => {
    const { c, project } = await composed();
    const s = snapshotOf(project, c.metadataMap);
    expect(answerPractice(project, s.model, s.map).withheld).toBeNull();
  });
});

describe("prices are a range of plans, never one plan claimed as the price", () => {
  it("each tool carries its lowest and highest published plan, and the totals bracket the real cost", async () => {
    const { c, project } = await composed();
    const s = snapshotOf(project, c.metadataMap);
    for (const l of s.model.cost.lines) if (l.monthlyCents !== null) expect(l.maxMonthlyCents ?? 0).toBeGreaterThanOrEqual(l.monthlyCents);
    expect(s.model.cost.knownMaxMonthlyCents).toBeGreaterThanOrEqual(s.model.cost.knownMonthlyCents);
    const software = compareScenarios([{ snapshot: s, answers: answerPractice(project, s.model, s.map) }]).find((r) => r.id === "software")!;
    if (s.model.cost.knownMaxMonthlyCents > s.model.cost.knownMonthlyCents) expect(software.values[0]).toMatch(/ to /);
  });
});

describe("a what-if changes only what it says", () => {
  it("adding a clinician keeps the tools; only work it opens is filled", async () => {
    const { c, project } = await composed();
    const before = new Set(project.assignments.map((a) => a.productSlug));
    const w = generateWhatIfs({ project, ctx: c, decision: null, opts: OPTS }).find((x) => x.id === "team:+1")!;
    for (const slug of before) expect(w.project.assignments.some((a) => a.productSlug === slug), slug).toBe(true);
  });
});

describe("choosing one tool", () => {
  it("each option is the whole practice with it, and every other tool stays", async () => {
    const { c, project } = await composed();
    const { current, options } = toolOptions(project, c, "ai_scribe", NOW);
    expect(options.length).toBeGreaterThan(0);
    const others = new Set(project.assignments.map((a) => a.productSlug).filter((s) => !current.includes(s)));
    for (const o of options) {
      expect(o.project.assignments.some((a) => a.productSlug === o.slug)).toBe(true);
      for (const slug of others) expect(o.project.assignments.some((a) => a.productSlug === slug)).toBe(true);
      expect(current).not.toContain(o.slug);
    }
    expect(new Set(options.map((o) => o.slug)).size).toBe(options.length);
  });

  it("compares an added tool against a platform's replacement, and a replacement leaves nothing it did open", async () => {
    const { c, project } = await composed({ roles: ["psychiatrist"], services: ["medication-management", "psychotherapy"], stage: "established" });
    const open = (p: PracticeProject) => deriveWorldState(p).objects.filter((o) => o.state === "unconfigured").map((o) => o.definition.objectId);
    for (const job of ["ai_scribe", "reception_calendar"] as const) {
      const { current, options } = toolOptions(project, c, job, NOW);
      for (const o of options) {
        if (o.replaces.length) expect(o.replaces.every((slug) => current.includes(slug))).toBe(true);
        for (const id of open(o.project)) expect(open(project), `${job} ${o.slug} opens ${id}`).toContain(id);
      }
      // The first two compared are one of each kind when both exist.
      const kinds = new Set(options.map((o) => o.replaces.length > 0));
      if (kinds.size === 2) expect(options[0].replaces.length > 0).not.toBe(options[1].replaces.length > 0);
    }
  });

  it("offers only parts of the work this practice has", async () => {
    const { project } = await composed();
    const world = deriveWorldState(project);
    const jobs = CHOOSABLE_JOBS.filter((id) => world.byId.has(id));
    expect(jobs.length).toBeGreaterThan(3);
    for (const id of jobs) expect(WORLD_OBJECTS[id].capabilityIds.some((cap) => isCapabilityApplicable(cap, project.profile))).toBe(true);
  });
});
