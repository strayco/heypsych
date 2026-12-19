/**
 * The condition reference adapters on every condition record: the clinical
 * detail reads as words (never data keys, never "undefined"), keeps only
 * trusted links, takes codes only from classification; the review line never
 * claims a review the record does not show; everyday tools follow their
 * stated rule and never include care platforms or prescribed products.
 */
import { describe, expect, it } from "vitest";
import { getAllLocal } from "@/lib/data/local-queries";
import { classificationOf } from "@/domains/conditions/classification";
import { linkConditions } from "@/domains/conditions/experience/related";
import { frequencies } from "@/domains/conditions/experience/model";
import { assessmentSteps } from "../condition-visuals";
import {
  beyondTheFigures,
  clinicalDetail,
  criteriaOf,
  everydayTools,
  frequencyFigures,
  guideRecord,
  guidesFor,
  pathwayOfQuestion,
  questionsByPathway,
  questionsOf,
  reviewLine,
  screenerFor,
  trustedLinks,
  whoAssesses,
  type ClinicalBlock,
  type ToolCandidate,
} from "../condition-reference";

const conditions = getAllLocal().filter((e) => e.type === "condition");
const BAD_TEXT = /\b(undefined|null|NaN)\b|\[object Object\]/;
const RAW_KEY = /_|^[a-z]+[A-Z]/;

function texts(block: ClinicalBlock): string[] {
  switch (block.kind) {
    case "text":
      return [block.text];
    case "list":
      return block.items;
    case "criteria":
      return block.items.flatMap((c) => [c.text, ...c.parts]);
    case "fields":
      return block.items.flatMap((f) => [f.label, f.text ?? "", ...f.items]);
    case "entries":
      return block.items.flatMap((e) => [e.title, ...e.body.flatMap((p) => [p.label ?? "", p.text])]);
    case "codes":
      return block.items.flatMap((c) => [c.label, c.code]);
    case "links":
      return block.items.map((l) => l.name);
    case "references":
      return block.items.map((r) => r.text);
  }
}

