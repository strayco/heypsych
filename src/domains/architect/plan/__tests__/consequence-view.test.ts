/**
 * A change read across the whole practice, on the real catalog: the stages
 * it reaches, the figures it moves and the six plain answers all come from
 * the engines' own explanation and models; nothing is estimated here.
 */
import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "../../services/architect-catalog";
import { createProject, PracticeProjectZ, type PracticeProfile, type PracticeProject } from "../../schemas/practice-project";
import { composeMove } from "../../services/architecture-moves";
import { buildArchitectureDecision } from "@/domains/decision/architecture-decision";
import { EQUAL_PRIORITIES } from "../../engines/architecture-optimizer";
import { ENTRIES, consequenceView, entryFromParam, entryOf, entryProfile, explainChange, planWhatIfs, snapshotOf, startingProfile, videoStart, videoStatus, videoStatusText, type ChangeKind } from "..";
import { planIncludes } from "../../engines/cost-engine";
import { confirmAssumption, exampleAssumptions, formatDollars, isEntered, markEntered } from "@/domains/practice-economics";

const NOW = "2026-12-15T00:00:00.000Z";
const KINDS: ChangeKind[] = ["change", "same", "cost", "gone", "takes", "unknown", "outcome"];

function practice(profile: Partial<PracticeProfile>): PracticeProject {
  const base = createProject({ id: "p", now: NOW });
  return { ...base, onboardingComplete: true, profile: { ...startingProfile("start"), ...profile } };
}

async function setup(profile: Partial<PracticeProfile>) {
  const c = await loadArchitectCatalog();
  const ctx = { metadataMap: c.metadataMap, displayMap: c.displayMap };
  const project = composeMove(practice(profile), ctx, NOW)!.project;
  const before = snapshotOf(project, c.metadataMap);
  const decision = buildArchitectureDecision({ project, metadataMap: c.metadataMap, displayMap: c.displayMap, catalogVersion: "test", now: NOW, priorities: EQUAL_PRIORITIES });
  const plans = planWhatIfs({ project, ctx, decision, opts: { compose: true, now: NOW } });
  const view = (id: string) => {
    const plan = plans.find((p) => p.id === id);
    if (!plan) throw new Error(`no what-if ${id}`);
    const w = plan.build();
    const after = snapshotOf(w.project, c.metadataMap);
    const change = explainChange(before, after, w.kind);
    return { change, after, view: consequenceView(before, after, change, w.kind, { metadataMap: c.metadataMap }) };
  };
  return { plans, view };
}

const group = (v: ReturnType<typeof consequenceView>, id: string) => v.groups.find((g) => g.id === id)!.lines;

describe("every line of an explanation says what it is", () => {
  it("tags each line of every what-if with a kind", async () => {
    const { plans, view } = await setup({ payment: "cash", delivery: "hybrid" });
    expect(plans.length).toBeGreaterThan(5);
    for (const p of plans) {
      for (const line of view(p.id).change.lines) expect(KINDS).toContain(line.kind);
    }
  });
});

describe("taking insurance, read across the practice", () => {
  it("reaches Intake and Billing, with the claims work, the payer mix, later money, credentialing and the example rate", async () => {
    const { view } = await setup({ payment: "cash", delivery: "in-person", stage: "established" });
    const { view: v } = view("payment:both");
    expect(v.isEmpty).toBe(false);
    // Where the work is done in a client's path, from each capability's lifecycle stage: benefits are
    // checked at intake (an access-stage capability) though the billing system does it; claims, the
    // clearinghouse and denials are billing. Nothing in the records reaches Operations.
    expect(v.stages.filter((s) => s.affected).map((s) => s.stageId)).toEqual(["welcome", "paid"]);
    expect(v.stages.find((s) => s.stageId === "welcome")!.notes).toEqual(["Adds eligibility checks"]);
    expect(v.stages.find((s) => s.stageId === "paid")!.notes[0]).toMatch(/^Adds insurance claims/);
    expect(v.stages.find((s) => s.stageId === "run")!.affected).toBe(false);
    // The function is still marked once, with all of its new work.
    expect(v.stations.billing_ledger).toMatch(/insurance claims.*eligibility checks/);
    expect(group(v, "changes").join(" ")).toMatch(/Billing now includes insurance claims/);
    expect(group(v, "changes").some((l) => /insurers at \$110 a session \(an example\)/.test(l))).toBe(true);
    expect(group(v, "changes").some((l) => /Money arrives later: insurers pay 1 month after the session/.test(l))).toBe(true);
    expect(group(v, "same")[0]).toBe("Access, Care and Operations stay as they are.");
    expect(group(v, "same").some((l) => /^The same caseload/.test(l))).toBe(true);
    // The atlas's own record, not new wording.
    expect(group(v, "takes").some((l) => /^Payer credentialing with each plan you join: billing an insurer requires being credentialed with that insurer first\.$/.test(l))).toBe(true);
    expect(group(v, "unknown").some((l) => /insurance rate \(\$110 a session\) is an example/.test(l))).toBe(true);
    // A billing service at the example rate is a new cost; card fees fall with fewer private-pay sessions.
    expect(group(v, "costs").some((l) => /^Billing service: \$[\d,]+ a year \(6% of insurance collections\)\.$/.test(l))).toBe(true);
    expect(v.groups.find((g) => g.id === "costs")!.title).toBe("What costs more, and less");
    const profit = v.figures.find((f) => f.id === "profit")!;
    expect(profit.tone).toBe("worse");
    expect(profit.delta).toMatch(/less$/);
    expect(v.figures.find((f) => f.id === "break-even")!.tone).toBe("worse");
    // Outcomes are the engine's sentences, with their cause.
    expect(v.outcomes.join(" ")).toMatch(/at the example insurance rate of \$110 a session/);
  });
});

