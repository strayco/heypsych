#!/usr/bin/env node
/**
 * Human journeys (docs/active/PRODUCT.md §8; the HeyPsych 1.0 directive §48):
 * walks the realistic routes people take through HeyPsych, at desktop and
 * phone width, and saves a screenshot of every step so a person can judge
 * whether each journey reaches value quickly, stays oriented and offers an
 * obvious next step. Fails on page errors, sideways scrolling or a step whose
 * page does not load.
 *
 *   node scripts/verify/journeys.mjs <base> <outDir> [--only <journey-id>]
 *
 * Steps search the way a visitor does (the header search, then Enter) and
 * follow links by their visible words, so they exercise the real interface.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const onlyAt = args.indexOf("--only");
const only = onlyAt >= 0 ? args.splice(onlyAt, 2)[1] : null;
const [BASE = "http://localhost:3200", OUT = "Claude outputs/journeys"] = args;
fs.mkdirSync(OUT, { recursive: true });

/** Each step: go to a URL, search as a visitor, or follow a link or button by its words. */
const JOURNEYS = [
  {
    id: "patient-adhd",
    who: "A person searches for ADHD, understands it, explores assessment, compares treatments and finds care",
    // A clear name goes straight to its page, so the search lands on ADHD itself.
    steps: [{ goto: "/" }, { search: "ADHD" }, { follow: /^Getting assessed/i, optional: true }, { follow: /^Treatment\b/i, in: "main", optional: true }, { goto: "/find-support" }],
  },
  {
    id: "parent-teen-anxiety",
    who: "A parent worried about their teenager's anxiety",
    steps: [{ goto: "/" }, { search: "anxiety in teenagers" }, { goto: "/find-support" }, { follow: /child|teen/i, optional: true }],
  },
  {
    id: "medication-user",
    who: "Someone prescribed sertraline wants side effects, risks and questions for their clinician",
    steps: [{ goto: "/" }, { search: "zoloft" }, { follow: /side effects/i, optional: true }],
  },
  {
    id: "affordable-care",
    who: "Someone looking for realistic, affordable support",
    steps: [{ goto: "/" }, { search: "therapist without insurance" }, { follow: /lower-cost|affordable|free/i, optional: true }],
  },
  {
    id: "therapist-replacing-software",
    who: "A therapist replacing practice software without losing capabilities",
    steps: [{ goto: "/practice" }, { search: "SimplePractice alternatives" }, { follow: /alternatives/i, optional: true }],
  },
  {
    id: "psychiatrist-telehealth-practice",
    who: "A psychiatrist designing a private-pay telehealth practice",
    steps: [{ goto: "/architect" }, { follow: /start(ing)? (my own|a) practice/i, optional: true }, { follow: /telehealth/i, optional: true }],
  },
  {
    id: "psychologist-measurement",
    who: "A psychologist exploring assessment and outcome-measurement technology",
    steps: [{ goto: "/practice" }, { follow: /measurement/i, optional: true }],
  },
  {
    id: "group-adding-clinician",
    who: "A group practice owner weighing another clinician",
    steps: [{ goto: "/architect?plan=add-clinician" }],
  },
  {
    id: "digital-support",
    who: "Someone looking for an app or online support between appointments, and what it costs and does with their data",
    steps: [{ goto: "/find-support" }, { follow: /Support between appointments/i }, { follow: /^Sleep/i, optional: true }],
  },
  {
    id: "researcher-evidence",
    who: "An experienced clinician reaching the evidence beneath a public explanation",
    steps: [{ goto: "/conditions/attention-deficit-hyperactivity-disorder" }, { follow: /clinical detail/i, optional: true }],
  },
];

const browser = await chromium.launch();
let problems = 0;
const log = [];
for (const view of [
  { name: "desktop", viewport: { width: 1440, height: 900 } },
  { name: "phone", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
]) {
  const ctx = await browser.newContext({ viewport: view.viewport, isMobile: view.isMobile, hasTouch: view.hasTouch });
  await ctx.route("**/_vercel/**", (r) => r.abort());
  for (const j of JOURNEYS) {
    if (only && j.id !== only) continue;
    const page = await ctx.newPage();
    page.on("pageerror", (e) => {
      problems++;
      log.push(`${view.name} ${j.id}: page error ${e.message.slice(0, 140)}`);
    });
    let n = 0;
    for (const step of j.steps) {
      n++;
      const label = step.goto ? `go ${step.goto}` : step.search ? `search "${step.search}"` : `follow ${step.follow}`;
      try {
        if (step.goto) {
          await page.goto(BASE + step.goto, { waitUntil: "networkidle", timeout: 60000 });
        } else if (step.search) {
          const box = page.getByRole("combobox", { name: /search/i }).first();
          if (await box.isVisible().catch(() => false)) {
            await box.fill(step.search);
          } else {
            await page.locator("#site-header").getByRole("button", { name: /search/i }).first().click();
            await page.getByRole("dialog", { name: /search/i }).getByRole("combobox").fill(step.search);
          }
          await page.waitForTimeout(700);
          await page.screenshot({ path: path.join(OUT, `${view.name}-${j.id}-${n}a-suggestions.png`) });
          await page.keyboard.press("Enter");
          await page.waitForLoadState("networkidle");
          await page.waitForTimeout(1500);
        } else if (step.follow) {
          // `in` scopes the search (a condition's "Treatment" part, not the header's Treatment destination).
          const scope = step.in ? page.locator(step.in) : page;
          const target = scope.getByRole("link", { name: step.follow }).or(scope.getByRole("button", { name: step.follow })).or(scope.getByRole("tab", { name: step.follow })).first();
          if (!(await target.isVisible().catch(() => false))) {
            if (step.optional) {
              log.push(`${view.name} ${j.id} step ${n}: no visible ${step.follow} (optional, skipped)`);
              continue;
            }
            throw new Error(`nothing visible matches ${step.follow}`);
          }
          await target.click();
          await page.waitForLoadState("networkidle");
          await page.waitForTimeout(900);
        }
        const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        if (sideways) {
          problems++;
          log.push(`${view.name} ${j.id} step ${n}: page scrolls sideways at ${page.url()}`);
        }
        await page.screenshot({ path: path.join(OUT, `${view.name}-${j.id}-${n}.png`) });
        log.push(`${view.name} ${j.id} step ${n} (${label}) → ${page.url().replace(BASE, "")}`);
      } catch (e) {
        problems++;
        log.push(`${view.name} ${j.id} step ${n} (${label}) FAILED: ${e.message.slice(0, 160)}`);
        break;
      }
    }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(OUT, "journeys.log"), log.join("\n") + "\n");
console.log(log.join("\n"));
console.log(problems ? `\n${problems} problem(s)` : "\nAll journeys walked without page errors or sideways scroll.");
process.exit(problems ? 1 : 0);
