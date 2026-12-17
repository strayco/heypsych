// A purchased Practice Launch Blueprint. Private capability link: the order
// id plus its access key. Access requires a paid order confirmed by the
// server (webhook or a server-side check with Stripe), never the link alone.

import type { Metadata } from "next";
import Link from "next/link";
import { getOrderReport } from "@/lib/commerce/reports";
import { BlueprintReport } from "@/components/blueprint/BlueprintReport";
import { PrintButton } from "@/components/blueprint/PrintButton";
import { ReportViewTracker, RefreshSoon } from "@/components/blueprint/ReportClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your Practice Launch Blueprint",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const MESSAGES = {
  "not-found": {
    title: "This link doesn't open a report",
    body: "Check that you used the whole link from your email. If you have lost it, we can send it again to the email you paid with.",
  },
  unpaid: {
    title: "Payment isn't complete",
    body: "We haven't received a confirmed payment for this report, so nothing was charged for it. You can return to Practice Architect and try again.",
  },
  refunded: {
    title: "This report was refunded",
    body: "Refunded reports are no longer available. If this is a mistake, email hello@heypsych.com.",
  },
  generating: {
    title: "Your report is being built",
    body: "Payment is confirmed. This usually takes a few seconds; the page will refresh by itself.",
  },
  failed: {
    title: "We couldn't build your report yet",
    body: "Payment is confirmed and your report is safe to retry: reload this page in a minute. If it still doesn't open, email hello@heypsych.com and we will send it, at no extra charge.",
  },
} as const;

export default async function PurchasedBlueprintPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { orderId } = await params;
  const { key } = await searchParams;
  let result: Awaited<ReturnType<typeof getOrderReport>>;
  try {
    result = await getOrderReport(orderId, typeof key === "string" ? key : undefined);
  } catch (error) {
    // Database unreachable: say so honestly; the purchase is unaffected.
    console.error("[blueprint] report lookup failed:", error instanceof Error ? error.message : error);
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <h1 className="font-display text-[34px] leading-tight tracking-[-0.02em] text-label-primary">We can&apos;t open reports right now</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-label-secondary">
          This is a problem on our side, and your purchase is unaffected. Please try again in a few minutes.
        </p>
        <RefreshSoon seconds={30} />
      </div>
    );
  }

  if (!result.ok) {
    const m = MESSAGES[result.reason];
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <h1 className="font-display text-[34px] leading-tight tracking-[-0.02em] text-label-primary">{m.title}</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-label-secondary">{m.body}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {result.reason === "not-found" && (
            <Link href="/blueprint/recover" className="inline-flex min-h-11 items-center rounded-full bg-label-primary px-5 text-[15px] font-medium text-white">
              Send my link again
            </Link>
          )}
          {result.reason === "unpaid" && (
            <Link href="/architect?step=numbers" className="inline-flex min-h-11 items-center rounded-full bg-label-primary px-5 text-[15px] font-medium text-white">
              Back to Practice Architect
            </Link>
          )}
        </div>
        {result.reason === "generating" && <RefreshSoon seconds={4} />}
      </div>
    );
  }

  return (
    <div className="bg-canvas" data-decision-print>
      <ReportViewTracker />
      <BlueprintReport
        doc={result.document}
        actions={
          <>
            <PrintButton />
            <Link href="/architect?step=numbers" className="inline-flex min-h-10 items-center rounded-full border border-separator bg-surface px-4 text-[14px] font-medium text-label-primary hover:bg-fill-quaternary">
              Open Practice Architect
            </Link>
          </>
        }
      />
      <p className="mx-auto max-w-5xl px-4 pb-10 text-[13px] text-label-tertiary sm:px-6 print:hidden">
        Keep this link private: anyone with it can open this report. Lost it? <Link href="/blueprint/recover" className="underline underline-offset-2">We can email it again</Link>.
      </p>
    </div>
  );
}