describe("seeing clients online", () => {
  it("online only drops office rent and lowers what opening takes", async () => {
    const { view } = await setup({ payment: "cash", delivery: "hybrid" });
    const { view: v } = view("delivery:telehealth");
    expect(v.stages.filter((s) => s.affected).map((s) => s.stageId)).toEqual(["care", "run"]);
    expect(group(v, "gone").some((l) => /^Office rent: \$[\d,]+ a year\.$/.test(l))).toBe(true);
    expect(v.figures.find((f) => f.id === "open")!.tone).toBe("better");
    expect(v.groups.find((g) => g.id === "costs")!.title).toBe("What costs less");
  });

  it("starting video is an operational change: the subscription finding, stated even when it is nothing, and the work it takes", async () => {
    const { view } = await setup({ payment: "cash", delivery: "in-person", stage: "established" });
    const { view: v } = view("delivery:hybrid");
    expect(v.isEmpty).toBe(false);
    // The money in the model does not move, and the view says so rather than inventing a cost.
    expect(v.figures).toEqual([]);
    expect(group(v, "same")[0]).toBe("The money in the model stays as it is: the same caseload, fees and software.");
    const subscription = group(v, "costs")[0];
    // Grounded in the plan the setup is priced on (the cost engine's), named when cheaper plans were ruled out.
    expect(subscription).toMatch(/^No new subscription cost: .+ already includes? video sessions (in the plans? HeyPsych prices|on its .+ plan, the one HeyPsych prices)\.$|^Video is a paid add-on in /);
    const takes = group(v, "takes").join(" ");
    expect(takes).toMatch(/Equipment:/);
    expect(takes).toMatch(/Booking:/);
    expect(takes).toMatch(/Notes: record in each session/);
    // The atlas's own requirement for video tools.
    expect(takes).toMatch(/business associate agreement/);
    expect(v.stations.telehealth_display).toMatch(/Starts being used/);
    expect(v.stages.find((s) => s.stageId === "care")!.affected).toBe(true);
  });
});

describe("a plan that video moves", () => {
  it("is the finding, read from the cost engine's priced plan before and after, never “no new subscription cost”", async () => {
    const c = await loadArchitectCatalog();
    // Luminello records a plan that leaves video out; it does the practice's work except video, then the
    // same with video and the practice seeing clients online.
    const sp = c.metadataMap.get("luminello")!;
    const caps = sp.capabilities.filter((x) => x.capabilityId !== "telehealth" && !x.requiresAddon).map((x) => x.capabilityId);
    const assign = (ids: typeof caps) => [{ productSlug: "luminello", productName: "Luminello", capabilityIds: ids, source: "selected" as const, assignedAt: NOW, needsReview: false }];
    const base = practice({ payment: "cash", delivery: "in-person", stage: "established" });
    const before = snapshotOf({ ...base, assignments: assign(caps) }, c.metadataMap);
    const after = snapshotOf({ ...base, profile: { ...base.profile, delivery: "hybrid" }, assignments: assign([...caps, "telehealth"]) }, c.metadataMap);
    const was = before.model.cost.lines.find((l) => l.productSlug === "luminello")!;
    const now = after.model.cost.lines.find((l) => l.productSlug === "luminello")!;
    // The record's own plan limits rule out a plan without video once the setup gives it video.
    expect(now.plan).toBeDefined();
    expect(planIncludes(sp, now.plan!, "telehealth")).toBe(true);
    expect(was.plan === now.plan && was.monthlyCents === now.monthlyCents).toBe(false);
    const start = videoStart(before, after, c.metadataMap)!;
    expect(start.subscription).not.toMatch(/No new subscription cost/);
    expect(start.subscription).toMatch(/^Video sessions (move|put|change what) Luminello/);
    expect(start.subscription).toContain(now.plan!);
    if (now.monthlyCents !== null) expect(start.subscription).toContain(formatDollars(now.monthlyCents));
    if (was.monthlyCents !== null && now.monthlyCents !== null) expect(start.subscription).toContain(formatDollars(was.monthlyCents));
    // The function's own status names the plan it is priced on.
    expect(videoStatusText(videoStatus(after, c.metadataMap))).toContain(`on its ${now.plan} plan, the one HeyPsych prices`);
  });
});

