#!/usr/bin/env node
/** axe WCAG 2.0–2.2 A/AA on Practice Architect V2 (composed, a preview, the product sheet), desktop and phone. */
import { chromium } from "playwright";
import fs from "node:fs";
const BASE = process.argv[2] ?? "http://localhost:3100";
const axe = fs.readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const browser = await chromium.launch();
const results = {};
async function check(page, name) {
  await page.addScriptTag({ content: axe });
  const r = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((v) => ({ id: v.id, n: v.nodes.length, t: v.nodes[0]?.target })));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  results[name] = { violations: r, horizontalOverflow: overflow };
}
for (const [label, vp] of [["1440", { width: 1440, height: 900 }], ["390", { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport: vp });
  await page.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Compose my practice" }).waitFor();
  await check(page, `${label} first run`);
  await page.getByRole("button", { name: "Compose my practice" }).click();
  await page.waitForTimeout(1000);
  await check(page, `${label} composed`);
  const lane = label === "1440" ? page.getByRole("button", { name: /carries \d+ outcome/ }).first() : page.getByRole("list", { name: "Products in this practice" }).getByRole("button").first();
  await lane.click();
  await page.waitForTimeout(800);
  await check(page, `${label} product sheet`);
  await page.getByRole("dialog").getByRole("button", { name: /^Replace with|^Remove/ }).first().click();
  await page.waitForTimeout(800);
  await check(page, `${label} preview`);
  await page.close();
}
await browser.close();
console.log(JSON.stringify(results, null, 1));
