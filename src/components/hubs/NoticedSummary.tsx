"use client";

/**
 * "Things you've noticed" on the Symptoms hub: the list a visitor builds with
 * "I've noticed this" on symptom pages (localStorage key `hp:noticed`, written
 * by SymptomIslands). Shown only when the list has something in it; nothing
 * is rendered on the server, so no visitor's list ever leaves their browser.
 */

import { useEffect, useState } from "react";
import Link from "next/link";

interface Noted {
  slug: string;
  name: string;
  duration?: string | null;
}

export function NoticedSummary() {
  const [notes, setNotes] = useState<Noted[]>([]);

  useEffect(() => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem("hp:noticed") ?? "[]");
      if (Array.isArray(parsed)) {
        setNotes(parsed.filter((n) => n && typeof n.slug === "string" && typeof n.name === "string"));
      }
    } catch {
      // Storage unavailable: show nothing.
    }
  }, []);

  if (notes.length === 0) return null;

  return (
    <section aria-labelledby="noticed-title" className="mx-auto max-w-[1320px] px-5 pb-4 sm:px-8">
      <div className="rounded-[24px] bg-evergreen-50 p-5 ring-1 ring-evergreen-100 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="noticed-title" className="hp-heading text-[22px] sm:text-[24px]">
            Things you&apos;ve noticed
          </h2>
          <span className="text-[13px] text-label-tertiary">Saved in this browser only</span>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2">
          {notes.map((n) => (
            <li key={n.slug}>
              <Link
                href={`/symptoms/${n.slug}`}
                className="inline-flex min-h-10 items-center gap-2 rounded-full bg-surface px-4 text-[14.5px] font-medium text-label-primary ring-1 ring-evergreen-200 transition-colors hover:text-evergreen-800 hover:ring-evergreen-400"
              >
                {n.name}
                {n.duration && <span className="text-[12.5px] font-normal text-label-tertiary">for {n.duration}</span>}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[14px] text-label-secondary">
          Open any of them to change how long it&apos;s lasted, or print your list to bring to an appointment.
        </p>
      </div>
    </section>
  );
}
