#!/usr/bin/env node
/**
 * Render the HeyPsych social preview (public/images/og/heypsych.png, 1200×630)
 * from the brand's own parts: the outlined lockup (public/logo.svg), the
 * Newsreader and Inter files bundled by the last `next build`, and an original
 * HeyPsych illustration (public/illustrations/*.svg).
 *
 *   node scripts/brand/render-og.mjs [illustration-id]
 *
 * Run scripts/brand/render-assets.mjs first if the mark changed. Needs
 * Playwright's Chromium. Nothing here runs at request time.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, "public");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "heypsych-og-"));
const scene = process.argv[2] || "understand";

/** The latin subset of a bundled Google font, from the build's CSS (its range starts at U+0000, minified to U+??). */
function bundledFont(family) {
  const dir = path.join(ROOT, ".next/static");
  const css = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith(".css")) css.push(fs.readFileSync(full, "utf8"));
    }
  };
  walk(dir);
  for (const text of css) {
    for (const face of text.matchAll(/@font-face\{[^}]*\}/g)) {
      const f = face[0];
      if (new RegExp(`font-family:${family};`).test(f) && /unicode-range:U\+(0000|\?\?)/.test(f)) {
        const url = f.match(/url\(\.\.\/media\/([^)]+)\)/);
        if (url) return path.join(ROOT, ".next/static/media", url[1]);
      }
    }
  }
  throw new Error(`${family} latin woff2 not found; run \`next build\` first`);
}

fs.copyFileSync(bundledFont("Newsreader"), path.join(TMP, "nr.woff2"));
fs.copyFileSync(bundledFont("Inter"), path.join(TMP, "inter.woff2"));
fs.copyFileSync(path.join(PUBLIC, "logo.svg"), path.join(TMP, "logo.svg"));
fs.copyFileSync(path.join(PUBLIC, "illustrations", `${scene}.svg`), path.join(TMP, "scene.svg"));

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:NR;src:url(nr.woff2) format("woff2");font-weight:200 800}
@font-face{font-family:IN;src:url(inter.woff2) format("woff2");font-weight:100 900}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#F6F1E7;font-family:IN;color:#1F2522;position:relative;overflow:hidden}
.logo{position:absolute;left:84px;top:70px;height:46px}
h1{position:absolute;left:84px;top:178px;font-family:NR;font-weight:600;font-variation-settings:"opsz" 72;font-size:86px;line-height:0.98;letter-spacing:-0.025em;width:600px}
.u{position:relative;display:inline-block}
.u svg{position:absolute;left:-2%;bottom:-14px;width:104%;height:20px}
p{position:absolute;left:86px;top:404px;width:520px;font-size:25px;line-height:1.42;color:#4B544F}
.site{position:absolute;left:86px;bottom:62px;font-size:21px;font-weight:600;color:#1E5640;letter-spacing:0.01em}
.frame{position:absolute;right:70px;top:70px;width:452px;height:490px;border-radius:36px;overflow:hidden;background:#E4EEDF}
.frame img{width:100%;height:100%;object-fit:cover;object-position:50% 60%}
</style></head><body>
<img class="logo" src="logo.svg" alt="">
<h1>Mental health, <span class="u">made clearer.<svg viewBox="0 0 300 20" preserveAspectRatio="none"><path d="M3 13 C 70 5, 160 4, 297 9" stroke="#C0714F" stroke-width="5" fill="none" stroke-linecap="round"/></svg></span></h1>
<p>Conditions, treatments, care and the work of a practice, in plain language.</p>
<div class="site">heypsych.com</div>
<div class="frame"><img src="scene.svg" alt=""></div>
</body></html>`;
fs.writeFileSync(path.join(TMP, "og.html"), html);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(`file://${TMP}/og.html`);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(200);
const out = path.join(PUBLIC, "images/og/heypsych.png");
await page.screenshot({ path: out, type: "png" });
await browser.close();
console.log(`wrote ${path.relative(ROOT, out)} (scene: ${scene})`);
