#!/usr/bin/env node
/**
 * Practice Architect V2 journey, rendered: node scripts/verify/studio-journey.mjs <base> <outDir> [deviceScaleFactor]
 * Drives first run, compose, product inspection, replace and remove previews,
 * another version, a clinician added, and the phone layout; saves screenshots
 * and prints page errors.
 */
import { chromium, devices } from "playwright";
const BASE = process.argv[2] ?? "http://localhost:3100";
const OUT = process.argv[3];
const scale = Number(process.argv[4] ?? 1);
const browser = await chromium.launch();
const errors = [];
async function run(name, ctxOpts, fn) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`${name} console: ${m.text().slice(0, 200)}`); });
  await fn(page);
  await ctx.close();
}
const shot = (page, file, full = false) => page.screenshot({ path: `${OUT}/${file}.png`, fullPage: full });
const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: scale };

await run("desktop", desktop, async (page) => {
  await page.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Compose my practice" }).waitFor();
  await page.waitForTimeout(600);
  await shot(page, "d1-first-run");
  // A configuration change before composing: insurance too
  await page.getByRole("button", { name: /Who pays/ }).click();
  await page.getByRole("button", { name: "clients and insurance" }).click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Compose my practice" }).click();
  await page.waitForTimeout(1200);
  await shot(page, "d2-composed");
  await shot(page, "d2-composed-full", true);
  // Inspect the foundation
  const lanes = page.getByRole("button", { name: /carries \d+ outcome/ });
  await lanes.first().click();
  await page.waitForTimeout(1200);
  await shot(page, "d3-product-inspector");
  // Preview the first replacement
  const opt = page.getByRole("dialog").getByRole("button", { name: /^Replace with/ }).first();
  if (await opt.count()) {
    await opt.click();
    await page.waitForTimeout(800);
    await shot(page, "d4-replace-preview");
    await page.getByRole("button", { name: "Keep my practice" }).click();
  }
  // Remove preview
  await lanes.first().click();
  await page.waitForTimeout(1000);
  const rm = page.getByRole("dialog").getByRole("button", { name: /^Remove/ });
  if (await rm.count()) {
    await rm.click();
    await page.waitForTimeout(800);
    await shot(page, "d5-remove-preview");
    await page.getByRole("button", { name: "Keep my practice" }).click();
  }
  // A version
  await page.locator("#versions").scrollIntoViewIfNeeded();
  const versions = page.locator("section[aria-labelledby=versions] li button:not([disabled])");
  if (await versions.count()) {
    await versions.first().click();
    await page.waitForTimeout(900);
    await shot(page, "d6-version-preview");
    await page.getByRole("button", { name: "Make this change" }).click();
    await page.waitForTimeout(800);
    await shot(page, "d7-version-applied");
  }
  // The future: add a clinician
  await page.locator("#future").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "More clinicians" }).click();
  await page.waitForTimeout(900);
  await page.locator("#future").scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -80));
  await shot(page, "d8-future-after-clinician");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await shot(page, "d9-map-after-clinician");
  await shot(page, "d10-full", true);
  // An open outcome, inspected: the existing per-function recommendation panel
  await page.getByRole("button", { name: /^The team is managed/ }).first().click();
  await page.waitForTimeout(1200);
  await shot(page, "d11-station-inspector");
  await page.keyboard.press("Escape");
  // One step down: the full financial model and every setup
  await page.getByRole("button", { name: /Full financial model/ }).click();
  await page.waitForTimeout(1000);
  await shot(page, "d12-full-model");
  await page.getByRole("button", { name: "Your practice" }).click();
  await page.getByRole("button", { name: /Compare every setup/ }).click();
  await page.waitForTimeout(1200);
  await shot(page, "d13-every-setup");
  await page.getByRole("button", { name: "Your practice" }).click();
  await page.getByRole("button", { name: "Compose my practice" }).count();
});

await run("phone", { ...devices["iPhone 13"] }, async (page) => {
  await page.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Compose my practice" }).waitFor();
  await page.waitForTimeout(500);
  await shot(page, "m1-first-run");
  await page.getByRole("button", { name: "Compose my practice" }).click();
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, 420));
  await shot(page, "m2-map");
  await page.getByRole("list", { name: "Products in this practice" }).getByRole("button").first().click();
  await page.waitForTimeout(1000);
  await shot(page, "m3-product-sheet");
  const opt = page.getByRole("dialog").getByRole("button", { name: /^Replace with|^Remove/ }).first();
  await opt.scrollIntoViewIfNeeded();
  await opt.click();
  await page.waitForTimeout(800);
  await shot(page, "m4-preview");
  await page.getByRole("button", { name: "Keep my practice" }).click();
  await shot(page, "m5-full", true);
});
await browser.close();
console.log(JSON.stringify({ errors }, null, 2));
