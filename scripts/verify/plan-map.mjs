#!/usr/bin/env node
/**
 * Practice Architect map, rendered:
 *   node scripts/verify/plan-map.mjs <base> <outDir> [deviceScaleFactor]
 * The map for a new practice; a future previewed on it; a branch opened;
 * a future from inside a branch; applying and undoing; leaving a job; adding
 * a clinician; the phone (tiles, a branch sheet, a future's story). Saves
 * screenshots and exits 1 on any page error.
 */
import { chromium } from "playwright";
const BASE = process.argv[2] ?? "http://localhost:3200";
const OUT = process.argv[3];
const scale = Number(process.argv[4] ?? 1);
if (!OUT) throw new Error("usage: plan-map.mjs <base> <outDir> [scale]");
const browser = await chromium.launch();
const errors = [];

async function run(name, ctxOpts, fn) {
  const ctx = await browser.newContext({ ...ctxOpts });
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
const settle = (page, ms = 500) => page.waitForTimeout(ms);
const computed = (page) => page.waitForFunction(() => !document.querySelector('[aria-label="Working it out"]'), null, { timeout: 30000 });
async function start(page, title) {
  await page.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
  const entry = page.getByRole("heading", { name: "What are you planning?" });
  if (!(await entry.count())) {
    await page.getByRole("button", { name: "New plan" }).click();
    await entry.waitFor();
  }
  await page.getByRole("button", { name: new RegExp(title) }).click();
  await page.getByRole("group", { name: "Your practice as a map" }).or(page.getByRole("heading", { name: "What if you…" })).first().waitFor();
  await computed(page);
  await settle(page, 1200);
}

await run("desktop", { viewport: { width: 1440, height: 960 }, deviceScaleFactor: scale }, async (page) => {
  await start(page, "Start my own practice");
  await shot(page, "map01-overview");

  await page.getByRole("group", { name: "Your practice as a map" }).getByRole("button", { name: /Take insurance too/ }).click();
  await settle(page, 1300);
  await shot(page, "map02-preview-insurance");

  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: /^Money:/ }).click();
  await settle(page, 1000);
  await shot(page, "map03-money-open");

  await page.getByRole("navigation", { name: "Branches" }).getByRole("button", { name: "Tools" }).click();
  await settle(page, 1000);
  await shot(page, "map04-tools-open");

  await page.getByRole("navigation", { name: "Branches" }).getByRole("button", { name: "Team" }).click();
  await settle(page, 900);
  await page.getByRole("group", { name: "Your practice as a map" }).getByRole("button", { name: /Add a clinician/ }).first().click();
  await settle(page, 1300);
  await shot(page, "map05-team-preview-associate");

  await page.getByRole("button", { name: "Apply this change" }).first().click();
  await computed(page);
  await settle(page, 1200);
  await shot(page, "map06-after-associate");
  await page.getByRole("button", { name: "Undo" }).click();
  await computed(page);
  await settle(page, 800);

  await page.getByRole("button", { name: /^Opening:/ }).or(page.getByRole("navigation", { name: "Branches" }).getByRole("button", { name: "Opening" })).first().click();
  await settle(page, 1000);
  await shot(page, "map07-opening-open");
  await page.getByRole("button", { name: "The whole practice", exact: true }).click();
  await settle(page, 800);

  await start(page, "Leave my job for private practice");
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByLabel("What does your job pay a year?").fill("72000");
  await page.getByRole("button", { name: "Compare", exact: true }).click();
  await computed(page);
  await page.getByRole("button", { name: "Map", exact: true }).click();
  await settle(page, 1200);
  await shot(page, "map08-leave-job");

  await start(page, "Add a clinician");
  await settle(page, 600);
  await shot(page, "map09-add-clinician");

  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await settle(page, 600);
  await shot(page, "map10-plan-view");
});

await run("phone", { viewport: { width: 390, height: 844 }, deviceScaleFactor: Math.max(scale, 2), isMobile: true, hasTouch: true }, async (page) => {
  await start(page, "Start my own practice");
  await shot(page, "mmap01-top");
  await page.getByRole("heading", { name: "What if you…" }).scrollIntoViewIfNeeded();
  await settle(page);
  await shot(page, "mmap02-tiles-futures");
  await page.getByRole("button", { name: /^Money/ }).first().click();
  await settle(page, 700);
  await shot(page, "mmap03-money-sheet");
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).first().click();
  await settle(page, 400);
  await page.getByRole("button", { name: /Take insurance too/ }).first().click();
  await settle(page, 900);
  await shot(page, "mmap04-insurance-story");
  await shot(page, "mmap05-full", true);
});

await browser.close();
if (errors.length) {
  console.error(`PAGE ERRORS (${errors.length}):\n${errors.join("\n")}`);
  process.exit(1);
}
console.log("No page errors.");