describe("clinical detail, on every record", () => {
  it("is words, with unique anchors, trusted links only and codes from classification", () => {
    expect(conditions.length).toBeGreaterThan(100);
    for (const c of conditions) {
      const content = (c.data ?? {}) as Record<string, unknown>;
      const metadata = (c.metadata ?? {}) as Record<string, unknown>;
      const sections = clinicalDetail(content, metadata, { treatmentSlugs: new Set(), linkCondition: (n) => linkConditions(n, c.slug) });
      expect(sections.length, c.slug).toBeGreaterThan(2);
      const ids = sections.map((s) => s.id);
      expect(new Set(ids).size, `${c.slug} anchors`).toBe(ids.length);
      for (const s of sections) {
        expect(s.blocks.length, `${c.slug} ${s.id}`).toBeGreaterThan(0);
        for (const { label, block } of s.blocks) {
          if (label) expect(label, `${c.slug} ${s.id} label`).not.toMatch(RAW_KEY);
          for (const t of texts(block)) {
            expect(t, `${c.slug} ${s.id}`).not.toMatch(BAD_TEXT);
            // With no trusted treatments, no link token survives.
            expect(t, `${c.slug} ${s.id} token`).not.toMatch(/{link:/);
          }
          if (block.kind === "fields") for (const f of block.items) expect(f.label, `${c.slug} field label`).not.toMatch(RAW_KEY);
          if (block.kind === "codes") {
            const valid = new Set(classificationOf(metadata).codes);
            // The condition's own codes are exactly classification's; presentation codes are parsed by it too.
            for (const code of block.items.filter((i) => i.label === "This condition")) expect(valid.has(code.code), `${c.slug} ${code.code}`).toBe(true);
            for (const code of block.items) expect(code.code, c.slug).toMatch(/^[A-TV-Z]\d{2}(\.[0-9A-Z]{1,4})?$/);
          }
        }
      }
    }
  });

  it("reads ADHD's criteria as A to E and its presentations with their own codes", () => {
    const adhd = conditions.find((c) => c.slug === "attention-deficit-hyperactivity-disorder")!;
    const sections = clinicalDetail((adhd.data ?? {}) as Record<string, unknown>, (adhd.metadata ?? {}) as Record<string, unknown>, { treatmentSlugs: new Set(), linkCondition: (n) => linkConditions(n, adhd.slug) });
    const criteria = sections.find((s) => s.id === "cd-criteria")!.blocks[0].block;
    expect(criteria.kind).toBe("criteria");
    if (criteria.kind === "criteria") expect(criteria.items.map((i) => i.mark).join("")).toBe("ABCDE");
    const codes = sections.find((s) => s.id === "cd-codes")!.blocks.find((b) => b.block.kind === "codes")!.block;
    if (codes.kind === "codes") expect(codes.items.map((i) => i.code)).toEqual(["F90", "F90.2", "F90.0", "F90.1"]);
    expect(sections.find((s) => s.id === "cd-references")).toBeTruthy();
    // Composite cases are labelled as composite.
    expect(sections.find((s) => s.id === "cd-cases")?.note).toMatch(/not accounts of real people/);
  });

  it("parses numbered parts inside a criterion and refuses text that is not a criteria list", () => {
    const parsed = criteriaOf("A. Five or more of: (1) low mood; (2) less interest; (3) sleep change; (4) tiredness. B. Distress. C. Not caused by a substance.");
    expect(parsed?.map((p) => p.mark).join("")).toBe("ABC");
    expect(parsed?.[0].parts).toEqual(["low mood", "less interest", "sleep change", "tiredness"]);
    expect(criteriaOf("Symptoms last six months. B vitamins are not involved.")).toBeNull();
  });
});

describe("frequency figures", () => {
  it("never draws one end of a range, and keeps the record's timeframe", () => {
    const range = "About 6 to 10 in 100 adults have long-term (chronic) insomnia disorder.";
    expect(frequencyFigures(range, frequencies(range))).toEqual([]);
    const yearly = "About 7 in 100 adults have depression in a given year; it is more common in women.";
    expect(frequencyFigures(yearly, frequencies(yearly)).map((f) => f.caption)).toEqual(["About 1 in 14 adults, in a given year"]);
    const adhd = "About 5 in 100 children and 2.5 in 100 adults worldwide are thought to have ADHD.";
    expect(frequencyFigures(adhd, frequencies(adhd)).map((f) => f.caption)).toEqual(["About 1 in 20 children worldwide", "About 1 in 40 adults worldwide"]);
  });

  it("keeps a place only from the clause that states the rate", () => {
    // "Around the world" here is about disability, not about how many adults have it.
    const mdd = "About 7 in 100 adults have depression in a given year; it is more common in women. Around the world it is a major cause of disability, and it often comes back.";
    const [f] = frequencyFigures(mdd, frequencies(mdd));
    expect(f).toMatchObject({ rate: "1 in 14", group: "adults", place: null, timeframe: "in a given year" });
  });

  it("says what the sentence adds beyond the figures, never a drawn rate twice", () => {
    const adhd = "About 5 in 100 children and 2.5 in 100 adults worldwide are thought to have ADHD.";
    expect(beyondTheFigures(adhd, frequencyFigures(adhd, frequencies(adhd)))).toBeNull();
    const mdd = "About 7 in 100 adults have depression in a given year; it is more common in women. Around the world it is a major cause of disability, and it often comes back.";
    expect(beyondTheFigures(mdd, frequencyFigures(mdd, frequencies(mdd)))).toBe("It is more common in women. Around the world it is a major cause of disability, and it often comes back.");
    // Nothing drawn: the whole sentence stays.
    const range = "About 6 to 10 in 100 adults have long-term (chronic) insomnia disorder.";
    expect(beyondTheFigures(range, frequencyFigures(range, frequencies(range)))).toBe(range);
    for (const c of conditions) {
      const p = typeof (c.data as Record<string, unknown>)?.prevalence === "string" ? ((c.data as Record<string, unknown>).prevalence as string) : null;
      const figures = frequencyFigures(p, frequencies(p));
      const rest = beyondTheFigures(p, figures);
      for (const f of figures) expect(rest ?? "", `${c.slug}: ${f.caption}`).not.toMatch(new RegExp(`(^|[^\\d.])${String(f.percent).replace(".", "\\.")}\\s*(%|in 100)`));
    }
  });

  it("draws no range on any record", () => {
    for (const c of conditions) {
      const p = typeof (c.data as Record<string, unknown>)?.prevalence === "string" ? ((c.data as Record<string, unknown>).prevalence as string) : null;
      for (const f of frequencyFigures(p, frequencies(p))) {
        const n = f.caption.match(/About (\d+)/)?.[1];
        expect(p, `${c.slug}: ${f.caption}`).not.toMatch(new RegExp(`\\d+\\s*(to|–|-)\\s*${n}\\s*(%|in 100)`));
      }
    }
  });
});

describe("trusted links", () => {
  it("keeps a treatment the condition's records connect, and reads everything else as words", () => {
    const text = "Try {link:therapy:cognitive-behavioral-therapy:CBT} or {link:therapy:cbt-e:CBT-E}; see {link:condition:attention-deficit-hyperactivity-disorder:ADHD} and {link:condition:bipolar-disorder-due-to-medical-condition:Bipolar Disorder}.";
    expect(trustedLinks(text, new Set(["cognitive-behavioral-therapy"]))).toBe("Try {link:therapy:cognitive-behavioral-therapy:CBT} or CBT-E; see ADHD and Bipolar Disorder.");
  });
});

describe("review line", () => {
  it("states a review only when the record names the board or a reviewer", () => {
    expect(reviewLine({ reviewBoard: "official", lastReviewed: "2025-11-24", lastUpdated: "2026-12-16" }, {})).toEqual({ by: "Reviewed by the HeyPsych Medical Review Board, November 2025", reviewed: "November 2025", updated: "December 2026", sources: 0 });
    expect(reviewLine({ medicalReviewerIds: [], reviewBoard: "none", lastReviewed: "2025-11-24" }, {}).reviewed).toBeNull();
    expect(reviewLine({ medicalReviewerIds: ["john-lee-md"], lastReviewed: "2025-11-24", lastUpdated: "2025-11-30" }, {}).updated).toBeNull();
    expect(reviewLine(undefined, { citations: [{ text: "A source" }] })).toEqual({ by: null, reviewed: null, updated: null, sources: 1 });
  });
});

describe("questions, who assesses, screeners, on every record", () => {
  it("reads questions and who assesses from the record's own words", () => {
    let who = 0;
    for (const c of conditions) {
      const content = (c.data ?? {}) as Record<string, unknown>;
      for (const q of questionsOf(content)) {
        expect(q.q.length, c.slug).toBeGreaterThan(3);
        expect(q.a.length, c.slug).toBeGreaterThan(3);
      }
      const w = whoAssesses(content);
      if (w) {
        who++;
        expect(w.text, c.slug).not.toMatch(BAD_TEXT);
        expect(w.text, c.slug).not.toMatch(/{link:/);
      }
      for (const s of assessmentSteps(content)) expect(s.id, c.slug).not.toMatch(/team_and/);
    }
    expect(who).toBeGreaterThan(40);
    const adhd = conditions.find((c) => c.slug === "attention-deficit-hyperactivity-disorder")!;
    expect(whoAssesses((adhd.data ?? {}) as Record<string, unknown>)?.question).toMatch(/think I have ADHD/);
  });

  it("gives records that list their evaluation as sentences a pathway", () => {
    const sentenceOnly = conditions.filter((c) => Array.isArray((c.data as Record<string, unknown>)?.evaluation_approach) && !(c.data as Record<string, unknown>)?.evaluation);
    expect(sentenceOnly.length).toBeGreaterThan(0);
    for (const c of sentenceOnly) expect(assessmentSteps((c.data ?? {}) as Record<string, unknown>).length, c.slug).toBeGreaterThan(0);
  });

  it("finds the screener a record names, by condition or topic", () => {
    const asrs = { slug: "asrs-v1-1", name: "ASRS v1.1", fullName: "Adult ADHD Self-Report Scale v1.1 (ASRS)", conditions: ["attention-deficit-hyperactivity-disorder"], duration: "5 minutes", items: 18, ages: "Adults (18+)" };
    const assist = { slug: "assist-v3", name: "ASSIST v3.0", fullName: null, conditions: ["substance-use-disorders"], duration: "10-15 minutes", items: 60, ages: null };
    expect(screenerFor("attention-deficit-hyperactivity-disorder", "attention-learning", [asrs, assist])).toEqual({ name: "ASRS v1.1", fullName: "Adult ADHD Self-Report Scale v1.1 (ASRS)", href: "/resources/asrs-v1-1", facts: "18 questions · about 5 minutes · adults (18+)" });
    expect(screenerFor("alcohol", "substance-use-disorders", [asrs, assist])?.href).toBe("/resources/assist-v3");
    expect(screenerFor("speech-sound-disorder", "attention-learning", [asrs, assist])).toBeNull();
    // Filed under substance use, but the ASSIST asks nothing about gambling or caffeine.
    expect(screenerFor("gambling-disorder", "substance-use-disorders", [asrs, assist])).toBeNull();
    expect(screenerFor("caffeine", "substance-use-disorders", [asrs, assist])).toBeNull();
  });
});

describe("everyday tools", () => {
  const tool = (over: Partial<ToolCandidate>): ToolCandidate => ({ slug: "x", name: "X", href: "/tools/x", summary: null, cost: "Free", evidence: null, help: ["self-guided"], needs: [], conditions: [], open: true, notFirstStop: false, prescribed: false, rank: 300, ...over });

  it("lists daily-life tools for a direct need, best-researched first, and nothing else", () => {
    const list = [
      tool({ slug: "planner", name: "Planner", needs: ["focus-adhd"], rank: 370 }),
      tool({ slug: "course", name: "Course", needs: ["focus-adhd"], rank: 130 }),
      tool({ slug: "clinic", name: "Clinic", help: ["therapist", "prescriber"], needs: ["focus-adhd"], rank: 0 }),
      tool({ slug: "game", name: "Game", needs: ["focus-adhd"], prescribed: true, rank: 0 }),
      tool({ slug: "employer", name: "Employer", needs: ["focus-adhd"], open: false, rank: 1000 }),
      tool({ slug: "coach", name: "Coach", help: ["peer"], needs: ["focus-adhd"], rank: 220 }),
    ];
    const picked = everydayTools("attention-deficit-hyperactivity-disorder", "ADHD", list)!;
    expect(picked.apps.map((a) => a.slug)).toEqual(["course", "coach", "planner"]);
    expect(picked.criterion).toMatch(/listed for focus and ADHD, best-researched first/);
    expect(picked.more?.href).toBe("/tools/focus-adhd");
  });

  it("puts tools whose records name the condition first, and leaves conditions without a direct need alone", () => {
    const named = tool({ slug: "named", name: "Named", conditions: ["obsessive-compulsive-disorder"], rank: 390 });
    const broad = tool({ slug: "broad", name: "Broad", needs: ["anxiety-stress"], rank: 0 });
    expect(everydayTools("obsessive-compulsive-disorder", "OCD", [broad, named])!.apps.map((a) => a.slug)).toEqual(["named"]);
    expect(everydayTools("speech-sound-disorder", "Speech Sound Disorder", [tool({ needs: ["focus-adhd"] })])).toBeNull();
  });
});

describe("questions by pathway, on every record", () => {
  const ALL = ["look", "assessment", "treatment", "living", "care"] as const;

  it("places every question once, in the record's order, in a part the page shows", () => {
    for (const c of conditions) {
      const qs = questionsOf((c.data ?? {}) as Record<string, unknown>);
      for (const shown of [[...ALL], ["look", "assessment", "care"] as (typeof ALL)[number][], ["assessment", "care"] as (typeof ALL)[number][]]) {
        const placed = questionsByPathway(qs, shown);
        const flat = Object.values(placed).flat();
        expect(flat.length, c.slug).toBe(qs.length);
        expect(new Set(flat.map((q) => q.q)).size, c.slug).toBe(qs.length);
        for (const id of ALL) if (!shown.includes(id)) expect(placed[id], `${c.slug} ${id}`).toEqual([]);
        for (const id of shown) {
          const order = placed[id].map((q) => qs.indexOf(q));
          expect(order, `${c.slug} ${id} order`).toEqual([...order].sort((a, b) => a - b));
        }
      }
    }
  });

  it("reads where a question belongs from its words", () => {
    expect(pathwayOfQuestion("What should I do if I think I have ADHD?")).toBe("care");
    expect(pathwayOfQuestion("Is ADHD medication safe? Will it change my child's personality?")).toBe("treatment");
    expect(pathwayOfQuestion("ADHD vs Anxiety: How can I tell them apart?")).toBe("assessment");
    expect(pathwayOfQuestion("Why is ADHD diagnosed more often in boys than girls?")).toBe("assessment");
    expect(pathwayOfQuestion("How do I talk to my child about their ADHD diagnosis?")).toBe("living");
    expect(pathwayOfQuestion("Will my child outgrow ADHD?")).toBe("living");
    expect(pathwayOfQuestion("Is ADHD genetic?")).toBe("look");
    expect(pathwayOfQuestion("Can children have GAD?")).toBe("look");
    expect(pathwayOfQuestion("Why do I worry even when everything is fine?")).toBe("look");
  });
});

describe("guides to keep reading", () => {
  it("lists guides whose own crosslinks name the condition, most specific first, two at most", () => {
    const g = (slug: string, conditions: string[]) => guideRecord({ slug, title: slug.toUpperCase(), description: "d", readingTime: 6, crosslinks: { conditions } })!;
    const guides = [g("broad", ["attention-deficit-hyperactivity-disorder", "major-depressive-disorder", "generalized-anxiety-disorder"]), g("adhd", ["attention-deficit-hyperactivity-disorder"]), g("other", ["insomnia-disorder"]), g("pair", ["attention-deficit-hyperactivity-disorder", "major-depressive-disorder"])];
    expect(guidesFor("attention-deficit-hyperactivity-disorder", guides).map((x) => x.href)).toEqual(["/learn/adhd", "/learn/pair"]);
    expect(guidesFor("speech-sound-disorder", guides)).toEqual([]);
    expect(guideRecord({ title: "No slug" })).toBeNull();
  });
});
