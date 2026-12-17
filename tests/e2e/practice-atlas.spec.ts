import { test, expect } from "@playwright/test";

/**
 * The technology landscape (/practice): one need open at a time, the rest of
 * a domain on request, deep links by need or capability, a product finder,
 * and no platform matrix by default.
 */

test.describe("The technology landscape", () => {
  test("opens on records and notes, with the approaches, and no platform matrix", async ({ page }) => {
    await page.goto("/practice");
    await expect(page.getByRole("heading", { level: 1, name: /technology landscape/i })).toBeVisible();
    await expect(page.locator("#need-title")).toHaveText("Records and notes");
    await expect(page.getByRole("heading", { name: /included in platforms you may already use/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /^compare these/i })).toHaveAttribute("href", /\/tools\/compare\?tools=.+&need=records/);
    await expect(page.getByRole("table")).toHaveCount(0);
  });

  test("a capability link opens its need, behind More", async ({ page }) => {
    await page.goto("/practice#epcs");
    await expect(page.locator("#need-title")).toHaveText("Prescribing");
    await expect(page.getByRole("link", { name: /plan it in practice architect/i })).toHaveAttribute("href", "/architect?plan=choose-tool&job=prescribing_station&services=meds");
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

  test("finds a product by name", async ({ page }) => {
    await page.goto("/practice");
    const finder = page.getByRole("combobox", { name: /find a product by name/i });
    await finder.fill("simple");
    await expect(page.getByRole("option", { name: /simplepractice/i })).toBeVisible();
    await finder.press("Enter");
    await expect(page).toHaveURL(/\/tools\/for-clinicians\/ehr-practice-management\/simplepractice$/);
  });
});
