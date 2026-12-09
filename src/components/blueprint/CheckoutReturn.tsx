"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { readSavedBlueprints, reportHref, saveBlueprint } from "./BlueprintOffer";

type View =
  | { kind: "checking" }
  | { kind: "ready"; href: string }
  | { kind: "building" }
  | { kind: "unpaid" }
  | { kind: "problem" };

const MAX_POLLS = 30;

export function CheckoutReturn() {
  const params = useSearchParams();
  const orderId = params.get("order") ?? "";
  const key = params.get("key") ?? "";
  const [view, setView] = useState<View>({ kind: "checking" });

  useEffect(() => {
    if (!/^[0-9a-f-]{36}$/.test(orderId) || !key) {
      setView({ kind: "problem" });
      return;
    }
    // Keep the link on this device even if checkout began on another tab.
    if (!readSavedBlueprints().some((b) => b.orderId === orderId)) {
      saveBlueprint({ orderId, token: key, practiceName: "My practice", createdAt: new Date().toISOString() });
    }
    let cancelled = false;
    let polls = 0;
    const poll = async () => {
      polls += 1;
      try {
        const res = await fetch(`/api/blueprint/orders/${orderId}?key=${encodeURIComponent(key)}`, { cache: "no-store" });
        if (res.status === 404) {
          if (!cancelled) setView({ kind: "problem" });
          return;
        }
        const body = (await res.json()) as { status: string; reportReady: boolean };
        if (cancelled) return;
        if (body.reportReady) {
          setView({ kind: "ready", href: reportHref({ orderId, token: key }) });
          return;
        }
        if (body.status === "paid" || body.status === "fulfilled") setView({ kind: "building" });
        else if (body.status !== "pending") {
          setView({ kind: "unpaid" });
          return;
        }
      } catch {
        // network blip: keep polling
      }
      if (polls < MAX_POLLS && !cancelled) setTimeout(poll, polls < 5 ? 1500 : 3000);
      else if (!cancelled) setView((v) => (v.kind === "building" ? v : { kind: "unpaid" }));
    };
    poll();
    return () => {
      cancelled = true;
    };
  }, [orderId, key]);

  useEffect(() => {
    if (view.kind === "ready") window.location.replace(view.href);
  }, [view]);

  if (view.kind === "checking" || view.kind === "building") {
    return (
      <div role="status" aria-live="polite">
        <Loader2 aria-hidden className="h-6 w-6 animate-spin text-label-tertiary" />
        <h1 className="font-display mt-4 text-[32px] leading-tight tracking-[-0.02em] text-label-primary">
          {view.kind === "checking" ? "Confirming your payment" : "Payment confirmed. Building your Blueprint"}
        </h1>
        <p className="mt-2 text-[16px] text-label-secondary">
          This takes a few seconds. We also email you a private link to the report.
        </p>
      </div>
    );
  }
  if (view.kind === "ready") {
    return (
      <div role="status">
        <CheckCircle2 aria-hidden className="h-7 w-7 text-positive-600" />
        <h1 className="font-display mt-4 text-[32px] leading-tight text-label-primary">Your Blueprint is ready</h1>
        <Link href={view.href} className="mt-4 inline-flex min-h-11 items-center rounded-full bg-label-primary px-5 text-[15px] font-medium text-white">
          Open my Blueprint
        </Link>
      </div>
    );
  }
  return (
    <div role="alert">
      <h1 className="font-display text-[32px] leading-tight tracking-[-0.02em] text-label-primary">
        {view.kind === "unpaid" ? "We haven't received a confirmed payment yet" : "We couldn't find this order"}
      </h1>
      <p className="mt-2 text-[16px] text-label-secondary">
        {view.kind === "unpaid"
          ? "If you completed payment, your report link will arrive by email as soon as Stripe confirms it. If you didn't, nothing was charged."
          : "Use the link from your email, or ask us to send it again."}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/blueprint/recover" className="inline-flex min-h-11 items-center rounded-full bg-label-primary px-5 text-[15px] font-medium text-white">
          Email my link
        </Link>
        <Link href="/architect?step=numbers" className="inline-flex min-h-11 items-center rounded-full border border-separator px-5 text-[15px] font-medium text-label-primary">
          Back to Practice Architect
        </Link>
      </div>
    </div>
  );
}
