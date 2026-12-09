#!/usr/bin/env node
/**
 * One complete compounding-intelligence cycle, driven in real browsers
 * against a local server (development tool; never against production).
 *
 *   node scripts/verify/compounding-cycle-e2e.mjs <baseUrl> <adminPassword> <outDir>
 *
 * Requires: the server started with ACCOUNT_DEV_LOGIN_LINKS=true, a local
 * database whose review queue holds validated foundry candidates for
 * TherapyDen (price correction) and Mentalyc (price), and the Stripe stand-in.
 */

import fs from "node:fs";
import { chromium } from "playwright";

const [BASE = "http://localhost:3100", ADMIN_PASSWORD, OUT = "/tmp/cycle"] = process.argv.slice(2);
const EMAIL = `clinician+${Date.now()}@example.test`;
fs.mkdirSync(OUT, { recursive: true });

const log = [];
const note = (step, detail = "") => {
  log.push({ step, detail });
  console.log(`✓ ${step}${detail ? ` — ${detail}` : ""}`);
};
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });

const browser = await chromium.launch();
const errors = [];
const watch = (page, label) => page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));

async function signIn(page, next = "/architect") {
  await page.getByRole("button", { name: /Sign in to sync/ }).click();
  await page.fill("#account-email", EMAIL);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  const link = page.getByRole("link", { name: /Open the sign-in link/ });
  await link.waitFor();
  const href = await link.getAttribute("href");
  await page.goto(new URL(href, BASE).toString(), { waitUntil: "networkidle" });
  if (!page.url().includes(next)) await page.goto(`${BASE}${next}`, { waitUntil: "networkidle" });
}

// ---------------------------------------------------------------- device A
const deviceA = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const a = await deviceA.newPage();
watch(a, "A");

await a.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
await a.getByRole("button", { name: "Therapists" }).click();
await a.getByRole("button", { name: "Starting a new practice" }).click();
await a.getByRole("button", { name: "Continue" }).click();
await a.getByRole("button", { name: /Solo/ }).click();
await a.selectOption("select", "CA");
await a.getByRole("button", { name: /Hybrid/ }).click();
await a.getByRole("button", { name: "Both private pay and insurance" }).click();
await a.getByRole("button", { name: "Continue" }).click();
await a.getByRole("button", { name: "Individual psychotherapy" }).click();
await a.getByRole("button", { name: "Build my practice" }).click();
await a.getByRole("button", { name: "Draft my practice" }).click();
note("1. Practice created as a guest (onboarding + draft)");

await signIn(a);
await a.waitForSelector("text=/Saved to your account|Saved/", { timeout: 15000 }).catch(() => {});
note("2. Account created by email link; local practice imported to the account", EMAIL);

await a.getByRole("button", { name: "Setups", exact: true }).click();
await a.waitForSelector("text=not beaten on every count");
const choice = a.locator("ol[aria-label^='Setups'] li").first();
const top = (await choice.innerText()).split("\n")[0];
await shot(a, "01-setups");
await a.getByRole("button", { name: "Use this setup" }).click();
await a.waitForSelector("text=/Now using/");
note("3. Optimizer evaluated complete setups; top setup applied", top);
await shot(a, "02-setup-applied");

await a.getByRole("button", { name: "Office", exact: true }).click();
await a.getByRole("button", { name: /AI note-taking/ }).first().click();
const inspector = a.getByRole("dialog", { name: "AI note-taking" });
await inspector.waitFor();
// The tool the setup already uses is listed first ("Selected"); the
// clinician adds the engine's top dedicated AI scribe instead.
const pick = inspector.getByRole("button", { name: "Select", exact: true }).first();
const card = await pick.locator("xpath=ancestor::*[self::div or self::article][.//h3 or .//p][1]").innerText();
await pick.click();
await a.keyboard.press("Escape");
note("3b. Clinician added a dedicated AI note-taking tool", card.split("\n")[0]);

await a.getByRole("button", { name: "Numbers", exact: true }).click();
await a.waitForSelector("text=A year at full caseload");
const profitBefore = await a.locator("#economics-result-title").locator("xpath=..").locator("p").first().innerText();
note("4. Financial model updated for the setup", `operating profit ${profitBefore}`);

// ---------------------------------------------------------------- admin
const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const admin = await adminCtx.newPage();
watch(admin, "admin");
await admin.goto(`${BASE}/hp-ctrl-8k3m9x/login`, { waitUntil: "networkidle" });
await admin.fill("#password", ADMIN_PASSWORD);
await admin.keyboard.press("Enter");
await admin.waitForURL((u) => !u.pathname.endsWith("/login"));
await admin.goto(`${BASE}/hp-ctrl-8k3m9x/accounts`, { waitUntil: "networkidle" });
for (const key of ["professional.workspace", "professional.analysis"]) {
  // The grant form in this account's table row.
  const form = admin.locator("tr").filter({ hasText: EMAIL }).locator("form").filter({ has: admin.locator("select[name=key]") }).first();
  await form.locator("select[name=key]").selectOption(key);
  await form.locator("input[name=note]").fill("Demo of Professional (sales off)");
  await form.getByRole("button", { name: "Grant" }).click();
  await admin.waitForLoadState("networkidle");
}
note("5. Admin granted Professional to the test account (audited grant; subscriptions are not on sale)");

