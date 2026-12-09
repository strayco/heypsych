/**
 * Knowledge-gap ids: `<kind>:<entity>[+<entity>]`. Kept in its own module so
 * client code can validate ids without loading the gap detector.
 */
export const GAP_ID_PATTERN = /^(pricing-unknown|pricing-quote-only|pricing-stale|setup-fee-unknown|integration-unknown|capability-unreviewed|conflicting-record):[a-z0-9-]+(\+[a-z0-9-]+)?$/;

export function isGapId(value: unknown): value is string {
  return typeof value === "string" && value.length <= 160 && GAP_ID_PATTERN.test(value);
}

/** Gap ids for what a setup shows as unknown, matching `detectKnowledgeGaps`. */
export const gapIdFor = {
  price: (slug: string, requiresQuote: boolean) => `${requiresQuote ? "pricing-quote-only" : "pricing-unknown"}:${slug}`,
  integration: (a: string, b: string) => `integration-unknown:${[a, b].sort().join("+")}`,
};
