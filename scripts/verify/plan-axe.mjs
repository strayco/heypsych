#!/usr/bin/env node
/**
 * axe WCAG 2.0–2.2 A/AA on Practice Architect (the entry, a plan, a previewed
 * change, the full model sheet), desktop and phone, plus horizontal overflow:
 *   node scripts/verify/plan-axe.mjs <base>
 * Exits 1 on any violation or overflow.
 */
import { chromium } from "playwright";
import fs from "node:fs";
const BASE = process.argv[2] ?? "http://localhost:3200";
const axe = fs.readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const browser = await chromium.launch();
const results = {};
let failed = false;
async function check(page, name) {
  await page.addScriptTag({ content: axe });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((v) => ({ id: v.id, n: v.nodes.length, t: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  results[name] = { violations: r, horizontalOverflow: overflow };
  if (r.length || overflow) failed = true;
}
const computed = (page) => page.waitForFunction(() => !document.querySelector('[aria-label="Working it out"]'), null, { timeout: 30000 });
for (const [label, vp] of [["1440", { width: 1440, height: 900 }], ["390", { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp });
  await page.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "What are you planning?" }).waitFor();
  await check(page, `${label} entry`);
  await page.getByRole("button", { name: /Start my own practice/ }).click();
  await page.getByRole("heading", { name: /A solo therapy practice/ }).first().waitFor();
  await computed(page);
  await page.waitForTimeout(1200);
  await check(page, `${label} map`);
  await page.getByRole("button", { name: /Take insurance too/ }).first().click();
  await page.waitForTimeout(1400);
  await check(page, `${label} preview`);
  if (label === "1440") {
    await page.getByRole("button", { name: "Cancel" }).first().click();
    await page.getByRole("button", { name: /^Money:/ }).click();
    await page.waitForTimeout(1000);
    await check(page, `${label} branch open`);
    await page.getByRole("button", { name: "Every number in the model" }).first().click();
  } else {
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: /^Money/ }).first().click();
    await page.waitForTimeout(700);
    await check(page, `${label} branch sheet`);
    await page.getByRole("dialog").getByRole("button", { name: "Every number in the model" }).click();
  }
  await page.waitForTimeout(700);
  await check(page, `${label} full model`);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.waitForTimeout(800);
  await check(page, `${label} plan view`);
  await page.close();
}
await browser.close();
console.log(JSON.stringify(results, null, 1));
process.exit(failed ? 1 : 0);
