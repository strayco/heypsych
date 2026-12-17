#!/usr/bin/env node
/**
 * Production integrity check: is the live site the release we meant to ship?
 *
 *   node scripts/verify/production-integrity.mjs [base] [--expect <sha>] [--wait <s>] [--site <origin>] [--no-browser]
 *
 *   base          site to check (default https://heypsych.com; http://localhost:3400 for `next start`)
 *   --expect      commit that should be live; pages carry it in <meta name="hp-release">
 *   --wait        seconds to wait for --expect to go live (default 0)
 *   --site        origin canonicals must point to (default https://heypsych.com)
 *   --no-browser  skip the computed-style checks (they need Playwright's Chromium)
 *
 * The intended release is the source in this checkout: theme tokens and hp-*
 * classes come from src/app/globals.css, routes from src/app. It checks that
 * the live pages carry that release, that every stylesheet and script they
 * reference is served, that the stylesheet holds the release's classes and
 * token values, that buttons and panels compute to those tokens, and that
 * every indexable page names itself as canonical.
 *
 * .github/workflows/production-integrity.yml runs it after every production
 * deployment. It exists because a stale Turbopack build cache once shipped the
 * previous stylesheet beside new pages (docs/active/RELEASING.md).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// Pages that must load, carry the release and share one global stylesheet.
export const PAGES = [
  "/",
  "/practice",
  "/architect",
  "/about",
  "/conditions/attention-deficit-hyperactivity-disorder",
  "/treatments/sertraline-zoloft",
  "/tools/for-clinicians/ehr-practice-management/intakeq-practiceq",
];

// Views whose buttons and panels are checked in a browser.
export const VIEWS = [
  { path: "/", width: 1440, height: 900 },
  { path: "/", width: 390, height: 844 },
  { path: "/tools/for-clinicians/ehr-practice-management/intakeq-practiceq", width: 1440, height: 900 },
  { path: "/conditions/attention-deficit-hyperactivity-disorder", width: 1440, height: 900 },
];

// Core utilities the design depends on. Each must be emitted with its token
// value. If the design retires one, remove it here.
export const CORE_UTILITIES = [
  ["bg-evergreen-700", "background-color", "evergreen-700"],
  ["bg-evergreen-800", "background-color", "evergreen-800"],
  ["bg-paper", "background-color", "paper"],
  ["text-evergreen-700", "color", "evergreen-700"],
];

// ---------------------------------------------------------------- source

/** Theme colours: `--color-evergreen-800: #17432F` → { "evergreen-800": "#17432f" }, plus --hp-* hex values. */
export function parseTokens(css) {
  const tokens = {};
  for (const m of css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g)) tokens[m[1]] = m[2].toLowerCase();
  for (const m of css.matchAll(/--(hp-[a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g)) tokens[m[1]] = m[2].toLowerCase();
  return tokens;
}

/** Component classes the stylesheet defines: .hp-display, .hp-rise, … */
export function parseComponentClasses(css) {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...new Set([...withoutComments.matchAll(/\.(hp-[a-z0-9-]+)/g)].map((m) => m[1]))].sort();
}

/** Static routes from page files: no dynamic, private (_), parallel (@) or admin segments. */
export function staticRoutes(appDir) {
  const routes = [];
  const walk = (dir, segments) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        const name = entry.name;
        if (/^[_@[]/.test(name) || name === "api" || name.startsWith("hp-ctrl")) continue;
        walk(path.join(dir, name), /^\(.+\)$/.test(name) ? segments : [...segments, name]);
      } else if (/^page\.(tsx|ts|jsx|js)$/.test(entry.name)) {
        routes.push("/" + segments.join("/"));
      }
    }
  };
  walk(appDir, []);
  return [...new Set(routes)].sort();
}

// ---------------------------------------------------------------- colour

export function hexToRgb(hex) {
  let h = hex.replace("#", "");
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

/** "rgb(23, 67, 47)" / "rgba(0, 0, 0, 0)" → [r, g, b, a] */
export function parseRgb(value) {
  const m = String(value).match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/);
  if (!m) return null;
  let a = m[4] === undefined ? 1 : m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return [Number(m[1]), Number(m[2]), Number(m[3]), a];
}

export function sameColour(a, b) {
  return a && b && a[3] !== 0 && (a[3] ?? 1) >= 0.99 && [0, 1, 2].every((i) => Math.abs(a[i] - b[i]) <= 1);
}

