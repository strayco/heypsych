"use client";

import { Printer } from "lucide-react";

/** Opens the browser's print dialog; "Save as PDF" there gives a PDF of the report. */
export function PrintButton({ label = "Print or save as PDF" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-10 items-center gap-2 rounded-full border border-separator bg-surface px-4 text-[14px] font-medium text-label-primary hover:bg-fill-quaternary"
    >
      <Printer className="h-4 w-4" />
      {label}
    </button>
  );
}
