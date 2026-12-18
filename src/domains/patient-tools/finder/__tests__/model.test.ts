import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";
import type { DigitalToolV3 } from "@/lib/schemas/digital-tool-v3";
import {
  CARE_GROUPS,
  NEEDS,
  filterApps,
  isClinicianFacing,
  isCrisisTool,
  isListable,
  isNeed,
  kindOf,
  optionCounts,
  payOf,
  pickOrder,
  pickOrderFor,
  picksByGroup,
  pricePublished,
  toFinderApp,
  type FinderApp,
} from "../model";
import { CARE_NEEDS } from "../../needs";
import { compareRows } from "../../compare/model";

const DIR = join(process.cwd(), "data/resources/tools");
const tools: DigitalToolV3[] = readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(join(DIR, f), "utf-8")) as DigitalToolV3)
  .filter(isListable);
const apps = tools.filter((t) => !isCrisisTool(t) && !isClinicianFacing(t)).map((t) => toFinderApp(t));

describe("patient app finder (real catalog)", () => {
  it("never offers crisis lines or clinician-facing tools as apps", () => {
    const slugs = new Set(apps.map((a) => a.slug));
    for (const s of ["988-suicide-lifeline", "crisis-text-line", "blueprint", "greenspace-health", "wysa-copilot"]) {
      expect(slugs.has(s)).toBe(false);
    }
    for (const s of ["headspace", "talkspace", "mindshift-cbt"]) expect(slugs.has(s)).toBe(true);
  });

  it("gives every app at least one kind of help and one way to pay", () => {
    for (const a of apps) {
      expect(a.help.length).toBeGreaterThan(0);
      expect(a.pay.length).toBeGreaterThan(0);
    }
  });

  it("filters only on facts in the record", () => {
    const res = filterApps(apps, { need: "anxiety-stress", help: "self-guided", pay: "free" });
    expect(res.length).toBeGreaterThan(0);
    for (const a of res) {
      expect(a.needs).toContain("anxiety-stress");
      expect(a.help).toContain("self-guided");
      expect(a.pay).toContain("free");
    }
  });

  it("orders apps anyone can sign up for ahead of employer-only ones", () => {
    const res = filterApps(apps, { need: "find-support", help: null, pay: null });
    const firstClosed = res.findIndex((a) => !a.open);
    const lastOpen = res.map((a) => a.open).lastIndexOf(true);
    if (firstClosed !== -1) expect(lastOpen).toBeLessThan(firstClosed);
  });

  it("counts match what each option would show", () => {
    const counts = optionCounts(apps, { need: "sleep", help: null, pay: null });
    for (const n of NEEDS) {
      expect(counts.need[n.id]).toBe(filterApps(apps, { need: n.id, help: null, pay: null }).length);
    }
  });

  it("maps enterprise pricing to work or school, not self-pay", () => {
    expect(payOf({ model: "enterprise", free_tier: false } as DigitalToolV3["pricing"])).toEqual(["employer"]);
  });

  it("compares two apps without picking a winner", () => {
    const a = tools.find((t) => t.slug === "calm")!;
    const b = tools.find((t) => t.slug === "headspace")!;
    const rows = compareRows(a, b);
    expect(rows.length).toBeGreaterThan(5);
    // No verdict rows or verdict labels; record text like "sleep better" is fine.
    expect(rows.some((r) => /winner|verdict|better|best/i.test(r.label))).toBe(false);
    expect(rows.some((r) => /\bwinner\b/i.test(`${r.a} ${r.b}`))).toBe(false);
  });

  it("never offers discontinued apps or merged duplicates", () => {
    const slugs = new Set(apps.map((a) => a.slug));
    for (const s of ["woebot", "sanvello", "ginger", "cerebral-care", "done"]) expect(slugs.has(s)).toBe(false);
    for (const s of ["wysa", "finch", "how-we-feel"]) expect(slugs.has(s)).toBe(true);
  });

  it("names every option's kind of help, and never calls an app a therapist", () => {
    for (const t of tools.filter((x) => !isCrisisTool(x) && !isClinicianFacing(x))) {
      const kind = kindOf(t);
      if (kind === "self-guided") {
        expect(t.tool_types.includes("therapy-platform"), t.slug).toBe(false);
        expect(t.tool_types.includes("psychiatry-platform"), t.slug).toBe(false);
      }
      if (kind === "psychiatry" || kind === "therapy-psychiatry") expect(toFinderApp(t).help).toContain("prescriber");
    }
    const kinds = new Set(apps.map((a) => a.kind));
    for (const k of ["self-guided", "therapy", "psychiatry"]) expect(kinds.has(k as FinderApp["kind"])).toBe(true);
  });

  it("gives every option one complete line, never cut with an ellipsis", () => {
    for (const a of apps) {
      expect(a.line.length, a.slug).toBeGreaterThan(19);
      expect(a.line.endsWith("…"), a.slug).toBe(false);
      expect(a.summary?.endsWith("…") ?? false, a.slug).toBe(false);
      expect(a.cost, a.slug).not.toMatch(/^\$0\b|^Paid$/);
    }
  });

  it("says when a price is not published instead of inventing one", () => {
    expect(pricePublished({ model: "subscription", free_tier: false, starting_price: "Copay with insurance; self-pay price not published" } as Parameters<typeof pricePublished>[0])).toBe(false);
    expect(pricePublished({ model: "free", free_tier: false } as Parameters<typeof pricePublished>[0])).toBe(true);
    expect(pricePublished({ model: "subscription", free_tier: false, starting_price: "$69.99/year" } as Parameters<typeof pricePublished>[0])).toBe(true);
    const unpriced = toFinderApp({ ...tools.find((t) => t.slug === "talkspace")!, pricing: { model: "subscription", free_tier: false } });
    expect(unpriced.cost).toBe("Price not published");
  });

  it("orders by research, then a published price, then privacy, and never by popularity", () => {
    const base = apps.find((a) => a.slug === "headspace")!;
    const strong = { ...base, slug: "a", name: "Zed", evidence: "Strong research support" as const, privacy: "D" };
    const none = { ...base, slug: "b", name: "Abe", evidence: null, privacy: "A+" };
    expect([none, strong].sort(pickOrder).map((a) => a.slug)).toEqual(["a", "b"]);
    const priced = { ...base, slug: "c", name: "Zoe", evidence: "Early research" as const, pricePublished: true, privacy: "F" };
    const unpriced = { ...base, slug: "d", name: "Ada", evidence: "Early research" as const, pricePublished: false, privacy: "A+" };
    expect([unpriced, priced].sort(pickOrder).map((a) => a.slug)).toEqual(["c", "d"]);
    // Regular care before intensive programs, whatever the research.
    const iop = { ...strong, slug: "e", notFirstStop: true };
    expect([iop, none].sort(pickOrder).map((a) => a.slug)).toEqual(["b", "e"]);
  });

  it("puts options made mainly for a need first on its own list", () => {
    const sleep = apps.filter((a) => a.needs.includes("sleep")).sort(pickOrderFor("sleep"));
    const firstOther = sleep.findIndex((a) => a.needs[0] !== "sleep");
    const lastMain = sleep.map((a) => a.needs[0] === "sleep").lastIndexOf(true);
    if (firstOther !== -1) expect(lastMain).toBeLessThan(firstOther);
  });

  it("offers a few from each kind of help a need has, in the fixed group order", () => {
    for (const entry of CARE_NEEDS) {
      const inScope = apps.filter(entry.matches);
      const need = isNeed(entry.id) ? entry.id : null;
      const groups = picksByGroup(inScope, 2, need);
      expect(groups.map((g) => g.group.id)).toEqual(CARE_GROUPS.map((g) => g.id).filter((id) => groups.some((x) => x.group.id === id)));
      for (const g of groups) {
        expect(g.picks.length).toBeLessThanOrEqual(2);
        expect(g.picks.every((p) => g.group.kinds.includes(p.kind))).toBe(true);
        expect(g.picks).toEqual([...inScope.filter((a) => g.group.kinds.includes(a.kind))].sort(pickOrderFor(need)).slice(0, 2));
      }
      expect(groups.reduce((n, g) => n + g.total, 0)).toBe(inScope.length);
    }
  });
});
