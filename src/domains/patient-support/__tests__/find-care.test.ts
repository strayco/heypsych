import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { KINDS_OF_HELP, kindsOfHelpMatrix } from "../kinds-of-help";
import { urgentLinesFrom } from "../urgent-lines";
import { CRISIS_RESOURCES } from "../paths";

describe("Who does what: the kinds of help", () => {
  it("covers the nine kinds people confuse, each fully and explicitly described", () => {
    expect(KINDS_OF_HELP.map((k) => k.id)).toEqual(["learning", "self-guided", "prescription-apps", "peer", "coaching", "therapy", "psychiatry", "specialized", "crisis"]);
    for (const k of KINDS_OF_HELP) {
      for (const field of [k.name, k.what, k.who, k.format, k.pay, k.href, k.linkLabel]) expect(field.trim().length, k.id).toBeGreaterThan(2);
      for (const scope of [k.diagnose, k.prescribe]) {
        expect(["yes", "no", "depends"]).toContain(scope.answer);
        if (scope.answer === "depends") expect(scope.note.length, k.id).toBeGreaterThan(5);
      }
      expect(k.basis.length, k.id).toBeGreaterThan(0);
    }
  });

  it("never says an app, a peer, a coach or a crisis line can diagnose or prescribe", () => {
    for (const id of ["learning", "self-guided", "peer", "coaching", "crisis"]) {
      const k = KINDS_OF_HELP.find((x) => x.id === id)!;
      expect(k.diagnose.answer, id).toBe("no");
      expect(k.prescribe.answer, id).toBe("no");
    }
    expect(KINDS_OF_HELP.find((k) => k.id === "psychiatry")!.prescribe.answer).toBe("yes");
  });

  it("says where scope is set by the state", () => {
    const therapy = KINDS_OF_HELP.find((k) => k.id === "therapy")!;
    expect(JSON.stringify(therapy.diagnose)).toMatch(/state/i);
    expect(JSON.stringify(KINDS_OF_HELP.find((k) => k.id === "psychiatry")!.prescribe)).toMatch(/state/i);
    expect(KINDS_OF_HELP.find((k) => k.id === "peer")!.who).toMatch(/state/i);
  });

  it("links every kind to a page that exists", () => {
    for (const k of KINDS_OF_HELP) {
      const route = k.href.split(/[?#]/)[0];
      const dir = path.join(process.cwd(), "src/app", route);
      expect(fs.existsSync(path.join(dir, "page.tsx")), k.href).toBe(true);
    }
  });

  it("adapts to the shared comparison shape with no blank cells", () => {
    const m = kindsOfHelpMatrix();
    expect(m.rows).toHaveLength(KINDS_OF_HELP.length);
    for (const r of m.rows) {
      expect(r.cells).toHaveLength(m.columns.length);
      for (const c of r.cells) if (c.kind === "text") expect(c.text.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("urgent lines", () => {
  const dir = path.join(process.cwd(), "data/resources/support-community/immediate-crisis");
  const records = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "index.json").map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));

  it("reads 988 and the Crisis Text Line exactly as the records hold them", () => {
    const lines = urgentLinesFrom(records);
    expect(lines.lifeline.call).toBe("988");
    expect(lines.lifeline.text).toBe("988");
    expect(lines.lifeline.chatUrl).toMatch(/^https:\/\/988lifeline\.org/);
    expect(lines.textLine).toEqual({ name: "Crisis Text Line", keyword: "HOME", number: "741741" });
  });

  it("falls back to the contract's hardcoded lines when no record loads", () => {
    const lines = urgentLinesFrom([]);
    expect(lines.lifeline.call).toBe(CRISIS_RESOURCES[0].phone);
    expect(lines.textLine).toEqual({ name: "Crisis Text Line", keyword: "HOME", number: "741741" });
  });
});
