#!/usr/bin/env node
/**
 * Render HeyPsych illustrations (public/illustrations/*.svg) in Chromium, the
 * browser most visitors see them in, so every drawing is checked by eye before
 * it ships (docs/active/design/ILLUSTRATION.md §5).
 *
 *   node scripts/brand/render-illustrations.mjs check <outDir> [id…]
 *       For each id: <id>.png, the drawing at its full size (1×), and
 *       <id>-crops.png, the 16:9, 1:1 and 3:4 crops at the registry's focus
 *       beside a 360px-wide tile (the smallest size it must stay legible at).
 *
 *   node scripts/brand/render-illustrations.mjs sheet <out.png> [id…] [--before <dir>] [--cols <n>] [--title <text>]
 *       A contact sheet of the given ids (all registered ids when none are
 *       given), labelled with id and file size. With --before, an id whose
 *       earlier drawing is in <dir>/<id>.svg is shown before → after.
 *
 * Sizes, files and focus come from src/lib/illustrations/registry.ts. Needs
 * Playwright's Chromium. Nothing here runs at request time.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const ART = path.join(ROOT, "public", "illustrations");

/** id → { file, width, height, focus } read from the registry's one-line entries. */
function readRegistry() {
  const src = fs.readFileSync(path.join(ROOT, "src/lib/illustrations/registry.ts"), "utf8");
  const out = {};
  for (const line of src.split("\n")) {
    const m = line.match(/^\s*"?([a-z0-9-]+)"?:\s*\{(.*)\},?\s*$/);
    if (!m || !/\balt:/.test(m[2])) continue;
    const body = m[2];
    const str = (k) => body.match(new RegExp(`\\b${k}:\\s*"([^"]*)"`))?.[1];
    const num = (k) => Number(body.match(new RegExp(`\\b${k}:\\s*(\\d+)`))?.[1]) || undefined;
    out[m[1]] = {
      file: str("file") ?? `${m[1]}.svg`,
      width: num("width") ?? 1200,
      height: num("height") ?? 900,
      focus: str("focus") ?? "65% 50%",
    };
  }
  return out;
}

function args() {
  const [mode, target, ...rest] = process.argv.slice(2);
  const opts = { ids: [] };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === "--before") opts.before = path.resolve(rest[++i]);
    else if (rest[i] === "--cols") opts.cols = Number(rest[++i]);
    else if (rest[i] === "--title") opts.title = rest[++i];
    else opts.ids.push(rest[i]);
  }
  if (!["check", "sheet"].includes(mode) || !target) {
    console.error("usage: render-illustrations.mjs check <outDir> [id…] | sheet <out.png> [id…] [--before dir] [--cols n] [--title text]");
    process.exit(1);
  }
  return { mode, target: path.resolve(target), ...opts };
}

const kb = (file) => (fs.statSync(file).size / 1024).toFixed(1);
const url = (file) => pathToFileURL(file).href;
const page = (body, css = "") =>
  `<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0}body{background:#FBF9F4;font:13px/1.3 -apple-system,system-ui,sans-serif;color:#1F2522;padding:24px}${css}</style></head><body>${body}</body></html>`;

async function shoot(browser, html, out, width) {
  const tmp = path.join(path.dirname(out), `.render-${process.pid}.html`);
  fs.writeFileSync(tmp, html);
  const p = await browser.newPage({ viewport: { width, height: 400 }, deviceScaleFactor: 1 });
  await p.goto(url(tmp));
  await p.evaluate(async () => {
    await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => (img.onload = img.onerror = r)))));
  });
  await p.screenshot({ path: out, fullPage: true });
  await p.close();
  fs.rmSync(tmp);
}

async function check(browser, reg, ids, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  for (const id of ids) {
    const a = reg[id];
    const file = path.join(ART, a.file);
    const src = url(file);
    await shoot(browser, page(`<img src="${src}" width="${a.width}" height="${a.height}" style="display:block">`, "body{padding:0}"), path.join(outDir, `${id}.png`), a.width);
    const crop = (w, h, label) =>
      `<figure><div style="width:${w}px;height:${h}px;overflow:hidden;border-radius:18px"><img src="${src}" style="width:100%;height:100%;object-fit:cover;object-position:${a.focus}"></div><figcaption>${label}</figcaption></figure>`;
    const tileH = Math.round((360 * a.height) / a.width);
    const body = `<h1 style="font-size:15px;margin-bottom:12px">${id} · ${kb(file)} KB · focus ${a.focus}</h1><div style="display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap">${crop(480, 270, "16:9")}${crop(300, 300, "1:1")}${crop(225, 300, "3:4")}${crop(360, tileH, "360px tile")}</div>`;
    await shoot(browser, page(body, "figcaption{margin-top:6px;color:#686F6A}"), path.join(outDir, `${id}-crops.png`), 1500);
    console.log(`${id}: ${kb(file)} KB`);
  }
}

async function sheet(browser, reg, ids, out, opts) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const cols = opts.cols ?? (opts.before ? 2 : 4);
  const cell = (id) => {
    const a = reg[id];
    const file = path.join(ART, a.file);
    const now = `<figure><img src="${url(file)}" style="width:100%;aspect-ratio:${a.width}/${a.height};display:block;border-radius:14px"><figcaption><b>${id}</b> · ${kb(file)} KB</figcaption></figure>`;
    const old = opts.before && path.join(opts.before, `${id}.svg`);
    if (old && fs.existsSync(old)) {
      const was = `<figure><img src="${url(old)}" style="width:100%;aspect-ratio:4/3;object-fit:cover;display:block;border-radius:14px"><figcaption>before · ${kb(old)} KB</figcaption></figure>`;
      return `<div class="pair">${was}${now}</div>`;
    }
    return now;
  };
  const title = opts.title ? `<h1 style="font:600 22px/1.2 Georgia,serif;margin-bottom:18px">${opts.title}</h1>` : "";
  const body = `${title}<div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:22px 18px">${ids.map(cell).join("")}</div>`;
  const css = "figcaption{margin-top:6px;color:#4D5550}.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}";
  await shoot(browser, page(body, css), out, cols * (opts.before ? 640 : 380) + 48);
  console.log(`sheet: ${out} (${ids.length} drawings)`);
}

const opts = args();
const reg = readRegistry();
const ids = opts.ids.length ? opts.ids : Object.keys(reg);
const unknown = ids.filter((id) => !reg[id]);
if (unknown.length) {
  console.error(`not in the registry: ${unknown.join(", ")}`);
  process.exit(1);
}
const browser = await chromium.launch();
try {
  if (opts.mode === "check") await check(browser, reg, ids, opts.target);
  else await sheet(browser, reg, ids, opts.target, opts);
} finally {
  await browser.close();
}
