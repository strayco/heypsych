"use client";

/**
 * On a comparison: change which treatments are compared (the picker opens in
 * place, holding the current ones) and copy the link to share it.
 */

import { useState } from "react";
import { Check, Link2, Pencil } from "lucide-react";
import { ComparePicker } from "./ComparePicker";

export function CompareActions({ current }: { current: { slug: string; name: string; modality: string }[] }) {
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable; the address bar still holds the link.
    }
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setEditing((e) => !e)}
          aria-expanded={editing}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 text-[15px] font-semibold text-label-primary ring-1 ring-separator-opaque hover:ring-evergreen-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Pencil aria-hidden className="h-4 w-4" /> Change treatments
        </button>
        <button
          type="button"
          onClick={copy}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 text-[15px] font-semibold text-label-primary ring-1 ring-separator-opaque hover:ring-evergreen-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {copied ? <Check aria-hidden className="h-4 w-4 text-evergreen-700" /> : <Link2 aria-hidden className="h-4 w-4" />}
          <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
        </button>
      </div>
      {editing && (
        <div className="hp-fade mt-6">
          <ComparePicker initial={current} />
        </div>
      )}
    </div>
  );
}
