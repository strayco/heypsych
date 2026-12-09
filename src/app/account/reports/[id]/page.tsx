// A workspace analysis: a current Blueprint-format report of a saved
// practice, generated on demand for an entitled account. Owner only.

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { accountFromCookies } from "@/lib/account/session";
import { getWorkspaceReport } from "@/lib/workspace/store";
import { BlueprintReport } from "@/components/blueprint/BlueprintReport";
import { PrintButton } from "@/components/blueprint/PrintButton";
import type { BlueprintDocument } from "@/domains/blueprint/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Practice analysis",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function WorkspaceReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await accountFromCookies().catch(() => null);
  if (!account) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <h1 className="font-display text-[34px] leading-tight tracking-[-0.02em] text-label-primary">Sign in to see this analysis</h1>
        <Link href="/account" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-label-primary px-5 text-[15px] font-medium text-white">
          Sign in
        </Link>
      </div>
    );
  }
  const report = await getWorkspaceReport(account.id, id);
  if (!report) notFound();
  return (
    <div className="bg-canvas">
      <BlueprintReport
        doc={report.document as BlueprintDocument}
        actions={
          <>
            <PrintButton />
            <Link href="/account" className="inline-flex min-h-10 items-center rounded-full border border-separator bg-surface px-4 text-[14px] font-medium text-label-primary hover:bg-fill-quaternary">
              Your account
            </Link>
          </>
        }
      />
    </div>
  );
}
