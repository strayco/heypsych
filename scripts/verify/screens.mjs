#!/usr/bin/env node
/**
 * Rendered-pixel review (docs/active/PRODUCT.md §8): captures pages at the
 * widths a visual change has to hold up at, so a person (or an agent) looks at
 * the real result instead of trusting passing tests.
 *
 *   node scripts/verify/screens.mjs <base> <outDir> <path>... [--widths 390,768,1280,1440] [--viewport-only]
 *
 * Writes <outDir>/<width>-<slug>.png, full page (capped at 12,000px) unless
 * --viewport-only. Blocks /_vercel/** so live analytics never load. Prints
 * page errors and console errors it sees.
 */
import { chromium } from "playwright";
import fs from "node:fs";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return null;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const widths = (flag("--widths") ?? "390,768,1280,1440").split(",").map(Number);
const viewportOnly = args.includes("--viewport-only");
if (viewportOnly) args.splice(args.indexOf("--viewport-only"), 1);
const [base, out, ...paths] = args;
if (!base || !out || paths.length === 0) {
  console.error("usage: screens.mjs <base> <outDir> <path>... [--widths 390,768,1280,1440] [--viewport-only]");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
let problems = 0;
for (const w of widths) {
  const phone = w < 768;
  const ctx = await browser.newContext({ viewport: { width: w, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1 });
  await ctx.route("**/_vercel/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", (e) => {
    problems++;
    console.log(`  page error (${w}): ${e.message.slice(0, 160)}`);
  });
  page.on("console", (m) => {
    if (m.type() === "error" && !/_vercel|Failed to load resource/.test(m.text())) console.log(`  console (${w}): ${m.text().slice(0, 160)}`);
  });
  for (const p of paths) {
    const slug = p.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home";
    try {
      await page.goto(base + p, { waitUntil: "networkidle", timeout: 60000 });
      await page.waitForTimeout(900);
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (sideways) {
        problems++;
        console.log(`  scrolls sideways (${w}): ${p}`);
      }
      const file = `${out}/${w}-${slug}.png`;
      await page.screenshot(viewportOnly ? { path: file } : { path: file, fullPage: true, clip: { x: 0, y: 0, width: w, height: Math.min(h, 12000) } });
      console.log(`${w} ${p} → ${file} (${h}px)`);
    } catch (e) {
      problems++;
      console.log(`FAIL ${w} ${p}: ${e.message.slice(0, 160)}`);
    }
  }
  await ctx.close();
}
await browser.close();
process.exit(problems ? 1 : 0);
