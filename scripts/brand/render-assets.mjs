#!/usr/bin/env node
/**
 * Render every HeyPsych brand asset from the mark in
 * src/components/brand/Wordmark.tsx.
 *
 *   node scripts/brand/render-assets.mjs [path/to/newsreader-latin.woff2]
 *
 * Without a path, the Newsreader latin file is found in the last `next build`
 * output (.next/static). Needs Playwright's Chromium and Python fontTools
 * (outlining runs through scripts/brand/outline-wordmark.py with the brotli
 * shim, so no extra packages).
 *
 * Writes: public/favicon.svg, favicon.ico, favicon-{16,32,48,96,192}x….png,
 * apple-touch-icon.png, android-chrome-{192,512}x….png, logo.svg,
 * logo-reverse.svg, logo-mono.svg, logo-mono-reverse.svg, logo-mark.svg,
 * logo-mark-reverse.svg, images/logo.png, images/logo-wordmark.png.
 */
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const PUBLIC = path.join(ROOT, "public");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "heypsych-brand-"));

// --- The mark, read from its single source --------------------------------------
const source = fs.readFileSync(path.join(ROOT, "src/components/brand/Wordmark.tsx"), "utf8");
const pick = (re) => {
  const m = source.match(re);
  if (!m) throw new Error(`Wordmark.tsx: ${re} not found`);
  return m[1];
};
const LEAF = { sage: pick(/sage:\s*"(M[^"]+)"/), evergreen: pick(/evergreen:\s*"(M[^"]+)"/) };
const C = {
  evergreen: pick(/evergreen:\s*"(#[0-9A-Fa-f]{6})"/),
  sage: pick(/sage:\s*"(#[0-9A-Fa-f]{6})"/),
  ink: pick(/ink:\s*"(#[0-9A-Fa-f]{6})"/),
  paleSage: pick(/paleSage:\s*"(#[0-9A-Fa-f]{6})"/),
  ivory: pick(/ivory:\s*"(#[0-9A-Fa-f]{6})"/),
};
const TONES = {
  color: { sage: C.sage, evergreen: C.evergreen, name: C.ink },
  reverse: { sage: C.sage, evergreen: C.paleSage, name: C.paleSage },
  mono: { sage: C.ink, evergreen: C.ink, name: C.ink },
  "mono-reverse": { sage: "#FFFFFF", evergreen: "#FFFFFF", name: "#FFFFFF" },
};
const leaves = (t, transform = "") =>
  `<g${transform ? ` transform="${transform}"` : ""}><path fill="${t.sage}" d="${LEAF.sage}"/><path fill="${t.evergreen}" d="${LEAF.evergreen}"/></g>`;

// --- The font ------------------------------------------------------------------
function findNewsreader() {
  const arg = process.argv[2];
  if (arg) return path.resolve(arg);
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
      // The latin subset is the one whose range starts at U+0000 (minified to U+??).
      if (/font-family:Newsreader;/.test(f) && /unicode-range:U\+(0000|\?\?)/.test(f)) {
        const url = f.match(/url\(\.\.\/media\/([^)]+)\)/);
        if (url) return path.join(ROOT, ".next/static/media", url[1]);
      }
    }
  }
  throw new Error("Newsreader latin woff2 not found; run `next build` or pass its path");
}
const FONT = findNewsreader();

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

// Glyph positions as the browser lays out the live wordmark (kerning, tracking).
fs.copyFileSync(FONT, path.join(TMP, "nr.woff2"));
fs.writeFileSync(
  path.join(TMP, "measure.html"),
  `<html><head><style>@font-face{font-family:NR;src:url(nr.woff2) format("woff2");font-weight:200 800}
   #w{font-family:NR;font-size:1000px;font-weight:600;font-variation-settings:"opsz" 36;letter-spacing:-0.02em;white-space:nowrap;position:absolute;left:0;top:0}</style></head>
   <body style="margin:0"><span id="w">HeyPsych</span></body></html>`
);
await page.goto(`file://${TMP}/measure.html`);
await page.evaluate(() => document.fonts.ready);
const positions = await page.evaluate(() => {
  const node = document.getElementById("w").firstChild;
  const out = [];
  for (let i = 0; i < node.length; i++) {
    const r = document.createRange();
    r.setStart(node, i);
    r.setEnd(node, i + 1);
    out.push({ char: node.data[i], x: r.getBoundingClientRect().left / 1000 });
  }
  return out;
});
fs.writeFileSync(path.join(TMP, "positions.json"), JSON.stringify(positions));
execFileSync("python3", [path.join(ROOT, "scripts/brand/outline-wordmark.py"), FONT, path.join(TMP, "positions.json"), path.join(TMP, "outline.json")], {
  env: { ...process.env, PYTHONPATH: path.join(ROOT, "scripts/brand/shim") },
  stdio: "inherit",
});
const outline = JSON.parse(fs.readFileSync(path.join(TMP, "outline.json"), "utf8"));

