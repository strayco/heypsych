#!/usr/bin/env node
/**
 * Release check for the public product family, desktop and phone:
 *   node scripts/verify/release.mjs <base> [outDir]
 *
 * Walks what the release has to serve: a visitor arriving (home, search, the
 * landscape atlas), a person looking for understanding and care (the
 * reference, a condition, a medication, the guided start), and the Practice
 * Architect decisions (an established psychiatrist choosing a documentation
 * tool, a clinician weighing leaving a job, a therapist rethinking software,
 * a practice adding a clinician, a prescriber opening a practice). Saves
 * screenshots of each, prints the decision to PDF, runs axe (WCAG 2.0–2.2
 * A/AA) on the main screens and checks for horizontal overflow and page
 * errors. Exits 1 on any axe violation, overflow or page error.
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
  // Entrance motion (opacity) must finish first, or axe measures text mid-fade.
  await page.waitForTimeout(900);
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
      // Decorative art (aria-hidden) clipped by its own frame is intended; content cut off is not.
      return r.width > 0 && r.right > vw + 1 && !inScroller(e) && getComputedStyle(e).position !== "fixed" && !e.closest('[aria-hidden="true"]');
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
  // Practice Architect works out each change a little at a time; wait until every one is.
  await page.waitForFunction(() => !document.body.innerText.includes("Working it out"), null, { timeout: 30000 });
  await page.waitForTimeout(500);
}
/** Practice Architect's domains: a labelled group of buttons around the practice. */
const domains = (page) => page.getByRole("group", { name: "Practice domains" });
/** On a phone the panel is a sheet: open it before choosing something inside it. */
async function openSheet(page) {
  const handle = page.getByRole("button", { name: "Show more of the panel" });
  if (await handle.isVisible().catch(() => false)) await handle.click();
}
async function to(page, text) {
  // The heading at the top of the screen, below the sticky site header.
  await page.getByRole("heading", { name: text }).first().evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 88, behavior: "instant" }));
  await page.waitForTimeout(300);
}
async function fresh(page, url = "/architect") {
  // Architect holds a live-updates connection open, so wait for the page, not for an idle network.
  // Cleared from another page: the workspace saves its practice when it is left.
  await page.goto(`${BASE}/blueprint`, { waitUntil: "load" });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}${url}`, { waitUntil: "load" });
}
async function open(page, query) {
  // Practice Architect has no entry screen: a link opens the practice its question implies, its
  // domains around it; a prescriber's asks for visits and fees before showing money.
  await fresh(page, `/architect?${query}`);
  await domains(page).getByRole("button").first().waitFor({ timeout: 30000 });
  await settle(page);
}

for (const [tag, viewport] of [["d", { width: 1440, height: 900 }], ["m", { width: 390, height: 844 }]]) {
  const phone = tag === "m";
  const page = await browser.newPage({ viewport, deviceScaleFactor: phone ? 2 : 1 });
  // Against a live site, keep this check out of its analytics.
  if (!/localhost|127\.0\.0\.1/.test(BASE)) await page.route("**/_vercel/**", (route) => route.abort());
  page.on("pageerror", (e) => results.pageErrors.push(`${tag}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && results.consoleErrors.push(`${tag}: ${m.text().slice(0, 200)}`));

  // A visitor arriving: home, search, then the landscape of the work (scenario F).
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await shot(page, `${tag}01-home`);
  await audit(page, `${tag} home`);
  const box = page.getByRole("combobox", { name: /search/i }).first();
  await box.click();
  await box.fill("adhd");
  await page.getByRole("listbox").first().waitFor();
  await page.waitForTimeout(300);
  await shot(page, `${tag}01b-search`);
  await page.goto(`${BASE}/practice`, { waitUntil: "networkidle" });
  await shot(page, `${tag}02-practice`);
  await audit(page, `${tag} practice`);
  // On a phone the domains are a selector; on a desktop every domain shows its lead needs.
  // The domains are a path of nodes at every width: choose Payments and revenue first.
  await page.getByRole("group", { name: "Domains of the work" }).getByRole("button", { name: /Payments and revenue/ }).click();
  await page.getByRole("button", { name: /Insurance billing/ }).first().click();
  await page.waitForTimeout(500);
  await shot(page, `${tag}03-explore-insurance`);

  // A person looking for understanding and care (scenario E): the Understand hub, a condition, a medication, Find care.
  await page.goto(`${BASE}/conditions`, { waitUntil: "networkidle" });
  await shot(page, `${tag}04-understand`);
  await audit(page, `${tag} understand`);
  await page.goto(`${BASE}/conditions/attention-deficit-hyperactivity-disorder`, { waitUntil: "networkidle" });
  await shot(page, `${tag}04b-condition`);
  await audit(page, `${tag} condition`);
  await page.goto(`${BASE}/treatments/sertraline-zoloft`, { waitUntil: "networkidle" });
  await shot(page, `${tag}04c-medication`);
  await audit(page, `${tag} medication`);
  await page.goto(`${BASE}/find-support`, { waitUntil: "networkidle" });
  await shot(page, `${tag}05-find-support`);
  await audit(page, `${tag} find support`);

  // Architect: straight into the example practice, labelled as one: the model of the practice and one panel.
  await fresh(page);
  await domains(page).getByRole("button").first().waitFor({ timeout: 60000 });
  await page.getByText(phone ? "Example" : "Example practice", { exact: true }).first().waitFor();
  await settle(page);
  await shot(page, `${tag}06-architect-workspace`);
  await audit(page, `${tag} architect workspace`);
  // A domain: what runs it, its numbers and the changes it involves. Arrow keys move to the next domain.
  await domains(page).getByRole("button", { name: /^Billing/ }).click();
  await page.getByRole("heading", { name: "Billing", exact: true }).waitFor();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("heading", { name: "Operations", exact: true }).waitFor();
  await page.keyboard.press("ArrowLeft");
  await page.getByRole("heading", { name: "Billing", exact: true }).waitFor();
  await settle(page);
  await shot(page, `${tag}08-domain`);
  await audit(page, `${tag} domain`);
  await page.keyboard.press("Escape");
  // Taking insurance: previewed across the practice before anything changes, only where the records say it reaches.
  await openSheet(page);
  await page.getByRole("button", { name: /Accept insurance/ }).click();
  await page.getByRole("heading", { name: "Accept insurance" }).waitFor();
  await domains(page).getByRole("button", { name: /^Intake, changes with insurance/ }).waitFor({ state: "attached" });
  await domains(page).getByRole("button", { name: /^Billing, changes with insurance/ }).waitFor({ state: "attached" });
  await settle(page);
  await shot(page, `${tag}09-preview`);
  await audit(page, `${tag} preview`);
  if (!phone) {
    await page.emulateMedia({ media: "print" });
    await shot(page, `${tag}10-print-preview`, { fullPage: true });
    await page.pdf({ path: path.join(OUT, "decision-sheet.pdf"), format: "Letter", printBackground: true, margin: { top: "14mm", bottom: "14mm", left: "12mm", right: "12mm" } });
    results.shots.push(path.join(OUT, "decision-sheet.pdf"));
    await page.emulateMedia({ media: "screen" });
  }
  // The calculation behind the figure: the change's figures, its assumptions and the six plain answers.
  if (phone) await page.getByRole("button", { name: /workflow changes?/ }).click();
  await page.getByRole("button", { name: "See the calculation" }).click();
  await page.getByRole("dialog").getByText(/Billing now includes insurance claims/).waitFor();
  await shot(page, `${tag}10b-calculation`);
  await audit(page, `${tag} calculation`);
  await page.keyboard.press("Escape");
  // Compare side by side: the whole practice worked out again for each version.
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  // A table on a desktop; on a phone the versions stack, so wait for whichever renders.
  const compare = page.getByRole("dialog");
  await compare.getByRole("columnheader", { name: /Accept insurance/ }).or(compare.getByText(/Accept insurance/)).filter({ visible: true }).first().waitFor();
  await settle(page);
  await shot(page, `${tag}11-compare`);
  await audit(page, `${tag} compare`);
  await page.keyboard.press("Escape");
  // Apply, then undo: nothing is lost.
  await page.getByRole("button", { name: "Apply change" }).click();
  await page.getByRole("button", { name: "Undo" }).first().waitFor();
  await settle(page);
  await shot(page, `${tag}12-applied`);
  await audit(page, `${tag} applied`);
  await page.getByRole("button", { name: "Undo" }).first().click();
  await page.getByText("Private pay", { exact: true }).first().waitFor();
  await settle(page);

  // Offering telehealth: an operational change even when the software already does video.
  await openSheet(page);
  await page.getByRole("button", { name: /Offer telehealth/ }).click();
  await page.getByRole("heading", { name: "Offer telehealth" }).waitFor();
  await settle(page);
  await shot(page, `${tag}12b-telehealth`);
  await audit(page, `${tag} telehealth`);

  // Leaving a job, replacing software, adding a clinician: each link opens already worked out.
  for (const [query, name] of [
    ["plan=leave-job", "leave-job"],
    ["plan=choose-tool&services=meds", "replace-software"],
    ["plan=add-clinician&services=testing", "add-clinician"],
  ]) {
    await open(page, query);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, `${tag}13-${name}`);
    await audit(page, `${tag} ${name}`);
  }

  // The Blueprint, Practice Architect's output.
  await page.goto(`${BASE}/blueprint`, { waitUntil: "load" });
  await settle(page);
  await shot(page, `${tag}14-blueprint`);
  await audit(page, `${tag} blueprint`);

  await page.close();
}
await browser.close();

const violations = Object.entries(results.axe).filter(([, v]) => v.length);
console.log(JSON.stringify({ ...results, axe: Object.fromEntries(Object.entries(results.axe).map(([k, v]) => [k, v.length ? v : "clean"])) }, null, 1));
const failed = violations.length > 0 || results.overflow.length > 0 || results.pageErrors.length > 0;
console.log(failed ? "FAIL" : "PASS: release screens (axe clean, no overflow, no page errors)");
process.exit(failed ? 1 : 0);