export function contrast(a, b) {
  const lum = ([r, g, b]) => {
    const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// ---------------------------------------------------------------- html

export const canonicalOf = (html) => html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/)?.[1] ?? null;
export const releaseOf = (html) => html.match(/<meta[^>]+name="hp-release"[^>]+content="([^"]*)"/)?.[1] ?? null;
export const isNoindex = (html) => /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/.test(html);
export const assetsOf = (html) => [...new Set([...html.matchAll(/(?:href|src)="(\/_next\/static\/[^"?#]+)/g)].map((m) => m[1]))];

/** Failures of a stylesheet against the release's classes and core token values. */
export function checkStylesheet(css, { classes, tokens, utilities = CORE_UTILITIES }) {
  const failures = [];
  const missing = classes.filter((c) => !new RegExp(`\\.${c}(?![a-z0-9-])`).test(css));
  if (missing.length) failures.push(`missing component classes: ${missing.map((c) => "." + c).join(", ")}`);
  for (const [cls, prop, token] of utilities) {
    const want = tokens[token];
    if (!want) {
      failures.push(`token --color-${token} not found in globals.css`);
      continue;
    }
    const rule = css.match(new RegExp(`\\.${cls.replace(/[-/]/g, "\\$&")}\\{([^}]*)\\}`));
    const got = rule?.[1].match(new RegExp(`(?:^|;)${prop}:\\s*(#[0-9a-fA-F]{3,8})`))?.[1];
    if (!rule) failures.push(`.${cls} is not in the stylesheet`);
    else if (!got || !sameColour([...hexToRgb(got), 1], [...hexToRgb(want), 1]))
      failures.push(`.${cls} is ${got ?? "not a hex colour"}, the release says ${want}`);
  }
  return failures;
}

// ---------------------------------------------------------------- network

async function get(url, { redirect = "follow", tries = 2 } = {}) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, {
        redirect,
        headers: { "User-Agent": "HeyPsych-integrity-check/1.0", "Cache-Control": "no-cache" },
        signal: AbortSignal.timeout(30000),
      });
      return { status: res.status, type: res.headers.get("content-type") || "", text: await res.text() };
    } catch (error) {
      if (i + 1 >= tries) return { status: 0, type: "", text: "", error: String(error) };
    }
  }
}

async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    })
  );
  return out;
}

// ---------------------------------------------------------------- main

