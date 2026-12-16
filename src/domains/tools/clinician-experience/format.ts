/**
 * Display helpers for clinician tool pages, safe to import in client islands.
 * Formatting and lookup only: every price and estimate is the cost engine's
 * (`calculateProductCost`), computed on the server by the model. Kept apart
 * from the model so an island never bundles the engine.
 */

/** "$1,234" from cents, no decimals unless needed. */
export function formatCents(cents: number): string {
  const dollars = cents / 100;
  return dollars.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(dollars) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

/**
 * The engine's monthly figure for a plan at `providers`, from the estimate
 * the model built (`byProviders[0]` is one provider; a single value means the
 * plan's price does not depend on headcount).
 */
export function estimateAt(estimate: { byProviders: number[] }, providers: number): number {
  const index = Math.min(Math.max(providers, 1), estimate.byProviders.length) - 1;
  return estimate.byProviders[index];
}
