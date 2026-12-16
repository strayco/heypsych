#!/usr/bin/env node
/**
 * Practice Architect plan journey, rendered:
 *   node scripts/verify/plan-journey.mjs <base> <outDir> [deviceScaleFactor]
 * The entry; a start plan; previewing and adopting a change, then undoing
 * it; adding an associate; the numbers that matter; the full model, a tool
 * and the coverage detail; leaving a job with a salary; adding a clinician;
 * rethinking software with the tools in use today; and the phone. Saves
 * screenshots and prints page errors (the process exits 1 on any).
 */
import { chromium } from "playwright";
const BASE = process.argv[2] ?? "http://localhost:3200";
const OUT = process.argv[3];
const scale = Number(process.argv[4] ?? 1);
if (!OUT) throw new Error("usage: plan-journey.mjs <base> <outDir> [scale]");
const browser = await chromium.launch();
const errors = [];
const notes = [];

async function run(name, ctxOpts, fn) {
  const ctx = await browser.newContext({ ...ctxOpts, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.accept());
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/_vercel|404|Failed to load resource/.test(m.text())) errors.push(`${name} console: ${m.text().slice(0, 240)}`);
  });
  await fn(page);
  await ctx.close();
}
const shot = (page, file, full = false) => page.screenshot({ path: `${OUT}/${file}.png`, fullPage: full });
const settle = (page, ms = 400) => page.waitForTimeout(ms);
const whatIf = (page, phrase) => page.getByRole("button", { name: new RegExp(`^(Your question\\s*)?${phrase}`) }).first();
async function computed(page) {
  // Every change worked out: no spinner left in the list.
  await page.waitForFunction(() => !document.querySelector('[aria-label="Working it out"]'), null, { timeout: 30000 });
}
async function planView(page) {
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("heading", { name: "What if you…" }).first().waitFor();
}
async function newPlan(page, title) {
  await page.getByRole("button", { name: "New plan" }).click();
  await page.getByRole("button", { name: new RegExp(title) }).waitFor();
  await page.getByRole("button", { name: new RegExp(title) }).click();
  await page.getByRole("heading", { level: 1 }).waitFor();
  await computed(page);
  await planView(page);
  await computed(page);
  await settle(page, 600);
}

await run("desktop", { viewport: { width: 1440, height: 1000 }, deviceScaleFactor: scale }, async (page) => {
  await page.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "What are you planning?" }).waitFor();
  await settle(page);
  await shot(page, "d01-entry");

  await page.getByRole("button", { name: /Start my own practice/ }).click();
  await page.getByRole("heading", { name: /A solo therapy practice/ }).waitFor();
  await computed(page);
  await planView(page);
  await computed(page);
  await settle(page, 600);
  await shot(page, "d02-start-plan");
  await shot(page, "d03-start-plan-full", true);

  await whatIf(page, "took insurance as well").click();
  await settle(page, 700);
  await shot(page, "d04-preview-insurance");
  notes.push(`insurance story: ${(await page.locator("dl").first().innerText()).replace(/\s+/g, " ").slice(0, 400)}`);
  await page.evaluate(() => window.scrollTo(0, 820));
  await settle(page);
  await shot(page, "d05-preview-insurance-body");
  await page.evaluate(() => window.scrollTo(0, 0));

  await page.getByRole("button", { name: "Make this my practice" }).first().click();
  await computed(page);
  await settle(page, 600);
  await shot(page, "d06-after-insurance");
  await page.getByRole("button", { name: "Undo" }).click();
  await computed(page);
  await settle(page, 600);
  notes.push(`after undo: ${(await page.getByRole("heading", { level: 1 }).innerText())} · ${(await page.locator("p.font-display").first().innerText())}`);

  await whatIf(page, "added an associate").click();
  await settle(page, 700);
  await shot(page, "d07-preview-associate");
  await page.evaluate(() => window.scrollTo(0, 820));
  await settle(page);
  await shot(page, "d08-preview-associate-body");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: "Not now" }).first().click();

  await whatIf(page, "saw clients only online").click();
  await settle(page, 700);
  await page.evaluate(() => window.scrollTo(0, 820));
  await settle(page);
  await shot(page, "d09-preview-online-runway");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: "Not now" }).first().click();

  const raise = page.getByRole("button", { name: /^Raise / }).first();
  await raise.scrollIntoViewIfNeeded();
  await raise.click();
  await raise.click();
  await computed(page);
  await settle(page, 500);
  await shot(page, "d10-key-numbers");

  await page.getByRole("button", { name: "Use your own numbers" }).click();
  await settle(page, 600);
  await shot(page, "d11-every-number");
  await page.keyboard.press("Escape");

  await page.locator("section[aria-labelledby='plan-tools'] ul button").first().click();
  await settle(page, 900);
  await shot(page, "d12-tool");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Which tool does which part of the work" }).click();
  await settle(page, 600);
  await shot(page, "d13-coverage");
  await page.keyboard.press("Escape");

  await newPlan(page, "Leave my job for private practice");
  await shot(page, "d14-leave-job");
  await page.getByLabel("What does your job pay a year?").fill("72000");
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await computed(page);
  await settle(page, 600);
  await shot(page, "d15-leave-job-salary");
  await page.evaluate(() => window.scrollTo(0, 820));
  await settle(page);
  await shot(page, "d16-leave-job-runway");
  await page.evaluate(() => window.scrollTo(0, 0));

  await newPlan(page, "Add a clinician");
  await settle(page, 600);
  await shot(page, "d17-add-clinician");

  await newPlan(page, "Rethink my software");
  await shot(page, "d18-software-empty");
  for (const q of ["SimplePractice", "Doxy", "Heard"]) {
    await page.getByLabel("Search for a tool you use").fill(q);
    const opt = page.getByRole("option").first();
    if (await opt.count()) await opt.locator("button").click();
    await computed(page);
    await settle(page, 400);
  }
  await settle(page, 600);
  await shot(page, "d19-software-current");
});

await run("phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: Math.max(scale, 2), isMobile: true, hasTouch: true }, async (page) => {
  await page.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "What are you planning?" }).waitFor();
  await settle(page);
  await shot(page, "m01-entry");
  await page.getByRole("button", { name: /Start my own practice/ }).click();
  await page.getByRole("heading", { name: /A solo therapy practice/ }).waitFor();
  await computed(page);
  await planView(page);
  await computed(page);
  await settle(page, 600);
  await shot(page, "m02-plan");
  await page.getByRole("heading", { name: "What if you…" }).scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -60));
  await settle(page);
  await shot(page, "m03-what-ifs");
  await whatIf(page, "took insurance as well").click();
  await settle(page, 600);
  await whatIf(page, "took insurance as well").scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -40));
  await settle(page);
  await shot(page, "m04-insurance-story");
  await shot(page, "m05-full", true);
});

await browser.close();
for (const n of notes) console.log(n);
if (errors.length) {
  console.error(`PAGE ERRORS (${errors.length}):\n${errors.join("\n")}`);
  process.exit(1);
}
console.log("No page errors.");
