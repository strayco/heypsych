// Return from Stripe Checkout. This page grants nothing: it asks the server
// for the order's status, and the server confirms payment with Stripe (via
// the signed webhook, or by retrieving the Checkout Session) before any
// report is built or shown.

import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutReturn } from "@/components/blueprint/CheckoutReturn";

export const metadata: Metadata = {
  title: "Confirming your payment",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function BlueprintThanksPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
      <Suspense fallback={<p className="text-[16px] text-label-secondary">Confirming your payment…</p>}>
        <CheckoutReturn />
      </Suspense>
    </div>
  );
}