// --- Lockup geometry (font units; baseline at y = 0) ------------------------------
// Matches <Wordmark>: mark box 1.18 em, gap 0.22 em, the leaves' root on the baseline.
const em = outline.upem;
const s = (1.18 * em) / 64;
const markTop = 0.03 * em - 56.8 * s;
const textX = 64 * s + 0.22 * em;
const left = 6.5 * s - 0.06 * em;
const right = textX + outline.width + 0.04 * em;
const top = Math.min(markTop + 7.2 * s, -outline.ascender * 0.78) - 0.06 * em;
const bottom = -outline.descender * 0.9 + 0.04 * em;
const W = right - left;
const H = bottom - top;
const lockup = (tone) => {
  const t = TONES[tone];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left.toFixed(1)} ${top.toFixed(1)} ${W.toFixed(1)} ${H.toFixed(1)}" width="${Math.round((W / H) * 64)}" height="64" role="img" aria-label="HeyPsych">
  ${leaves(t, `translate(0 ${markTop.toFixed(2)}) scale(${s.toFixed(4)})`)}
  <path fill="${t.name}" transform="translate(${textX.toFixed(1)} 0)" d="${outline.d}"/>
</svg>
`;
};
const markSvg = (tone, viewBox = "0 0 64 64") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="64" height="64" role="img" aria-label="HeyPsych">${leaves(TONES[tone])}</svg>\n`;

fs.writeFileSync(path.join(PUBLIC, "logo.svg"), lockup("color"));
fs.writeFileSync(path.join(PUBLIC, "logo-reverse.svg"), lockup("reverse"));
fs.writeFileSync(path.join(PUBLIC, "logo-mono.svg"), lockup("mono"));
fs.writeFileSync(path.join(PUBLIC, "logo-mono-reverse.svg"), lockup("mono-reverse"));
fs.writeFileSync(path.join(PUBLIC, "logo-mark.svg"), markSvg("color"));
fs.writeFileSync(path.join(PUBLIC, "logo-mark-reverse.svg"), markSvg("reverse"));
// Browser tabs: cropped tight so the leaves fill a 16px square; on a dark tab
// strip the evergreen leaf turns pale so the pair stays visible.
fs.writeFileSync(
  path.join(PUBLIC, "favicon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 4 56 56" width="64" height="64"><style>.e{fill:${C.evergreen}}.s{fill:${C.sage}}@media (prefers-color-scheme:dark){.e{fill:${C.paleSage}}}</style><path class="s" d="${LEAF.sage}"/><path class="e" d="${LEAF.evergreen}"/></svg>\n`
);

// --- Rasters ---------------------------------------------------------------------
async function render(file, width, height, body, background = null) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<html><body style="margin:0;width:${width}px;height:${height}px;${background ? `background:${background}` : ""}">${body}</body></html>`);
  await page.screenshot({ path: path.join(PUBLIC, file), omitBackground: !background, clip: { x: 0, y: 0, width, height } });
}
const tab = (size) => `<svg width="${size}" height="${size}" viewBox="4 4 56 56">${leaves(TONES.color)}</svg>`;
const centred = (size, share) => {
  const m = Math.round(size * share);
  const o = Math.round((size - m) / 2);
  return `<svg style="position:absolute;left:${o}px;top:${o}px" width="${m}" height="${m}" viewBox="0 0 64 64">${leaves(TONES.color)}</svg>`;
};
for (const size of [16, 32, 48, 96, 192]) await render(`favicon-${size}x${size}.png`, size, size, tab(size));
await render("favicon-256.tmp.png", 256, 256, tab(256));
await render("apple-touch-icon.png", 180, 180, centred(180, 0.62), C.ivory);
await render("android-chrome-192x192.png", 192, 192, centred(192, 0.58), C.ivory);
await render("android-chrome-512x512.png", 512, 512, centred(512, 0.58), C.ivory);
await render("images/logo.png", 512, 512, centred(512, 0.7), "#FFFFFF");
await render(
  "images/logo-wordmark.png",
  616,
  134,
  `<div style="display:flex;align-items:center;justify-content:center;width:616px;height:134px">${lockup("color").replace(/width="\d+" height="64"/, 'height="86"')}</div>`,
  "#FFFFFF"
);
await browser.close();

execFileSync(
  "python3",
  [
    "-c",
    `from PIL import Image
base = Image.open("public/favicon-256.tmp.png")
crisp = [Image.open(f"public/favicon-{s}x{s}.png") for s in (16, 32, 48)]
crisp[0].save("public/favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)], append_images=crisp[1:])`,
  ],
  { cwd: ROOT, stdio: "inherit" }
);
fs.rmSync(path.join(PUBLIC, "favicon-256.tmp.png"));
console.log("brand assets written to public/");
