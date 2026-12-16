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
    expect(hrefs("ai scribe")).toContain("/explore#ai-documentation-scribe");
  });

  it("puts the crisis line first for a query that may mean danger", () => {
    expect(isCrisisQuery("I want to die")).toBe(true);
    expect(isCrisisQuery("sleep")).toBe(false);
    expect(top("suicidal thoughts")?.href).toBe("/resources/support-community/immediate-crisis");
  });
});
