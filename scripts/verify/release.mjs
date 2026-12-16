#!/usr/bin/env node
/**
 * Release check for the public product family, desktop and phone:
 *   node scripts/verify/release.mjs <base> [outDir]
 *
 * Walks the scenarios the release has to serve (an established psychiatrist
 * choosing a documentation tool, a clinician weighing leaving a job, a
 * therapist rethinking software, a practice adding a clinician, a person
 * looking for care, a visitor exploring), saves screenshots of each, prints
 * the decision sheet to PDF, runs axe (WCAG 2.0–2.2 A/AA) on the main
 * screens and checks for horizontal overflow and page errors.
 * Exits 1 on any axe violation, overflow or page error.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3200";
const OUT = process.argv[3] ?? "Claude outputs/release";
fs.mkdirSync(OUT, { recursive: true });
const axe = fs.readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const browser = await chromium.launch();
const results = { axe: {}, overflow: [], pageErrors: [], consoleErrors: [], shots: [] };

async function audit(page, name) {
  await page.addScriptTag({ content: axe });
  const v = await page.evaluate(async () =>
    (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((x) => ({ id: x.id, n: x.nodes.length, t: x.nodes.slice(0, 3).map((n) => n.target.join(" ")) }))
  );
  results.axe[name] = v;
  // Overflow the page hides is still overflow: anything wider than the screen outside a scroller is cut off.
  const cut = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const inScroller = (e) => {
      for (let p = e.parentElement; p; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX;
        if (o === "auto" || o === "scroll") return true;
      }
      return false;
    };
    const over = [...document.querySelectorAll("main *")].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.right > vw + 1 && !inScroller(e) && getComputedStyle(e).position !== "fixed";
    });
    return { page: document.documentElement.scrollWidth > window.innerWidth + 1, cut: over.slice(0, 3).map((e) => `${e.tagName}.${String(e.className).slice(0, 60)}`) };
  });
  if (cut.page || cut.cut.length) results.overflow.push(`${name}: ${cut.page ? "page scrolls sideways" : ""} ${cut.cut.join(" | ")}`);
}
async function shot(page, name, opts = {}) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, ...opts });
  results.shots.push(file);
}
async function settle(page) {
  await page.waitForFunction(() => !document.body.innerText.includes("Working it out again"), null, { timeout: 30000 });
  await page.waitForTimeout(500);
}
async function to(page, text) {
  // The heading at the top of the screen, below the sticky site header.
  await page.getByRole("heading", { name: text }).first().evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 88, behavior: "instant" }));
  await page.waitForTimeout(300);
}
async function fresh(page, url = "/architect") {
  // Architect holds a live-updates connection open, so wait for the page, not for an idle network.
  await page.goto(`${BASE}/architect`, { waitUntil: "load" });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}${url}`, { waitUntil: "load" });
}
async function open(page, role, intention) {
  await fresh(page);
  await page.getByRole("heading", { name: "What are you planning?" }).waitFor();
  if (role) await page.getByRole("button", { name: role, exact: true }).click();
  await page.getByRole("button", { name: intention }).click();
  await page.getByRole("heading", { name: /Side by side|The figures/ }).waitFor({ timeout: 30000 });
  await settle(page);
}

for (const [tag, viewport] of [["d", { width: 1440, height: 900 }], ["m", { width: 390, height: 844 }]]) {
  const phone = tag === "m";
  const page = await browser.newPage({ viewport, deviceScaleFactor: phone ? 2 : 1 });
  // Against a live site, keep this check out of its analytics.
  if (!/localhost|127\.0\.0\.1/.test(BASE)) await page.route("**/_vercel/**", (route) => route.abort());
  page.on("pageerror", (e) => results.pageErrors.push(`${tag}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && results.consoleErrors.push(`${tag}: ${m.text().slice(0, 200)}`));

  // A visitor arriving: home, then the landscape of the work (scenario F).
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await shot(page, `${tag}01-home`);
  await page.goto(`${BASE}/explore`, { waitUntil: "networkidle" });
  await shot(page, `${tag}02-explore`);
  await audit(page, `${tag} explore`);
  await to(page, "Getting paid");
  await shot(page, `${tag}03-explore-getting-paid`);

  // A person looking for care (scenario E): the reference and the guided start.
  await page.goto(`${BASE}/browse`, { waitUntil: "networkidle" });
  await shot(page, `${tag}04-reference`);
  await audit(page, `${tag} reference`);
  await page.goto(`${BASE}/find-support`, { waitUntil: "networkidle" });
  await shot(page, `${tag}05-find-support`);

  // Architect: where a decision begins.
  await fresh(page);
  await page.getByRole("heading", { name: "What are you planning?" }).waitFor();
  await shot(page, `${tag}06-architect-entry`);
  await audit(page, `${tag} architect entry`);

  // Scenario B: a clinician weighing leaving a job, with their salary.
  await open(page, "Therapist", /Leave my job for private practice/);
  await page.getByLabel("What does your job pay a year?").fill("95000");
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, `${tag}07-leave-job`);
  await to(page, "Side by side");
  await shot(page, `${tag}08-leave-job-side-by-side`);
  await audit(page, `${tag} decision sheet`);
  await to(page, "What each one changes");
  await shot(page, `${tag}09-leave-job-changes`);
  if (!phone) {
    await page.emulateMedia({ media: "print" });
    await shot(page, `${tag}10-print-preview`, { fullPage: true });
    await page.pdf({ path: path.join(OUT, "decision-sheet.pdf"), format: "Letter", printBackground: true, margin: { top: "14mm", bottom: "14mm", left: "12mm", right: "12mm" } });
    results.shots.push(path.join(OUT, "decision-sheet.pdf"));
    await page.emulateMedia({ media: "screen" });
  }
  // Compare another version: the picker.
  await to(page, "Side by side");
  await page.getByRole("button", { name: phone ? "Another" : "Compare another" }).click();
  await page.getByRole("dialog").waitFor();
  await page.waitForTimeout(400);
  await shot(page, `${tag}11-compare-picker`);
  await audit(page, `${tag} compare picker`);
  await page.getByRole("dialog").getByRole("button", { name: /Take insurance too/ }).click();
  await settle(page);
  await to(page, "Side by side");
  await shot(page, `${tag}12-three-way`);

  // Scenario A: an established psychiatrist choosing a documentation tool, no questionnaire.
  await open(page, "Psychiatrist", /Choose or replace one tool/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, `${tag}13-choose-tool`);
  await audit(page, `${tag} choose a tool`);
  await to(page, "Side by side");
  await shot(page, `${tag}14-choose-tool-side-by-side`);

  // A psychiatrist opening a practice: the money waits for their own visits and fees.
  await open(page, "Psychiatrist", /Start my own practice/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, `${tag}14b-psychiatrist-start`);
  await audit(page, `${tag} prescriber, figures withheld`);

  // Scenario C: a therapist rethinking software to cut admin.
  await open(page, "Therapist", /Rethink my software/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, `${tag}15-software`);

  // Scenario D: a growing practice adding a clinician.
  await open(page, "Psychologist", /Add a clinician/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, `${tag}16-add-clinician`);
  await to(page, "Side by side");
  await shot(page, `${tag}17-add-clinician-side-by-side`);
  await audit(page, `${tag} add a clinician`);

  await page.close();
}
await browser.close();

const violations = Object.entries(results.axe).filter(([, v]) => v.length);
console.log(JSON.stringify({ ...results, axe: Object.fromEntries(Object.entries(results.axe).map(([k, v]) => [k, v.length ? v : "clean"])) }, null, 1));
const failed = violations.length > 0 || results.overflow.length > 0 || results.pageErrors.length > 0;
console.log(failed ? "FAIL" : "PASS: release screens (axe clean, no overflow, no page errors)");
process.exit(failed ? 1 : 0);
