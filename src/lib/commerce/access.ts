/**
 * Capability links for purchased reports.
 *
 * Customers check out without an account. A report is reached by a link
 * whose key is an HMAC of the order id under a server secret, so:
 * - nothing secret is stored per order, and a lost link can be re-sent
 *   (recovery emails the same link);
 * - a key alone grants nothing: the report page also requires the order to
 *   be paid (see reports.ts);
 * - rotating COMMERCE_LINK_SECRET invalidates every link at once.
 */

import { createHmac, timingSafeEqual } from "crypto";
import { siteConfig } from "@/lib/config/site";

function linkSecret(): string | null {
  const secret = process.env.COMMERCE_LINK_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

export function accessToken(orderId: string): string {
  const secret = linkSecret();
  if (!secret) throw new Error("COMMERCE_LINK_SECRET is not configured");
  return createHmac("sha256", secret).update(`blueprint:${orderId}`, "utf8").digest("base64url");
}

export function verifyAccessToken(orderId: string, token: unknown): boolean {
  if (typeof token !== "string" || token.length === 0 || token.length > 128) return false;
  if (!linkSecret()) return false;
  const expected = Buffer.from(accessToken(orderId), "utf8");
  const given = Buffer.from(token, "utf8");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || siteConfig.url).replace(/\/+$/, "");
}

export function reportUrl(orderId: string): string {
  return `${siteUrl()}/blueprint/r/${orderId}?key=${encodeURIComponent(accessToken(orderId))}`;
}

export function thanksUrl(orderId: string): string {
  return `${siteUrl()}/blueprint/thanks?order=${orderId}&key=${encodeURIComponent(accessToken(orderId))}`;
}
