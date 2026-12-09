/**
 * Which not-yet-activated services are open. Everything here is off unless
 * explicitly switched on (docs/active/COMMERCE.md "Activation"), so the
 * public product never shows or reaches a service that cannot work yet.
 *
 * NEXT_PUBLIC_* values are fixed at build time: changing one needs a
 * redeploy. COMMERCE_ENABLED is the existing server switch for checkout.
 */

export const ACCOUNTS_ENABLED = process.env.NEXT_PUBLIC_ACCOUNTS_ENABLED === "true";
export const COMMERCE_UI_ENABLED = process.env.NEXT_PUBLIC_COMMERCE_ENABLED === "true";
export const GAP_SIGNALS_ENABLED = process.env.NEXT_PUBLIC_GAP_SIGNALS_ENABLED === "true";

const ACCOUNT_PATHS = [/^\/api\/account(\/|$)/, /^\/api\/workspace(\/|$)/, /^\/api\/billing(\/|$)/, /^\/account(\/|$)/];
const COMMERCE_PATHS = [/^\/api\/blueprint(\/|$)/, /^\/api\/stripe(\/|$)/, /^\/blueprint\/(r|thanks|recover)(\/|$)/];
const SIGNAL_PATHS = [/^\/api\/intelligence(\/|$)/];

/** The closed service a path belongs to, or null when it is open. */
export function closedService(pathname: string): "accounts" | "commerce" | "signals" | null {
  if (!ACCOUNTS_ENABLED && ACCOUNT_PATHS.some((re) => re.test(pathname))) return "accounts";
  const commerceOn = process.env.COMMERCE_ENABLED === "true" && COMMERCE_UI_ENABLED;
  if (!commerceOn && COMMERCE_PATHS.some((re) => re.test(pathname))) return "commerce";
  if (!GAP_SIGNALS_ENABLED && SIGNAL_PATHS.some((re) => re.test(pathname))) return "signals";
  return null;
}
