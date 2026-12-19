/**
 * The workspace's words, on the real catalog: a previewed change comes to
 * one figure from the economics engine, the domains the consequence view
 * says it reaches (never more), what it takes and what is not known; the
 * practice's first unresolved function; and the room for each kind of
 * practice. Nothing here is estimated or invented.
 */
import { describe, expect, it } from "vitest";
import { loadArchitectCatalog } from "../../services/architect-catalog";
import { createProject, type PracticeProject } from "../../schemas/practice-project";
import { composeMove, fillOpenMove } from "../../services/architecture-moves";
import { buildArchitectureDecision } from "@/domains/decision/architecture-decision";
import { EQUAL_PRIORITIES } from "../../engines/architecture-optimizer";
import { consequenceView, domainStatus, entry, entryProfile, explainChange, firstUnresolved, planWhatIfs, previewSummary, RING, snapshotOf, toolOptions, unresolvedIn, unresolvedItems, type PracticeSnapshot } from "..";
import { isCapabilityExpected } from "../../adapters/profile-to-fingerprint";
import { formatDollars, monthlyOperatingProfitCents, type EconomicsFigures } from "@/domains/practice-economics";
import { environmentFor } from "@/lib/illustrations/practice-environments";

const NOW = "2026-12-15T00:00:00.000Z";

async function example() {
  const c = await loadArchitectCatalog();
  const ctx = { metadataMap: c.metadataMap, displayMap: c.displayMap };
  const e = entry("start");
  const base: PracticeProject = { ...createProject({ id: "p", now: NOW }), onboardingComplete: true, profile: entryProfile(e, "therapist"), plan: { intention: e.intention, startedAt: NOW } };
  const project = composeMove(base, ctx, NOW)!.project;
  const before = snapshotOf(project, c.metadataMap);
  const decision = buildArchitectureDecision({ project, metadataMap: c.metadataMap, displayMap: c.displayMap, catalogVersion: "test", now: NOW, priorities: EQUAL_PRIORITIES });
  const plans = planWhatIfs({ project, ctx, decision, opts: { compose: true, now: NOW } });
  const summary = (id: string) => {
    const plan = plans.find((p) => p.id === id);
    if (!plan) throw new Error(`no what-if ${id}`);
    const w = plan.build();
    const after = snapshotOf(w.project, c.metadataMap);
    const change = explainChange(before, after, w.kind);
    const view = consequenceView(before, after, change, w.kind, { metadataMap: c.metadataMap });
    return { s: previewSummary({ id, kind: w.kind, name: id, before, after, view, withheld: false }), after, view };
  };
  return { before, plans, summary };
}

const figures = (s: PracticeSnapshot) => (s.model.economics.status === "complete" ? s.model.economics.figures : null) as EconomicsFigures;

describe("the model's domains", () => {
  it("sit clockwise from Access: Intake, Billing, Operations, Care", () => {
    expect(RING).toEqual(["found", "welcome", "paid", "run", "care"]);
  });
});

describe("a month at a full caseload", () => {
  it("is the engine's year in twelve months, to the whole dollar", () => {
    const f = { annual: { operatingProfitCents: 16112269 } } as EconomicsFigures;
    expect(monthlyOperatingProfitCents(f)).toBe(1342700);
  });
});

describe("taking insurance, previewed", () => {
  it("states the held caseload, the engine's monthly figure and only the domains the records reach", async () => {
    const { before, summary } = await example();
    const { s, after, view } = summary("payment:both");
    expect(s.title).toBe("Accept insurance");
    expect(s.assumption).toBe(`Keep the same ${figures(before).volume.deliveredPerWeek} sessions a week.`);
    const now = monthlyOperatingProfitCents(figures(before));
    const next = monthlyOperatingProfitCents(figures(after));
    expect(s.figure).toMatchObject({ label: "Monthly operating profit", now: formatDollars(now), next: formatDollars(next), tone: "worse" });
    // Says what moves: profit, signed (never "$… less", which reads as a saving).
    expect(s.figure!.delta).toBe(`Profit −${formatDollars(now - next)} a month`);
    expect(s.figure!.basis).toMatch(/before your own pay and tax/);
    // Never "net income": the figure is operating profit before the owner's pay and tax.
    expect(JSON.stringify(s)).not.toMatch(/net income/i);
    // Exactly the consequence view's domains, clockwise: Intake, then Billing. No Operations row.
    expect(s.rows.map((r) => r.stageId)).toEqual(["welcome", "paid"]);
    expect(s.rows.map((r) => r.stageId)).toEqual(RING.filter((id) => view.stages.find((x) => x.stageId === id)?.affected));
    expect(s.rows[0].text).toBe("Adds eligibility checks");
    expect(s.uncertain).toMatch(/is an example/);
    expect(s.work).toEqual(["payer credentialing with each plan you join"]);
    expect(s.legend).toBe("Changes with insurance");
  });
});

