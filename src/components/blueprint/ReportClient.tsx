"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { trackArchitectEvent } from "@/domains/architect/analytics";

/** Reports one view, with no order id or practice data. */
export function ReportViewTracker() {
  useEffect(() => {
    trackArchitectEvent("blueprint_report_view", { source: "purchased" });
  }, []);
  return null;
}

/** Re-renders the server page after a delay (report still generating). */
export function RefreshSoon({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setTimeout(() => router.refresh(), seconds * 1000);
    return () => clearTimeout(t);
  }, [router, seconds]);
  return null;
}
