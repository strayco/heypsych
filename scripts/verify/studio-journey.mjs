#!/usr/bin/env node
/**
 * Practice Studio journey, rendered: node scripts/verify/studio-journey.mjs <base> <outDir> [deviceScaleFactor]
 * First run, compose, the practice object, a product, a domain, swapping the
 * foundation, removing a product, another version, a clinician added, the
 * coverage matrix, and the phone; saves screenshots and prints page errors.
 */
import { chromium, devices } from "playwright";
const BASE = process.argv[2] ?? "http://localhost:3100";
const OUT = process.argv[3];
const scale = Number(process.argv[4] ?? 1);
const browser = await chromium.launch();
const errors = [];
async function run(name, ctxOpts, fn) {
  const ctx = await browser.newContext({ ...ctxOpts, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/_vercel|404/.test(m.text())) errors.push(`${name} console: ${m.text().slice(0, 200)}`); });
  await fn(page);
  await ctx.close();
}
const shot = (page, file, full = false) => page.screenshot({ path: `${OUT}/${file}.png`, fullPage: full });
const top = (page) => page.evaluate(() => window.scrollTo(0, 0));
const at = async (page, selector, offset = -90) => {
  await page.locator(selector).first().evaluate((el, o) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + o), offset);
  await page.waitForTimeout(300);
};

await run("desktop", { viewport: { width: 1440, height: 1000 }, deviceScaleFactor: scale }, async (page) => {
  await page.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Compose my practice" }).waitFor();
  await page.waitForTimeout(500);
  await shot(page, "d1-first-run");
  await page.getByRole("button", { name: /Who pays/ }).click();
  await page.getByRole("button", { name: "clients and insurance" }).click();
  await page.getByRole("button", { name: "Compose my practice" }).click();
  await page.waitForTimeout(1200);
  await at(page, "section[aria-label='Your practice']", -24);
  await shot(page, "d2-practice");
  await top(page);
  await shot(page, "d2-practice-top");
  // Level 2: the foundation
  await page.getByRole("button", { name: /the foundation: carries/ }).first().click();
  await page.waitForTimeout(900);
  await shot(page, "d3-foundation-inspector");
  await page.keyboard.press("Escape");
  // Level 2: a domain
  await page.getByRole("button", { name: /^Welcoming a client:/ }).first().click();
  await page.waitForTimeout(700);
  await shot(page, "d4-domain-inspector");
  await page.keyboard.press("Escape");
  // The signature move: another foundation
  await at(page, "#foundations", -560);
  const swap = page.locator("#foundations button").first();
  await swap.click();
  await page.waitForTimeout(900);
  await shot(page, "d5-swap-foundation-preview");
  await page.getByRole("button", { name: "Make this change" }).click();
  await page.waitForTimeout(900);
  await at(page, "section[aria-label='Your practice']", -24);
  await shot(page, "d6-after-swap");
  // Remove a product (from its inspector)
  await page.getByRole("button", { name: /the foundation: carries/ }).first().click();
  await page.waitForTimeout(900);
  await page.getByRole("dialog").getByRole("button", { name: /^Remove/ }).click();
  await page.waitForTimeout(900);
  await shot(page, "d7-remove-preview");
  await page.getByRole("button", { name: "Keep my practice" }).click();
  // Another version, from the summary
  const versions = page.locator("aside[aria-label='Your practice system'] li button:not([disabled])");
  if (await versions.count()) {
    await versions.first().click();
    await page.waitForTimeout(900);
    await shot(page, "d8-version-preview");
    await page.getByRole("button", { name: "Keep my practice" }).click();
  }
  // Growth: a second clinician
  await at(page, "#future");
  await page.getByRole("button", { name: "More clinicians" }).click();
  await page.waitForTimeout(900);
  await at(page, "#future");
  await shot(page, "d9-future-second-clinician");
  await at(page, "section[aria-label='Your practice']", -80);
  await shot(page, "d10-practice-second-clinician");
  await shot(page, "d11-full", true);
  // Level 3
  await page.getByRole("button", { name: /Coverage matrix/ }).click();
  await page.waitForTimeout(900);
  await shot(page, "d12-coverage-matrix");
  await page.getByRole("button", { name: "Your practice" }).click();
  await page.getByRole("button", { name: /Every complete setup/ }).click();
  await page.waitForTimeout(1200);
  await shot(page, "d13-every-setup");
});

await run("phone", { ...devices["iPhone 13"] }, async (page) => {
  await page.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Compose my practice" }).waitFor();
  await page.waitForTimeout(500);
  await shot(page, "m1-first-run");
  await page.getByRole("button", { name: "Compose my practice" }).click();
  await page.waitForTimeout(1200);
  await at(page, "section[aria-label='Your practice']", -70);
  await shot(page, "m2-practice");
  await page.evaluate(() => window.scrollBy(0, 640));
  await shot(page, "m3-domains");
  await page.getByRole("button", { name: /Welcoming a client/ }).last().click();
  await page.waitForTimeout(800);
  await shot(page, "m4-domain-sheet");
  await page.keyboard.press("Escape");
  await at(page, "#foundations", -300);
  await page.locator("#foundations button").first().click();
  await page.waitForTimeout(900);
  await shot(page, "m5-swap-preview");
  await page.getByRole("button", { name: "Keep my practice" }).click();
  await shot(page, "m6-full", true);
});
await browser.close();
console.log(JSON.stringify({ errors }, null, 2));
