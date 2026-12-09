import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { ACCOUNTS_SCHEMA_SQL } from "../schema-sql";
import { hashSecret, newSecret, normalizeEmail, safeNextPath } from "../tokens";
import { composeSignInEmail, devLoginLinksEnabled } from "../email";
import { deriveEntitlements } from "@/lib/commerce/entitlements";

describe("tokens and inputs", () => {
  it("secrets are 32 random bytes; only a hash is stored", () => {
    const a = newSecret();
    expect(Buffer.from(a, "base64url")).toHaveLength(32);
    expect(newSecret()).not.toBe(a);
    expect(hashSecret(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSecret(a)).not.toContain(a);
  });

  it("emails are trimmed and lowercased; junk is refused", () => {
    expect(normalizeEmail("  Jane@Example.COM ")).toBe("jane@example.com");
    for (const bad of ["", "no-at", "a@b", "x@y.z", 42, null, "a b@c.com", `${"a".repeat(70)}@x.com`]) expect(normalizeEmail(bad)).toBeNull();
  });

  it("sign-in only returns to same-origin paths", () => {
    expect(safeNextPath("/architect?step=numbers")).toBe("/architect?step=numbers");
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil", "javascript:alert(1)", "", "/a\u0000b", "x".repeat(201)]) {
      expect(safeNextPath(bad)).toBe("/architect");
    }
  });

  it("dev sign-in links never appear in production", () => {
    expect(devLoginLinksEnabled({ ACCOUNT_DEV_LOGIN_LINKS: "true", NODE_ENV: "development" })).toBe(true);
    expect(devLoginLinksEnabled({ ACCOUNT_DEV_LOGIN_LINKS: "true", NODE_ENV: "production" })).toBe(false);
    expect(devLoginLinksEnabled({ NODE_ENV: "development" })).toBe(false);
  });

  it("the sign-in email escapes the link", () => {
    const { html, text } = composeSignInEmail('https://heypsych.com/account/verify?token=a"><script>');
    expect(html).not.toContain("<script>");
    expect(text).toContain("expires in 15 minutes");
  });
});

describe("entitlements (pure)", () => {
  const now = new Date("2026-12-08T12:00:00Z");
  const future = "2026-12-31T00:00:00Z";
  const past = "2026-12-01T00:00:00Z";

  it("every account syncs one practice", () => {
    expect(deriveEntitlements({ subscriptions: [], grants: [], now })).toEqual(["account.sync"]);
  });

  it("active and trialing subscriptions grant Professional", () => {
    for (const status of ["active", "trialing"]) {
      expect(deriveEntitlements({ subscriptions: [{ status, currentPeriodEnd: future }], grants: [], now })).toEqual([
        "account.sync",
        "professional.analysis",
        "professional.workspace",
      ]);
    }
  });

  it("past_due keeps access only while the paid period lasts", () => {
    expect(deriveEntitlements({ subscriptions: [{ status: "past_due", currentPeriodEnd: future }], grants: [], now })).toContain("professional.workspace");
    expect(deriveEntitlements({ subscriptions: [{ status: "past_due", currentPeriodEnd: past }], grants: [], now })).toEqual(["account.sync"]);
  });

  it("canceled, unpaid and incomplete grant nothing", () => {
    for (const status of ["canceled", "unpaid", "incomplete", "incomplete_expired", "paused"]) {
      expect(deriveEntitlements({ subscriptions: [{ status, currentPeriodEnd: future }], grants: [], now })).toEqual(["account.sync"]);
    }
  });

  it("admin grants count until revoked; ungrantable keys are ignored", () => {
    expect(deriveEntitlements({ subscriptions: [], grants: [{ entitlementKey: "professional.analysis", revokedAt: null }], now })).toEqual([
      "account.sync",
      "professional.analysis",
    ]);
    expect(deriveEntitlements({ subscriptions: [], grants: [{ entitlementKey: "professional.analysis", revokedAt: past }], now })).toEqual(["account.sync"]);
    expect(deriveEntitlements({ subscriptions: [], grants: [{ entitlementKey: "blueprint.report", revokedAt: null }], now })).toEqual(["account.sync"]);
  });
});

describe("schema", () => {
  it("the migration and the bootstrap SQL are identical", () => {
    const migration = readFileSync(path.join(process.cwd(), "supabase/migrations/050_accounts_workspace.sql"), "utf8");
    const body = migration.split("begin;")[1].split("commit;")[0];
    const norm = (s: string) => s.replace(/\s+/g, " ").trim();
    expect(norm(body)).toBe(norm(ACCOUNTS_SCHEMA_SQL));
  });

  it("keeps every table private (RLS on, no policies)", () => {
    const tables = [...ACCOUNTS_SCHEMA_SQL.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);
    expect(tables.length).toBe(10);
    for (const t of tables) expect(ACCOUNTS_SCHEMA_SQL).toContain(`alter table public.${t} enable row level security`);
    expect(ACCOUNTS_SCHEMA_SQL).not.toMatch(/create policy/i);
  });

  it("has no column for clinical or patient information (data boundary)", () => {
    expect(ACCOUNTS_SCHEMA_SQL).not.toMatch(/\b(patient|client_name|diagnos|medication|dob|birth|ssn|clinical_note|transcript|phi)\w*/i);
  });

  it("stores only hashes of sign-in and session secrets", () => {
    expect(ACCOUNTS_SCHEMA_SQL).toMatch(/hp_login_tokens \(\s*token_hash/);
    expect(ACCOUNTS_SCHEMA_SQL).toMatch(/hp_sessions \(\s*id_hash/);
    expect(ACCOUNTS_SCHEMA_SQL).not.toMatch(/\btoken\s+text/);
  });
});
