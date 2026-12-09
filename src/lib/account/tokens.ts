/**
 * Sign-in and session secrets. 32 random bytes, sent to the browser once;
 * only their SHA-256 is stored, so a database read never yields a usable
 * token.
 */

import { createHash, randomBytes } from "crypto";

export function newSecret(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret, "utf8").digest("hex");
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

/** Lowercased, trimmed email, or null if it is not plausibly an address. */
export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 320 && EMAIL.test(email) ? email : null;
}

/**
 * A same-origin path to return to after sign-in. Anything that could leave
 * the site (absolute URLs, protocol-relative "//", backslashes) falls back.
 */
export function safeNextPath(value: unknown, fallback = "/architect"): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 200) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}
