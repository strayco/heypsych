/**
 * The search catalog on the repo's real records: every entry links to a
 * page, people's words find the right pages, and a query that may mean
 * danger shows the crisis line first.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { buildSearchCatalog } from "../catalog";
import { isCrisisQuery, searchCatalog, type SearchEntry } from "../match";

let entries: SearchEntry[] = [];
beforeAll(async () => {
  entries = await buildSearchCatalog();
}, 60_000);

const top = (q: string) => searchCatalog(entries, q).flatMap((g) => g.entries)[0];
const hrefs = (q: string) => searchCatalog(entries, q).flatMap((g) => g.entries.map((e) => e.href));

describe("the search catalog", () => {
  it("covers every kind of page, once each, each with a link", () => {
    const kinds = new Set(entries.map((e) => e.kind));
    for (const k of ["condition", "symptom", "medication", "therapy", "software", "workflow", "page"]) expect(kinds.has(k as never), k).toBe(true);
    expect(new Set(entries.map((e) => e.href)).size).toBe(entries.length);
    for (const e of entries) expect(e.href.startsWith("/"), e.id).toBe(true);
  });

  it("finds a condition by its name, its abbreviation and the everyday word", () => {
    expect(top("ADHD")?.href).toBe("/conditions/attention-deficit-hyperactivity-disorder");
    expect(top("depression")?.href).toBe("/conditions/major-depressive-disorder");
    expect(hrefs("ptsd")).toContain("/conditions/posttraumatic-stress-disorder");
  });

  it("finds a medication by brand name and forgives a typo", () => {
    expect(hrefs("zoloft")).toContain("/treatments/sertraline-zoloft");
    expect(hrefs("sertaline")).toContain("/treatments/sertraline-zoloft");
  });

  it("finds therapies and practice work by their shorthand", () => {
    expect(hrefs("cbt")).toContain("/treatments/cognitive-behavioral-therapy");
    expect(hrefs("ai scribe")).toContain("/practice#ai-documentation-scribe");
  });

  it("reads everyday words as people mean them, not as the nearest spelling", () => {
    // "sad" is low mood or depression, never a paraphilia that happens to start with the same letters.
    expect(["/symptoms/low-mood", "/conditions/major-depressive-disorder"]).toContain(top("sad")?.href);
    expect(hrefs("sad").slice(0, 3).some((h) => /sadism/.test(h))).toBe(false);
    // Filler words do not steer the result: "therapy near me" is a search for therapy and where to find it.
    expect(["/find-support", "/treatments/therapy", "/tools"]).toContain(top("therapy near me")?.href);
  });

  it("answers a query that no one page holds by each of its words", () => {
    const found = hrefs("anxiety therapist");
    expect(found).toContain("/conditions/generalized-anxiety-disorder");
    expect(found).toContain("/find-support");
  });

  it("leads with the condition and its treatment options, never a ranked list of drugs", () => {
    const groups = searchCatalog(entries, "adhd");
    expect(groups[0].kind).toBe("condition");
    expect(groups.find((g) => g.kind === "condition-treatments")?.entries[0].href).toMatch(/^\/conditions\/attention-deficit-hyperactivity-disorder#treatment/);
    expect(groups.some((g) => g.kind === "medication")).toBe(false);
    // A named medicine is still found by name.
    expect(searchCatalog(entries, "methylphenidate")[0].entries[0].href).toMatch(/methylphenidate/);
  });

  it("lists a crisis line once", () => {
    const titles = searchCatalog(entries, "988").flatMap((g) => g.entries.map((e) => e.title.toLowerCase()));
    expect(titles.filter((t) => t === "988 suicide & crisis lifeline").length).toBeLessThanOrEqual(1);
  });

  it("puts the crisis line first for a query that may mean danger", () => {
    expect(isCrisisQuery("I want to die")).toBe(true);
    expect(isCrisisQuery("sleep")).toBe(false);
    expect(top("suicidal thoughts")?.href).toBe("/resources/support-community/immediate-crisis");
  });
});