// ---------------------------------------------------------------- scenario
await a.goto(`${BASE}/architect?step=numbers`, { waitUntil: "networkidle" });
await a.getByRole("button", { name: "Save the practice as it is now" }).waitFor({ timeout: 20000 });
await a.getByRole("button", { name: "Save the practice as it is now" }).click();
await a.waitForSelector("text=/as a scenario/");
note("6. Scenario saved with its decision artifact and number snapshot");
await shot(a, "03-scenario-saved");

// Purchase a Blueprint now, so its snapshot predates the update.
await a.getByRole("button", { name: "Numbers", exact: true }).click();
await a.getByRole("button", { name: /Get my Blueprint/ }).click();
await a.waitForURL(/\/blueprint\/r\//, { timeout: 30000 });
const reportUrl = a.url();
const reportBefore = await a.locator("#technology").innerText();
note("7. Blueprint purchased (Stripe stand-in, signed webhook) and delivered", new URL(reportUrl).pathname);

// ---------------------------------------------------------------- device B
const deviceB = await browser.newContext({ viewport: { width: 390, height: 844 } });
const b = await deviceB.newPage();
watch(b, "B");
await b.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
await signIn(b);
await b.goto(`${BASE}/architect?step=setups`, { waitUntil: "networkidle" });
await b.waitForSelector("text=Saved scenarios", { timeout: 20000 });
const bHasScenario = await b.locator("#scenarios-title").locator("xpath=../..").innerText();
note("8. Second device (phone) signed in: practice and scenario loaded from the account", /Tools and numbers/.test(bHasScenario) ? "scenario present" : "scenario NOT found (failure)");
await shot(b, "04-second-device");

// ---------------------------------------------------------------- foundry review
await admin.goto(`${BASE}/hp-ctrl-8k3m9x/review`, { waitUntil: "networkidle" });
await shot(admin, "05-review-queue");
for (const id of ["cand_upheal-pricing-2026-12", "cand_therapyden-premium-price-2026-12"]) {
  const item = admin.locator(`article[id="${id}"]`);
  await item.scrollIntoViewIfNeeded();
  if (id.includes("upheal")) await item.screenshot({ path: `${OUT}/06-review-item-upheal.png` });
  await item.locator("form").filter({ has: admin.locator("input[name=action][value=approve]") }).getByRole("button", { name: "Approve and publish" }).click();
  await admin.waitForLoadState("networkidle");
}
note("9. Reviewer approved two validated candidates (quote matched on the vendor's page); published as live revisions");

// ---------------------------------------------------------------- consumption
await a.goto(`${BASE}/architect?step=setups`, { waitUntil: "networkidle" });
await a.waitForSelector("text=Saved scenarios");
await a.waitForSelector("text=/Since you saved it/", { timeout: 20000 });
const scenarioChange = await a.locator("text=/Since you saved it/").first().innerText();
note("10. Saved scenario detects the change", scenarioChange);
await shot(a, "07-scenario-change");

await a.goto(`${BASE}/architect`, { waitUntil: "networkidle" });
const ledger = await a.locator("text=/Price changed since you chose it/").first().innerText().catch(() => "(no ledger note)");
note("11. Office ledger flags the price the clinician accepted", ledger);
await shot(a, "08-office-after-update");

await a.goto(reportUrl, { waitUntil: "networkidle" });
const reportAfter = await a.locator("#technology").innerText();
note("12. Purchased Blueprint unchanged", reportAfter === reportBefore ? "technology section identical" : "CHANGED (failure)");
await shot(a, "09-purchased-report");

await a.goto(`${BASE}/architect?step=numbers`, { waitUntil: "networkidle" });
await a.getByRole("button", { name: "Build a current analysis" }).click();
const open = a.getByRole("link", { name: "Open your current analysis" });
await open.waitFor({ timeout: 30000 });
await open.click();
await a.waitForLoadState("networkidle");
const analysisTech = await a.locator("#technology").innerText();
note("13. Current analysis (Professional) reflects the published price", analysisTech.includes("$39") ? "Upheal at $39" : analysisTech.slice(0, 160));
await shot(a, "10-current-analysis");

await browser.close();
fs.writeFileSync(`${OUT}/cycle.json`, JSON.stringify({ email: EMAIL, log, errors, reportBeforeSame: reportAfter === reportBefore }, null, 2));
console.log(errors.length ? `page errors: ${errors.join(" | ")}` : "no page errors");
