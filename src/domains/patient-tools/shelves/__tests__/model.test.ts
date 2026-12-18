import { describe, expect, it } from "vitest";
import { matchesIntent, parsePrice, whatYouGet, yearCost, INTENTS } from "../model";
import type { FinderApp } from "../../finder/model";

const app = (slug: string, patch: Partial<FinderApp> = {}): FinderApp => ({
  slug,
  name: slug,
  href: `/tools/${slug}`,
  line: `${slug} in one line.`,
  kind: "self-guided",
  ai: false,
  pricePublished: true,
  summary: null,
  goodFor: null,
  cost: "",
  needs: [],
  help: [],
  pay: [],
  evidence: null,
  privacy: null,
  platforms: null,
  open: true,
  limited: null,
  notFirstStop: false,
  rank: 0,
  ...patch,
});

describe("prices", () => {
  it("reads monthly, yearly, weekly and session prices", () => {
    expect(parsePrice("Free, or from $69.99/year or $12.99/month")).toMatchObject({ perYear: [69.99, 69.99], perMonth: [12.99, 12.99] });
    expect(parsePrice("$65-$100/week").perWeek).toEqual([65, 100]);
    expect(parsePrice("$299 per visit").perSession).toEqual([299, 299]);
    expect(parsePrice("Paid").perMonth).toBeNull();
  });

  it("works out a year and the annual saving", () => {
    expect(yearCost("Free, or from $69.99/year or $12.99/month")).toEqual({
      headline: "About $156 a year",
      working: "$12.99 a month × 12",
      note: "The annual plan ($69.99) saves about $86 over paying monthly.",
    });
    expect(yearCost("$65-$100/week")?.headline).toBe("About $3,380–$5,200 a year");
    expect(yearCost("15-day trial, then about $99.99/year")?.headline).toBe("$99.99 a year");
    expect(yearCost("Takes insurance")).toBeNull();
  });
});

describe("intents", () => {
  const apps = [
    app("t1", { help: ["therapist"], pay: ["insurance"] }),
    app("t2", { help: ["therapist", "prescriber"], pay: ["self-pay"] }),
    app("s1", { help: ["self-guided"], pay: ["free"] }),
    app("s2", { help: ["self-guided"], pay: ["free", "self-pay"] }),
  ];

  it("matches intents on record fields only", () => {
    const therapy = INTENTS.find((i) => i.id === "online-therapy")!;
    expect(apps.filter((a) => matchesIntent(a, therapy)).map((a) => a.slug)).toEqual(["t1", "t2"]);
  });

  it("labels what you get, strongest first", () => {
    expect(whatYouGet(apps[1])).toBe("Therapy and medication");
    expect(whatYouGet(apps[2])).toBe("On your own");
  });
});