describe("the calculation adds up", () => {
  it("every difference is the difference of the figures shown, and collected plus late fees less expenses is the profit", async () => {
    const { summary } = await example();
    const dollars = (t: string) => Number(t.replace(/[^0-9]/g, "")) * (t.trim().startsWith("−") ? -1 : 1);
    for (const id of ["payment:both", "team:+1", "delivery:telehealth"]) {
      const { view } = summary(id);
      for (const f of view.figures) {
        if (!f.delta || f.delta === "No change") continue;
        expect(dollars(f.delta), `${id} ${f.label}`).toBe(Math.abs(dollars(f.next) - dollars(f.now)));
      }
      const row = (fid: string) => view.figures.find((f) => f.id === fid);
      const profit = row("profit");
      const collected = row("collected");
      const expenses = row("expenses");
      const late = row("late-fees");
      // Whenever profit moves, the rows that make it are there, and they add up (to the dollar, rounding aside).
      if (profit) {
        expect(collected && expenses, `${id}: collected and expenses shown beside profit`).toBeTruthy();
        const lateNow = late ? dollars(late.now) : 0;
        expect(Math.abs(dollars(collected!.now) + lateNow - dollars(expenses!.now) - dollars(profit.now))).toBeLessThanOrEqual(1);
        const lateNext = late ? dollars(late.next) : 0;
        expect(Math.abs(dollars(collected!.next) + lateNext - dollars(expenses!.next) - dollars(profit.next))).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("offering telehealth, previewed", () => {
  it("states the subscription finding and the work it takes, though no money moves", async () => {
    const { summary } = await example();
    const { s } = summary("delivery:hybrid");
    expect(s.title).toBe("Offer telehealth");
    expect(s.figure!.delta).toBe("Profit unchanged");
    expect(s.finding).toMatch(/^No new subscription cost: |^Video is a paid add-on/);
    expect(s.work).toEqual(expect.arrayContaining(["equipment", "booking", "notes"]));
    expect(s.rows.map((r) => r.stageId)).toEqual(["care"]);
    expect(s.legend).toBe("Changes with telehealth");
  });
});

describe("adding a clinician, previewed", () => {
  it("names the new clinician's caseload and pay from the model's assumptions", async () => {
    const { summary } = await example();
    const { s, after } = summary("team:+1");
    const added = after.model.assumptions.clinicians.find((g) => g.pay.kind !== "owner")!;
    expect(s.assumption).toContain(`at ${added.sessionsPerWeek} sessions a week`);
    expect(s.assumption).toMatch(/paid \d+% of what they collect/);
    // A step says what it is, not when: "sign up with …", never "before you open".
    expect(s.work.every((w) => !/^before you open$/i.test(w))).toBe(true);
    expect(s.work.some((w) => /^sign up with /.test(w))).toBe(true);
    expect(s.figure!.tone).toBe("better");
  });
});

describe("a slower start, previewed", () => {
  it("moves the first year's cash, not a year at a full caseload", async () => {
    const { summary } = await example();
    const { s } = summary("pace:slower");
    expect(s.figure!.label).toBe("Operating cash, first 12 months");
    expect(s.figure!.delta).toMatch(/^Operating cash −\$[\d,]+ in the first year$/);
    expect(s.assumption).toMatch(/^The caseload takes \d+ months to fill instead of \d+\.$/);
  });
});

describe("the practice now", () => {
  it("keeps one list of what is still to decide, in a client's order, the list every domain counts", async () => {
    const c = await loadArchitectCatalog();
    const { before } = await example();
    // Without its bookkeeping tool, the practice has at least one function nothing does.
    const accounting = before.map.stations.find((s) => s.objectId === "accounting_folder")!.carriers;
    const project = { ...before.project, assignments: before.project.assignments.filter((a) => !accounting.includes(a.productSlug)) };
    for (const map of [before.map, snapshotOf(project, c.metadataMap).map]) {
      const items = unresolvedItems(map);
      expect(items.map((u) => u.objectId)).toEqual(map.stages.flatMap((st) => unresolvedIn(st).map((s) => s.objectId)));
      expect(firstUnresolved(map)).toEqual(items[0] ?? null);
      for (const st of map.stages) {
        const n = items.filter((u) => u.stageId === st.id).length;
        expect(domainStatus(st)).toBe(n === 0 ? "Covered" : n === 1 ? "1 thing to decide" : `${n} things to decide`);
      }
    }
    expect(unresolvedItems(snapshotOf(project, c.metadataMap).map).map((u) => u.objectId)).toContain("accounting_folder");
  });

  it("never leaves insurance coding or patient financing to decide in a private-pay practice", async () => {
    const c = await loadArchitectCatalog();
    const { before } = await example();
    expect(before.project.profile.payment).toBe("cash");
    const missing = before.map.stations.flatMap((s) => s.missingCapabilityIds);
    expect(missing).not.toContain("coding");
    expect(missing).not.toContain("patient-financing");
    // Nor does covering what is open bring in a tool for either.
    const ctx = { metadataMap: c.metadataMap, displayMap: c.displayMap };
    const fill = fillOpenMove(before.project, ctx, NOW);
    const added = fill ? fill.project.assignments.filter((a) => !before.project.assignments.includes(a)).flatMap((a) => a.capabilityIds) : [];
    expect(added).not.toContain("coding");
    expect(added).not.toContain("patient-financing");
    // Taking insurance makes coding work that matters.
    const insured = snapshotOf({ ...before.project, profile: { ...before.project.profile, payment: "insurance" } }, c.metadataMap);
    const billing = insured.map.stations.find((s) => s.objectId === "billing_ledger");
    if (billing && billing.carriers.length && billing.state === "partial") expect(billing.missingCapabilityIds.length).toBeGreaterThan(0);
    expect(isCapabilityExpected("coding", insured.project.profile)).toBe(true);
    expect(isCapabilityExpected("coding", before.project.profile)).toBe(false);
  });
});

describe("the questions a plan starts from", () => {
  it("never open the same preview for “Reduce admin work” and “Improve my practice”", () => {
    const admin = entry("admin").lead;
    expect(entry("improve").lead.filter((id) => admin.includes(id))).toEqual([]);
  });

  it("open “Replace software” on the choice, with nothing previewed for the clinician", () => {
    expect(entry("choose-tool").lead).toEqual([]);
  });
});

describe("replacing a tool", () => {
  it("says a replacement when the new tool takes the work over from one that stays", async () => {
    const c = await loadArchitectCatalog();
    const ctx = { metadataMap: c.metadataMap, displayMap: c.displayMap };
    const { before } = await example();
    let checked = 0;
    for (const job of ["ai_scribe", "reception_calendar", "clinical_computer"] as const) {
      const choice = toolOptions(before.project, ctx, job, NOW);
      for (const o of choice.options) {
        for (const slug of o.takesFrom) {
          // It stays in the practice for its other work, and no longer does this one.
          expect(o.project.assignments.some((a) => a.productSlug === slug)).toBe(true);
          expect(o.replaces).not.toContain(slug);
          expect(o.phrase).toMatch(/ instead of /);
          const after = snapshotOf(o.project, c.metadataMap);
          const change = explainChange(before, after, "tools");
          expect(change.lines.some((l) => l.topic === "tools" && / replaces /.test(l.text))).toBe(true);
          const view = consequenceView(before, after, change, "option", { metadataMap: c.metadataMap });
          expect(view.stages.flatMap((s) => s.notes).some((n) => / replaces /.test(n))).toBe(true);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("the room at the centre", () => {
  it("is the consulting room for a practice with an office, and no room for one seen only online", () => {
    const base = { roles: ["therapist" as const], services: ["psychotherapy" as const], providerCount: 1, size: "solo" as const };
    expect(environmentFor({ ...base, delivery: "in-person" }).id).toBe("solo-therapy");
    expect(environmentFor({ ...base, delivery: "hybrid" }).art?.alt).toMatch(/^An illustrated therapy room/);
    const online = environmentFor({ ...base, delivery: "telehealth" });
    expect(online.art).toBeNull();
    expect(online.caption).toBe("Seen online");
    const psychiatry = environmentFor({ ...base, roles: ["psychiatrist"], services: ["medication-management"], delivery: "in-person" });
    expect(psychiatry.id).toBe("psychiatry");
    expect(psychiatry.drawn).toBe(false);
    expect(environmentFor({ ...base, providerCount: 3, size: "2-5", delivery: "in-person" }).id).toBe("group");
  });
});
