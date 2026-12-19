import { test, expect } from "@playwright/test";

/**
 * The technology landscape (/practice): one domain and one workflow open at a
 * time, the rest of a domain on request, deep links by need or capability, a
 * product finder, Practice Architect with the workflow's context, and no
 * platform matrix by default.
 */

test.describe("The technology landscape", () => {
  test("opens on records and notes, with what a practice may already have, and no platform matrix", async ({ page }) => {
    await page.goto("/practice");
    await expect(page.getByRole("heading", { level: 1, name: /technology landscape/i })).toBeVisible();
    await expect(page.locator("#need-title")).toHaveText("Records and notes");
    await expect(page.getByRole("heading", { name: /you may already have it/i })).toBeVisible();
    await expect(page.getByRole("group", { name: "Domains of the work" }).getByRole("button", { name: /delivering care/i })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("link", { name: /^compare these/i })).toHaveAttribute("href", /\/tools\/compare\?tools=.+&need=records/);
    await expect(page.getByRole("table")).toHaveCount(0);
  });

  test("a capability link opens its need, behind More", async ({ page }) => {
    await page.goto("/practice#epcs");
    await expect(page.locator("#need-title")).toHaveText("Prescribing");
    await expect(page.getByRole("link", { name: /see how it fits my practice/i })).toHaveAttribute("href", "/architect?plan=choose-tool&job=prescribing_station&services=meds");
  });

  test("More reveals the rest of a domain, and choosing one opens it", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/practice");
    const care = page.locator('section[aria-labelledby="domain-care"]');
    await care.getByRole("button", { name: /^more/i }).click();
    await care.getByRole("button", { name: /^measurement/i }).click();
    await expect(page.locator("#need-title")).toHaveText("Measurement");
    await expect(page).toHaveURL(/#measurement$/);
  });

  test("a domain opens its first workflow, at every width", async ({ page }) => {
    await page.goto("/practice");
    await page.getByRole("group", { name: "Domains of the work" }).getByRole("button", { name: /payments and revenue/i }).click();
    await expect(page.locator("#need-title")).toHaveText("Client payments");
    await page.getByRole("button", { name: /insurance billing/i }).first().click();
    await expect(page.locator("#need-title")).toHaveText("Insurance billing");
    await expect(page).toHaveURL(/#insurance$/);
  });

  test("finds a product by name", async ({ page }) => {
    await page.goto("/practice");
    const finder = page.getByRole("combobox", { name: /find a product by name/i });
    await finder.fill("simple");
    await expect(page.getByRole("option", { name: /simplepractice/i })).toBeVisible();
    await finder.press("Enter");
    await expect(page).toHaveURL(/\/tools\/for-clinicians\/ehr-practice-management\/simplepractice$/);
  });
});
