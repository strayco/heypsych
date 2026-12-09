/** Unactivated services stay closed by default (the shipped configuration). */
import { describe, expect, it } from "vitest";
import { ACCOUNTS_ENABLED, closedService, COMMERCE_UI_ENABLED, GAP_SIGNALS_ENABLED } from "../launch";

describe("launch switches (defaults)", () => {
  it("accounts, checkout and gap signals are off unless switched on", () => {
    expect(ACCOUNTS_ENABLED).toBe(false);
    expect(COMMERCE_UI_ENABLED).toBe(false);
    expect(GAP_SIGNALS_ENABLED).toBe(false);
  });
  it.each([
    ["/api/account/sign-in", "accounts"],
    ["/api/account", "accounts"],
    ["/account/verify", "accounts"],
    ["/api/workspace/practices/x", "accounts"],
    ["/api/billing/portal", "accounts"],
    ["/api/blueprint/checkout", "commerce"],
    ["/api/stripe/webhook", "commerce"],
    ["/blueprint/r/abc", "commerce"],
    ["/blueprint/thanks", "commerce"],
    ["/blueprint/recover", "commerce"],
    ["/api/intelligence/gaps-seen", "signals"],
  ])("%s is closed (%s)", (path, kind) => {
    expect(closedService(path)).toBe(kind);
  });
  it.each(["/blueprint", "/architect", "/accounting-guide", "/api/architect/products", "/"])("%s stays open", (path) => {
    expect(closedService(path)).toBeNull();
  });
});