function parseArgs(argv) {
  const args = { base: "https://heypsych.com", site: "https://heypsych.com", expect: null, wait: 0, browser: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--expect") args.expect = argv[++i];
    else if (a === "--wait") args.wait = Number(argv[++i]) || 0;
    else if (a === "--site") args.site = argv[++i].replace(/\/$/, "");
    else if (a === "--no-browser") args.browser = false;
    else if (!a.startsWith("--")) args.base = a.replace(/\/$/, "");
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const sections = [];
  const section = (name, failures, detail) => sections.push({ name, failures, detail });
  const url = (p) => args.base + p;
  const selfCanonical = (p) => args.site + (p === "/" ? "" : p);
  const sameUrl = (a, b) => a && b && a.replace(/\/$/, "") === b.replace(/\/$/, "");

  const globals = fs.readFileSync(path.join(ROOT, "src/app/globals.css"), "utf8");
  const tokens = parseTokens(globals);
  const classes = parseComponentClasses(globals);
  console.log(`Production integrity: ${args.base}`);

  // 1. The intended release is live.
  let home = await get(url("/"));
  if (args.expect) {
    const deadline = Date.now() + args.wait * 1000;
    while (!releaseOf(home.text)?.startsWith(args.expect) && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 10000));
      home = await get(url("/?integrity=" + Date.now()));
    }
  }
  const live = releaseOf(home.text);
  const releaseFailures = [];
  if (home.status !== 200) releaseFailures.push(`home returned ${home.status || home.error}`);
  if (args.expect && !live?.startsWith(args.expect)) releaseFailures.push(`live release is ${live ?? "unmarked"}, expected ${args.expect}`);
  section("release", releaseFailures, live ? `${live.slice(0, 12)}${args.expect ? " (expected)" : ""}` : "unmarked");
  if (releaseFailures.length) return report(sections);

  // Right after a deploy, a page can still come from the previous release for
  // a few seconds while caches turn over. Re-fetch such a page for up to 90
  // seconds before calling it a mixed release.
  const fetchLive = async (p, options) => {
    let res = await get(url(p), options);
    for (let i = 0; i < 9 && res.status === 200 && releaseOf(res.text) !== live; i++) {
      await new Promise((r) => setTimeout(r, 10000));
      res = await get(url(p), options);
    }
    return res;
  };

  // 2. Key pages load, carry the same release and name themselves canonical.
  const pages = await pool(PAGES, 4, async (p) => ({ path: p, ...(await fetchLive(p)) }));
  const pageFailures = [];
  for (const page of pages) {
    if (page.status !== 200) pageFailures.push(`${page.path} returned ${page.status || page.error}`);
    else {
      if (releaseOf(page.text) !== live) pageFailures.push(`${page.path} carries release ${releaseOf(page.text)}, home carries ${live}`);
      if (!sameUrl(canonicalOf(page.text), selfCanonical(page.path))) pageFailures.push(`${page.path} canonical is ${canonicalOf(page.text)}`);
    }
  }
  section("pages", pageFailures, `${pages.length} pages`);

  // 3. Every stylesheet and script they reference is served with its type.
  const assetPaths = [...new Set(pages.flatMap((p) => assetsOf(p.text)))];
  const assets = new Map();
  await pool(assetPaths, 8, async (a) => assets.set(a, await get(url(a))));
  const assetFailures = [];
  for (const [a, res] of assets) {
    const want = a.endsWith(".css") ? "text/css" : a.endsWith(".js") ? "javascript" : null;
    if (res.status !== 200) assetFailures.push(`${a} returned ${res.status || res.error}`);
    else if (want && !res.type.includes(want)) assetFailures.push(`${a} served as ${res.type}`);
  }
  section("assets", assetFailures, `${assets.size} files`);

  // 4. The global stylesheet is this release's, and every page uses the same one.
  const globalSheet = (page) => assetsOf(page.text).find((a) => a.endsWith(".css") && /\.hp-display(?![a-z0-9-])/.test(assets.get(a)?.text ?? ""));
  const homeSheet = globalSheet(pages[0]);
  const sheetFailures = homeSheet
    ? checkStylesheet(assets.get(homeSheet).text, { classes, tokens })
    : [`no stylesheet on the home page defines .hp-display (the release's stylesheet is not being served)`];
  for (const page of pages.slice(1)) {
    const sheet = globalSheet(page);
    if (page.status === 200 && sheet !== homeSheet) sheetFailures.push(`${page.path} uses ${sheet ?? "no release stylesheet"}, home uses ${homeSheet}`);
  }
  section("stylesheet", sheetFailures, homeSheet ? `${path.basename(homeSheet)}: ${classes.length} component classes, ${CORE_UTILITIES.length} core tokens` : "");

  // 5. Crawl files: robots and sitemaps, with sampled sitemap URLs self-canonical.
  const crawlFailures = [];
  const robots = await get(url("/robots.txt"));
  const disallowed = [...robots.text.matchAll(/^disallow:\s*(\S+)/gim)].map((m) => m[1]);
  if (robots.status !== 200 || !/^sitemap:/im.test(robots.text)) crawlFailures.push(`robots.txt ${robots.status}, sitemap line ${/^sitemap:/im.test(robots.text)}`);
  // The sitemap robots.txt points crawlers to, read through this base URL.
  const local = (u) => url(u.replace(args.site, "").replace(/^https?:\/\/[^/]+/, "") || "/");
  const sitemapUrl = robots.text.match(/^sitemap:\s*(\S+)/im)?.[1] ?? "/sitemap.xml";
  const index = await get(local(sitemapUrl));
  const children = [...index.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (index.status !== 200 || !children.length) crawlFailures.push(`${sitemapUrl} ${index.status || index.error} with ${children.length} entries`);
  const samples = [];
  for (const child of children.filter((c) => c.endsWith(".xml"))) {
    const xml = await get(local(child));
    const locs = [...xml.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    if (xml.status !== 200 || !locs.length) crawlFailures.push(`${child} ${xml.status} with ${locs.length} URLs`);
    samples.push(...[locs[0], locs[Math.floor(locs.length / 2)], locs[locs.length - 1]].filter(Boolean));
  }
  await pool([...new Set(samples)], 6, async (u) => {
    const res = await fetchLive(local(u).slice(args.base.length));
    if (res.status !== 200) crawlFailures.push(`sitemap URL ${u} returned ${res.status || res.error}`);
    else if (!isNoindex(res.text) && !sameUrl(canonicalOf(res.text), u)) crawlFailures.push(`sitemap URL ${u} has canonical ${canonicalOf(res.text)}`);
  });
  section("crawl files", crawlFailures, `${children.length} sitemaps, ${new Set(samples).size} sampled URLs`);

  // 6. Every indexable static page names itself canonical.
  const routes = staticRoutes(path.join(ROOT, "src/app")).filter((r) => !disallowed.some((d) => d !== "/" && r.startsWith(d.replace(/\/$/, ""))));
  const canonicalFailures = [];
  const skipped = { redirect: 0, missing: [], noindex: 0 };
  await pool(routes, 6, async (r) => {
    const res = await fetchLive(r, { redirect: "manual" });
    if (res.status >= 300 && res.status < 400) skipped.redirect++;
    else if (res.status === 404) skipped.missing.push(r);
    else if (res.status !== 200) canonicalFailures.push(`${r} returned ${res.status || res.error}`);
    else if (isNoindex(res.text)) skipped.noindex++;
    else if (!sameUrl(canonicalOf(res.text), selfCanonical(r))) canonicalFailures.push(`${r} canonical is ${canonicalOf(res.text)}`);
  });
  section(
    "canonicals",
    canonicalFailures.sort(),
    `${routes.length} static routes (${skipped.redirect} redirect, ${skipped.noindex} noindex, ${skipped.missing.length} switched off: ${skipped.missing.join(" ") || "none"})`
  );

  // 7. Buttons and panels compute to the release's tokens.
  if (args.browser) {
    const computedFailures = [];
    let checked = 0;
    let buttons = 0;
    const spec = process.env.PLAYWRIGHT_MODULE || "playwright";
    const { chromium } = await import(spec.startsWith("/") ? pathToFileURL(spec).href : spec);
    const browser = await chromium.launch();
    const rgbTokens = Object.fromEntries(Object.entries(tokens).map(([k, v]) => [k, hexToRgb(v)]));
    for (const view of VIEWS) {
      const page = await browser.newPage({ viewport: { width: view.width, height: view.height } });
      await page.route("**/_vercel/**", (route) => route.abort());
      const label = `${view.path} at ${view.width}px`;
      try {
        await page.goto(url(view.path), { waitUntil: "networkidle", timeout: 60000 });
        await page.waitForTimeout(400);
        const result = await page.evaluate((tokenMap) => {
          const parse = (v) => {
            const m = String(v).match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?/);
            return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null;
          };
          const interaction = /^(hover|focus|focus-visible|focus-within|active|disabled|group-hover|motion-safe|motion-reduce):/;
          const out = { checked: 0, buttons: [], wrong: [], body: getComputedStyle(document.body).backgroundColor };
          for (const el of document.querySelectorAll('[class*="bg-"]')) {
            const classes = [...el.classList];
            const bare = classes.filter((c) => /^bg-[a-z]+(?:-[a-z]+)*(?:-\d+)?$/.test(c) && tokenMap[c.slice(3)]);
            if (bare.length !== 1) continue;
            if (classes.some((c) => c.includes(":") && /(^|:)bg-/.test(c) && !interaction.test(c))) continue;
            const cs = getComputedStyle(el);
            const want = tokenMap[bare[0].slice(3)];
            const got = parse(cs.backgroundColor);
            out.checked++;
            const same = got && got[3] >= 0.99 && [0, 1, 2].every((i) => Math.abs(got[i] - want[i]) <= 1);
            const text = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
            if (!same) out.wrong.push(`.${bare[0]} computes to ${cs.backgroundColor} ("${text}")`);
            if (el.matches('a, button, [role="button"], [aria-pressed], [aria-selected], summary') && classes.includes("text-white"))
              out.buttons.push({ text, bg: cs.backgroundColor, color: cs.color });
          }
          return out;
        }, rgbTokens);
        checked += result.checked;
        buttons += result.buttons.length;
        for (const w of result.wrong) computedFailures.push(`${label}: ${w}`);
        if (!sameColour(parseRgb(result.body), [...rgbTokens["hp-canvas"], 1])) computedFailures.push(`${label}: page background is ${result.body}, the release says ${tokens["hp-canvas"]}`);
        if (!result.buttons.length) computedFailures.push(`${label}: no filled buttons found to check`);
        for (const b of result.buttons) {
          const bg = parseRgb(b.bg);
          const fg = parseRgb(b.color);
          if (!bg || bg[3] < 0.99 || !fg) computedFailures.push(`${label}: button "${b.text}" has no solid background (${b.bg})`);
          else if (contrast(bg, fg) < 4.5) computedFailures.push(`${label}: button "${b.text}" contrast ${contrast(bg, fg).toFixed(2)} (${b.color} on ${b.bg})`);
        }
      } catch (error) {
        computedFailures.push(`${label}: ${String(error).split("\n")[0]}`);
      } finally {
        await page.close();
      }
    }
    await browser.close();
    section("computed", computedFailures, `${VIEWS.length} views, ${checked} token backgrounds, ${buttons} filled buttons`);
  }

  return report(sections);
}

function report(sections) {
  let failed = 0;
  for (const s of sections) {
    const ok = s.failures.length === 0;
    if (!ok) failed++;
    console.log(`  ${ok ? "PASS" : "FAIL"}  ${s.name.padEnd(11)} ${s.detail ?? ""}`);
    for (const f of s.failures.slice(0, 25)) console.log(`        - ${f}`);
    if (s.failures.length > 25) console.log(`        … and ${s.failures.length - 25} more`);
  }
  console.log(failed ? `FAIL: ${failed} of ${sections.length} checks failed` : `PASS: ${sections.length} checks`);
  process.exitCode = failed ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
