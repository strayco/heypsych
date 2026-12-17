/**
 * The production integrity check (scripts/verify/production-integrity.mjs)
 * reads the intended release from this checkout. These tests pin the parts
 * that read it, and replay the stylesheet incident of 2026-12-16 in miniature.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  canonicalOf,
  checkStylesheet,
  contrast,
  hexToRgb,
  parseComponentClasses,
  parseRgb,
  parseTokens,
  releaseOf,
  staticRoutes,
} from "../../scripts/verify/production-integrity.mjs";

const ROOT = path.resolve(__dirname, "../..");
const globals = fs.readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8");
const tokens = parseTokens(globals);
const classes = parseComponentClasses(globals);

describe("production integrity check", () => {
  it("reads theme tokens and component classes from globals.css", () => {
    expect(tokens["evergreen-800"]).toBe("#17432f");
    expect(tokens.paper).toBe("#fbf9f4");
    expect(tokens["hp-canvas"]).toBe("#fbf9f4");
    expect(classes).toEqual(expect.arrayContaining(["hp-display", "hp-title", "hp-rise", "hp-panel-in"]));
  });

  it("fails a stylesheet from another release and passes this one's rules", () => {
    const previous = ".bg-sage-700{background-color:#456c7e}body{background:#faf9f6}";
    const failures = checkStylesheet(previous, { classes, tokens });
    expect(failures.join("\n")).toMatch(/missing component classes: .*\.hp-display/);
    expect(failures.join("\n")).toMatch(/\.bg-evergreen-800 is not in the stylesheet/);

    const current =
      classes.map((c) => `.${c}{color:red}`).join("") +
      ".bg-evergreen-700{background-color:#1e5640}.bg-evergreen-800{background-color:#17432f}" +
      ".bg-paper{background-color:#fbf9f4}.text-evergreen-700{color:#1e5640}";
    expect(checkStylesheet(current, { classes, tokens })).toEqual([]);

    const drifted = current.replace(".bg-evergreen-800{background-color:#17432f}", ".bg-evergreen-800{background-color:#000000}");
    expect(checkStylesheet(drifted, { classes, tokens })).toEqual([".bg-evergreen-800 is #000000, the release says #17432f"]);
  });

  it("lists static routes, leaving out dynamic, private and admin ones", () => {
    const routes = staticRoutes(path.join(ROOT, "src/app"));
    expect(routes).toEqual(expect.arrayContaining(["/", "/about", "/learn", "/psychiatrists", "/privacy"]));
    expect(routes.some((r) => r.includes("[") || r.includes("hp-ctrl") || r.startsWith("/api") || r.includes("/_"))).toBe(false);
  });

  it("reads canonicals and the release marker from HTML", () => {
    const html = '<link rel="canonical" href="https://heypsych.com/learn"/><meta name="hp-release" content="abc123"/>';
    expect(canonicalOf(html)).toBe("https://heypsych.com/learn");
    expect(releaseOf(html)).toBe("abc123");
    expect(canonicalOf("<p>none</p>")).toBeNull();
  });

  it("measures contrast the way the button check does", () => {
    expect(parseRgb("rgba(0, 0, 0, 0)")).toEqual([0, 0, 0, 0]);
    expect(contrast([255, 255, 255], hexToRgb(tokens["evergreen-800"]))).toBeGreaterThan(4.5);
    expect(contrast([255, 255, 255], hexToRgb(tokens.paper))).toBeLessThan(1.1);
  });
});
