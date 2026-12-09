"use client";

/**
 * Report which knowledge gaps a page showed, so research can be prioritized
 * by how often a gap is actually in front of clinicians.
 *
 * Sends gap ids only (e.g. "pricing-unknown:zoom-for-healthcare"): no
 * practice data, answers, session or user identifier. Each gap is reported
 * at most once per page load; failures are ignored.
 */

import { isGapId } from "./ids";

const sent = new Set<string>();

export function reportGapsSeen(ids: string[]): void {
  if (typeof window === "undefined") return;
  const fresh = [...new Set(ids)].filter((id) => isGapId(id) && !sent.has(id)).slice(0, 20);
  if (fresh.length === 0) return;
  for (const id of fresh) sent.add(id);
  try {
    void fetch("/api/intelligence/gaps-seen", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ gapIds: fresh }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // reporting is best-effort
  }
}
