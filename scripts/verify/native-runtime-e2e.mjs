#!/usr/bin/env node
/**
 * Native runtime acceptance check (D-017), against a running production server.
 *
 *  1. Start `next start` with no model credentials and the egress recorder:
 *       EGRESS_LOG=/tmp/egress.jsonl NODE_OPTIONS="--require ./scripts/verify/egress-guard.cjs" npx next start -p 3400
 *  2. node scripts/verify/native-runtime-e2e.mjs http://localhost:3400 /tmp/egress.jsonl
 *
 * Drives real professional workflows in a headless browser, then fails if the
 * server opened a connection to any model provider or to any host outside
 * the allowlist, or if the compiled bundles mention a model-provider host.
 */

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3400";
const LOG = process.argv[3] ?? "/tmp/egress.jsonl";
const ROOT = process.cwd();

const MODEL_HOSTS = [
  "api.openai.com", "api.anthropic.com", "generativelanguage.googleapis.com", "aiplatform.googleapis.com",
  "api.cohere.ai", "api.cohere.com", "api.mistral.ai", "openrouter.ai", "api.groq.com", "api.together.xyz",
  "api.perplexity.ai", "bedrock-runtime", "api-inference.huggingface.co", "api.replicate.com",
];
// Infrastructure the product may legitimately reach. Anything else fails for review.
const ALLOWED = [/^localhost$/, /^127\.0\.0\.1$/, /^::1$/, /^\[::1\]$/, /^\/tmp\//, /^\/private\/tmp\//, /\.supabase\.co$/, /^api\.stripe\.com$/, /^api\.resend\.com$/];

const steps = [];
const step = async (name, fn) => {
  const t = Date.now();
  await fn();
  steps.push(`${name} (${Date.now() - t} ms)`);
};

fs.writeFileSync(LOG, "", { flag: "a" });
const before = fs.readFileSync(LOG, "utf8").split("\n").filter(Boolean).length;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

await step("home", async () => { await page.goto(`${BASE}/`, { waitUntil: "networkidle" }); });
await step("blueprint page: the way in, then the sample composed on the server from the live catalog", async () => {
  await page.goto(`${BASE}/blueprint`, { waitUntil: "networkidle" });
  await page.getByRole("link", { name: /Design your practice/ }).first().waitFor();
  await page.getByRole("link", { name: /See a complete example/ }).first().waitFor();
  await page.goto(`${BASE}/blueprint/example`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: "Maple Street Counseling" }).waitFor();
  await page.getByRole("heading", { name: "The practice, stage by stage" }).first().waitFor();
});
await step("clinician tool profile", async () => { await page.goto(`${BASE}/tools/for-clinicians`, { waitUntil: "networkidle" }); });
await step("explore: the work of a practice and what does it", async () => {
  await page.goto(`${BASE}/practice`, { waitUntil: "networkidle" });
  await page.getByRole("group", { name: "Domains of the work" }).getByRole("button", { name: /Payments and revenue/ }).click();
  await page.getByRole("button", { name: /Insurance billing/ }).first().click();
  await page.getByRole("link", { name: /See how it fits my practice/ }).first().waitFor();
});
await step("architect: opens straight into the practice, stage by stage", async () => {
  await page.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: /A solo therapy practice/ }).waitFor({ timeout: 60000 });
  await page.getByRole("heading", { name: "The practice, stage by stage" }).waitFor({ timeout: 30000 });
  await page.getByRole("tab", { name: /^Care/ }).click();
  await page.getByRole("tabpanel").getByRole("heading", { name: "Care" }).waitFor();
});
await step("architect: taking insurance → its consequences → compare → apply → undo", async () => {
  // A decision taken inside the workspace previews its change.
  await page.getByRole("button", { name: /Accept insurance/ }).click();
  // The consequences across the practice: the stage it reaches, the money, and what it takes.
  const preview = page.getByRole("region", { name: /What would change if you took insurance as well/ });
  await preview.waitFor();
  await preview.getByText(/Billing now includes insurance claims/).waitFor();
  await preview.getByText(/credentialed with that insurer first/).waitFor();
  await page.getByRole("tab", { name: /^Payment: changes/ }).waitFor();
  await page.getByRole("button", { name: "Compare side by side" }).click();
  const column = page.getByRole("columnheader", { name: /Take insurance too/ });
  await column.waitFor();
  await page.waitForFunction(() => !document.body.innerText.includes("Working it out again"), null, { timeout: 30000 });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Apply to my practice" }).click();
  await page.getByRole("button", { name: "Undo" }).first().click();
  await page.getByRole("radio", { name: /Private pay only/ }).waitFor();
});
await step("architect: every setup", async () => {
  await page.getByRole("button", { name: /Other ways to run it/ }).click();
  await page.getByRole("button", { name: "Every complete setup" }).click();
  await page.waitForSelector("text=not beaten on every count");
  await page.keyboard.press("Escape");
});
await step("server paths with I/O (products API, gap counter)", async () => {
  await page.request.get(`${BASE}/api/architect/products?limit=100`);
  await page.request.post(`${BASE}/api/intelligence/gaps-seen`, { headers: { origin: BASE }, data: { gapIds: ["pricing-unknown:mentalyc"] } });
});
await step("architect: choosing one tool → the full model", async () => {
  // A first visit from a link opens the practice its question implies (here a prescriber's).
  // Cleared from another page, so the workspace cannot save its practice back on the way out.
  await page.goto(`${BASE}/blueprint`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/architect?plan=choose-tool&services=meds`, { waitUntil: "networkidle" });
  await page.getByRole("heading", { name: /A tool for/ }).first().waitFor({ timeout: 30000 });
  // A prescribing practice's money waits for its own visits and fees: that is where the model opens.
  await page.getByRole("button", { name: "Set visits and fees" }).first().click();
  await page.waitForSelector("text=A year at full caseload");
  await page.keyboard.press("Escape");
});
await browser.close();

const all = fs.readFileSync(LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const loaded = all.some((l) => l.kind === "loaded");
const lines = all.slice(before).filter((l) => l.kind !== "loaded");
const hosts = [...new Set(lines.map((l) => l.host))].sort();
const modelHits = hosts.filter((h) => MODEL_HOSTS.some((m) => h.includes(m)));
const unknown = hosts.filter((h) => !ALLOWED.some((re) => re.test(h)));

// Compiled bundles: server and client output.
const bundleHits = [];
const scan = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) scan(full);
    else if (/\.(js|mjs|cjs)$/.test(e.name)) {
      const text = fs.readFileSync(full, "utf8");
      for (const m of MODEL_HOSTS) if (text.includes(m)) bundleHits.push(`${path.relative(ROOT, full)} → ${m}`);
    }
  }
};
scan(path.join(ROOT, ".next/server"));
scan(path.join(ROOT, ".next/static"));

console.log(JSON.stringify({ steps, connections: lines.length, hosts, modelHits, unknownHosts: unknown, bundleHits: bundleHits.slice(0, 10), pageErrors: errors.slice(0, 5) }, null, 2));
if (!loaded) console.log("FAIL: the egress recorder never loaded in the server; start it with NODE_OPTIONS=--require ./scripts/verify/egress-guard.cjs");
const ok = loaded && modelHits.length === 0 && unknown.length === 0 && bundleHits.length === 0;
console.log(ok ? "PASS: native runtime (no model-provider connections or bundle references)" : "FAIL");
process.exit(ok ? 0 : 1);