describe("conditions to match, from the engine", () => {
  it("the insurer rate and the caseload that would earn what private pay does are exact, and are conditions", async () => {
    const { computeEconomics, conditionsToMatch, exampleAssumptions: ex } = await import("@/domains/practice-economics");
    const tech = { knownMonthlyCents: 18_800, unpricedCount: 0, toolCount: 3 };
    const cash = ex({ ...startingProfile("start"), payment: "cash" });
    const both = ex({ ...startingProfile("start"), payment: "both" });
    const target = (computeEconomics(cash, tech) as { status: "complete"; figures: { annual: { operatingProfitCents: number } } }).figures.annual.operatingProfitCents;
    const c = conditionsToMatch(both, tech, target);
    expect(c.insuranceRateCents).not.toBeNull();
    const atRate = computeEconomics({ ...both, payers: both.payers.map((p) => (p.kind === "insurance" ? { ...p, ratePerSessionCents: c.insuranceRateCents! } : p)) }, tech);
    if (atRate.status !== "complete") throw new Error("invalid");
    // Rounded to the dollar: within a dollar a session over a year's sessions.
    expect(Math.abs(atRate.figures.annual.operatingProfitCents - target)).toBeLessThan(100 * 1200);
    expect(c.heldSessionsPerWeek).toBeGreaterThan(c.heldSessionsNow!);
  });
});

describe("adding a clinician", () => {
  it("reaches Care and Operations and counts the new clinician's pay as a cost", async () => {
    const { view } = await setup({ payment: "cash", delivery: "hybrid" });
    const { view: v } = view("team:+1");
    const lit = v.stages.filter((s) => s.affected).map((s) => s.stageId);
    expect(lit).toContain("care");
    expect(lit).toContain("run");
    expect(group(v, "costs").some((l) => /pay: \$[\d,]+ a year \(60% of what their sessions collect\)\.$/.test(l))).toBe(true);
    expect(v.figures.find((f) => f.id === "profit")!.tone).toBe("better");
  });
});

describe("entries", () => {
  it("are stored as one of the five intentions plus a focus, and come back as themselves", () => {
    for (const e of ENTRIES) {
      const plan = { intention: e.intention, startedAt: NOW, ...(e.focus ? { focus: e.focus } : {}) };
      expect(PracticeProjectZ.shape.plan.safeParse(plan).success).toBe(true);
      expect(entryOf(plan).id).toBe(e.id);
    }
    // An older saved plan, and the older link, open Improve my practice.
    expect(entryOf({ intention: "software" }).id).toBe("improve");
    expect(entryFromParam("software")?.id).toBe("improve");
    expect(entryFromParam("insurance")?.id).toBe("insurance");
    expect(entryFromParam("nonsense")).toBeNull();
  });

  it("open the practice their question implies, and the change they lead with exists for it", async () => {
    const c = await loadArchitectCatalog();
    const ctx = { metadataMap: c.metadataMap, displayMap: c.displayMap };
    expect(entryProfile(ENTRIES.find((e) => e.id === "group")!).providerCount).toBe(3);
    for (const e of ENTRIES.filter((x) => x.lead.length && !x.lead[0].startsWith("option:") && !x.lead[0].startsWith("tools:"))) {
      const project = composeMove({ ...practice({}), profile: entryProfile(e) }, ctx, NOW)!.project;
      const ids = planWhatIfs({ project, ctx, decision: null, opts: { compose: true, now: NOW } }).map((p) => p.id);
      expect(ids).toContain(e.lead[0]);
    }
  });
});

describe("provenance one value at a time", () => {
  it("marks values the clinician typed, and reads older saves by their group", () => {
    const a = exampleAssumptions(startingProfile("start"));
    expect(isEntered(a, "fixedMonthly.rent", "rent")).toBe(false);
    const typed = markEntered(confirmAssumption(a, "payers"), ["payers.private-pay.ratePerSessionCents"]);
    expect(isEntered(typed, "payers.private-pay.ratePerSessionCents", "payers")).toBe(true);
    // Its group is confirmed for the engine, but the value beside it was never typed.
    expect(isEntered(typed, "payers.private-pay.collectionRate", "payers")).toBe(false);
    // Saved before values were tracked: the group's confirmation is all there is.
    expect(isEntered(confirmAssumption(a, "rent"), "fixedMonthly.rent", "rent")).toBe(true);
  });
});
