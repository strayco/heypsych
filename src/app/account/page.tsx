// /account — the signed-in clinician's workspace record: saved practices,
// scenarios, report history, subscription and entitlements, export and
// deletion. Signed out, it is the sign-in page. Private and noindex.

import type { Metadata } from "next";
import { accountFromCookies } from "@/lib/account/session";
import { getAccountEntitlements } from "@/lib/commerce/entitlements";
import { getSubscriptionStatus, PROFESSIONAL_PRODUCT } from "@/lib/commerce/products";
import { listAccountSubscriptions } from "@/lib/commerce/subscriptions";
import { listPractices, listScenarios, listWorkspaceReports } from "@/lib/workspace/store";
import { purchasedBlueprints } from "@/lib/workspace/purchases";
import { AccountDashboard, SignInPanel } from "@/components/workspace/AccountDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
};

const SIGNIN_NOTICE: Record<string, string> = {
  expired: "That sign-in link has expired or was already used. Request a new one below.",
  unavailable: "Sign-in is unavailable right now. Please try again shortly.",
};

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const params = await searchParams;
  const notice = typeof params.signin === "string" ? SIGNIN_NOTICE[params.signin] : undefined;
  let account: Awaited<ReturnType<typeof accountFromCookies>> = null;
  try {
    account = await accountFromCookies();
  } catch (error) {
    console.error("[account] page failed:", error instanceof Error ? error.message : error);
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <h1 className="font-display text-[34px] leading-tight tracking-[-0.02em] text-label-primary">Accounts are unavailable right now</h1>
        <p className="mt-3 text-[16px] text-label-secondary">Your practice is still saved on this device. Please try again in a few minutes.</p>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <h1 className="font-display text-[34px] leading-tight tracking-[-0.02em] text-label-primary">Sign in to HeyPsych</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-label-secondary">
          Save your Practice Architect work to an account and open it on any device. We email you a link; there is no password. Business planning information only: no
          client information is collected.
        </p>
        {notice && <p role="status" className="mt-4 rounded-lg bg-caution-tint px-3 py-2 text-[14px] text-caution-900">{notice}</p>}
        <SignInPanel />
      </div>
    );
  }

  const [entitlements, practices, scenarios, analyses, blueprints, subscriptions] = await Promise.all([
    getAccountEntitlements(account.id),
    listPractices(account.id),
    listScenarios(account.id),
    listWorkspaceReports(account.id),
    purchasedBlueprints(account.email),
    listAccountSubscriptions(account.id),
  ]);
  const subscriptionStatus = getSubscriptionStatus();
  const subscriptionNotice = typeof params.subscription === "string" ? params.subscription : null;

  return (
    <AccountDashboard
      email={account.email}
      entitlements={entitlements}
      practices={practices}
      scenarios={scenarios}
      analyses={analyses}
      blueprints={blueprints}
      subscriptions={subscriptions.map((s) => ({
        status: s.status,
        interval: s.interval,
        currentPeriodEnd: s.currentPeriodEnd,
        cancelAtPeriodEnd: s.cancelAtPeriodEnd,
        latestInvoiceStatus: s.latestInvoiceStatus,
        hasCustomer: !!s.stripeCustomerId,
      }))}
      offer={{
        name: PROFESSIONAL_PRODUCT.name,
        available: subscriptionStatus.enabled,
        reason: subscriptionStatus.enabled ? null : PROFESSIONAL_PRODUCT.unavailableReason ?? "Not offered yet.",
        monthlyCents: PROFESSIONAL_PRODUCT.prices.find((p) => p.interval === "month")?.amountCents ?? null,
        yearlyCents: PROFESSIONAL_PRODUCT.prices.find((p) => p.interval === "year")?.amountCents ?? null,
      }}
      subscriptionNotice={subscriptionNotice}
    />
  );
}
