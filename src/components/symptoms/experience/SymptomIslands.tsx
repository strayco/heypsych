"use client";

/**
 * Interactive pieces of a symptom page. None of them diagnose. The notes a
 * visitor keeps ("I've noticed this") stay in this browser only; they are
 * never sent anywhere, and can be printed to bring to an appointment.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { SymptomSource } from "@/domains/symptoms/experience/model";
import { pathWorkspaceEnabled } from "@/lib/config/feature-flags";
import { markFirstInteraction, trackPathEvent } from "@/components/path/analytics";

// ---------------------------------------------------------------------------
// I've noticed this
// ---------------------------------------------------------------------------

type Duration = "days" | "weeks" | "months" | "years";

interface Noted {
  slug: string;
  name: string;
  duration: Duration | null;
  addedAt: number;
}

const STORAGE_KEY = "hp:noticed";
const DURATIONS: { id: Duration; label: string }[] = [
  { id: "days", label: "Days" },
  { id: "weeks", label: "Weeks" },
  { id: "months", label: "Months" },
  { id: "years", label: "Years" },
];

function readNotes(): Noted[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((n) => n && typeof n.slug === "string") : [];
  } catch {
    return [];
  }
}

function writeNotes(notes: Noted[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Private window or blocked storage: notes last for this visit only.
  }
  // Your Path (header count, workspace) reads this list too.
  window.dispatchEvent(new CustomEvent("hp:path-change"));
}

export function NoticedButton({ slug, name }: { slug: string; name: string }) {
  const [notes, setNotes] = useState<Noted[]>([]);
  const [showList, setShowList] = useState(false);
  useEffect(() => setNotes(readNotes()), []);

  const mine = notes.find((n) => n.slug === slug);
  const update = useCallback((next: Noted[]) => {
    setNotes(next);
    writeNotes(next);
  }, []);

  // Print just the list: globals.css hides everything else while
  // body[data-print-notes] is set.
  const printList = () => {
    document.body.dataset.printNotes = "1";
    const done = () => {
      delete document.body.dataset.printNotes;
      window.removeEventListener("afterprint", done);
    };
    window.addEventListener("afterprint", done);
    window.print();
  };

  const toggle = () => {
    if (!mine) {
      trackPathEvent("path_item_saved", { kind: "symptom", surface: "page" });
      markFirstInteraction("page");
    }
    update(mine ? notes.filter((n) => n.slug !== slug) : [...notes, { slug, name, duration: null, addedAt: Date.now() }]);
  };
  const setDuration = (duration: Duration) =>
    update(notes.map((n) => (n.slug === slug ? { ...n, duration } : n)));

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={Boolean(mine)}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none ${
          mine ? "bg-evergreen-800 text-white" : "bg-surface text-label-primary ring-1 ring-separator-opaque hover:ring-evergreen-400"
        }`}
      >
        <span aria-hidden="true">{mine ? "✓" : "+"}</span>
        {mine ? "Noted in your list" : "I've noticed this"}
      </button>

      {mine && (
        <div className="mt-4">
          <p className="text-label-secondary text-[14px]">For how long?</p>
          <div role="group" aria-label="For how long" className="mt-2 flex flex-wrap gap-2">
            {DURATIONS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDuration(d.id)}
                aria-pressed={mine.duration === d.id}
                className={`inline-flex min-h-10 items-center rounded-full px-4 text-[14px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  mine.duration === d.id ? "bg-evergreen-800 text-white" : "bg-surface text-label-primary ring-1 ring-separator hover:ring-evergreen-300"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {mine && pathWorkspaceEnabled() && (
        <p className="text-label-secondary mt-4 text-[14px]">
          Kept in{" "}
          <Link href="/my-path" className="text-accent hover:text-accent-hover font-medium">
            your path
          </Link>
          , where it becomes part of a brief for your appointment.
        </p>
      )}

      {notes.length > 0 && (
        <div className="mt-4">
          <button type="button" onClick={() => setShowList((v) => !v)} aria-expanded={showList} className="inline-flex min-h-10 items-center text-[14px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
            {showList ? "Hide" : "See"} your list ({notes.length})
          </button>
          {showList && (
            <div data-notes-print className="mt-2 max-w-md rounded-[22px] bg-surface p-5 shadow-elevated ring-1 ring-separator">
              <p className="text-label-primary text-[15px] font-semibold">Things you&apos;ve noticed</p>
              <ul className="mt-3 space-y-2">
                {notes.map((n) => (
                  <li key={n.slug} className="flex items-baseline justify-between gap-3 text-[15px]">
                    <Link href={`/symptoms/${n.slug}`} className="text-label-primary hover:text-accent">
                      {n.name}
                    </Link>
                    <span className="text-label-tertiary text-[13px]">{n.duration ? `for ${n.duration}` : "how long?"}</span>
                  </li>
                ))}
              </ul>
              <div className="border-separator mt-4 flex items-center justify-between gap-3 border-t pt-4">
                <button type="button" onClick={printList} className="text-accent hover:text-accent-hover text-[14px] font-medium">
                  Print for an appointment
                </button>
                <button type="button" onClick={() => update([])} className="text-label-tertiary hover:text-label-secondary text-[13px]">
                  Clear list
                </button>
              </div>
              <p className="text-label-tertiary mt-3 text-[12px]">Saved in this browser only. Never sent to HeyPsych.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// What it can look like
// ---------------------------------------------------------------------------

export function ExampleStepper({ examples }: { examples: string[] }) {
  const [index, setIndex] = useState(0);
  if (examples.length === 0) return null;
  const go = (delta: number) => setIndex((i) => (i + delta + examples.length) % examples.length);

  return (
    <figure className="rounded-[28px] bg-ivory p-7 sm:p-10">
      <blockquote aria-live="polite" className="font-display text-[22px] leading-snug text-label-primary sm:text-[27px]">
        {examples[index]}
      </blockquote>
      <figcaption className="mt-6 flex items-center justify-between gap-4">
        <span className="flex gap-1.5" aria-label={`Example ${index + 1} of ${examples.length}`}>
          {examples.map((_, i) => (
            <span key={i} aria-hidden="true" className={`h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${i === index ? "w-6 bg-evergreen-700" : "w-1.5 bg-fill-primary"}`} />
          ))}
        </span>
        {examples.length > 1 && (
          <span className="flex gap-2">
            <button type="button" onClick={() => go(-1)} aria-label="Previous example" className="h-11 w-11 rounded-full bg-surface text-label-primary ring-1 ring-separator hover:ring-evergreen-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              ←
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next example" className="h-11 w-11 rounded-full bg-surface text-label-primary ring-1 ring-separator hover:ring-evergreen-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              →
            </button>
          </span>
        )}
      </figcaption>
    </figure>
  );
}

// ---------------------------------------------------------------------------
// Where it can come from
// ---------------------------------------------------------------------------

export function SourceExplorer({
  conditions,
  otherCauses,
  symptomName,
}: {
  conditions: SymptomSource[];
  otherCauses: string[];
  symptomName: string;
}) {
  const [view, setView] = useState<"mental" | "other">(conditions.length > 0 ? "mental" : "other");
  const [selected, setSelected] = useState(conditions[0]?.slug);
  const current = conditions.find((c) => c.slug === selected) ?? conditions[0];

  const tab = (id: "mental" | "other", label: string, count: number) => (
    <button
      type="button"
      onClick={() => setView(id)}
      aria-pressed={view === id}
      className={`min-h-10 rounded-full px-4 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        view === id ? "bg-surface text-label-primary shadow-subtle" : "text-label-secondary hover:text-label-primary"
      }`}
    >
      {label} <span className="opacity-60 tabular-nums">{count}</span>
    </button>
  );

  return (
    <div>
      <div role="group" aria-label="Kinds of cause" className="inline-flex rounded-full bg-fill-tertiary p-1">
        {conditions.length > 0 && tab("mental", "Mental health conditions", conditions.length)}
        {otherCauses.length > 0 && tab("other", "Other causes", otherCauses.length)}
      </div>

      {view === "mental" && current && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10">
          <ul className="space-y-1.5">
            {conditions.map((c) => (
              <li key={c.slug}>
                <button
                  type="button"
                  onClick={() => setSelected(c.slug)}
                  aria-pressed={c.slug === current.slug}
                  className={`min-h-11 w-full rounded-[16px] px-4 py-3 text-left text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    c.slug === current.slug ? "bg-evergreen-800 text-white" : "text-label-secondary hover:bg-fill-quaternary hover:text-label-primary"
                  }`}
                >
                  {c.name}
                </button>
              </li>
            ))}
          </ul>
          <div aria-live="polite" className="rounded-[24px] bg-surface p-6 ring-1 ring-separator sm:p-7">
            <h3 className="hp-heading text-[24px] sm:text-[26px]">
              {symptomName} in {current.name}
            </h3>
            <p className="text-label-secondary mt-3 text-[16px] leading-relaxed">{current.context}</p>
            {current.described.length > 0 && (
              <div className="border-separator mt-5 border-t pt-4">
                <p className="text-label-tertiary text-[12px] font-semibold tracking-[0.06em] uppercase">How clinicians describe it</p>
                <ul className="mt-2 space-y-1">
                  {current.described.map((d) => (
                    <li key={d} className="text-label-primary text-[15px]">“{d}”</li>
                  ))}
                </ul>
              </div>
            )}
            {current.hasPage && (
              <Link href={`/conditions/${current.slug}`} className="mt-5 inline-flex min-h-10 items-center gap-1 text-[15px] font-semibold text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                About {current.name} <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
        </div>
      )}

      {view === "other" && (
        <div className="mt-6">
          <p className="text-label-secondary max-w-2xl text-[15px]">
            {symptomName} is not always about mental health. A clinician will usually rule these out first.
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {otherCauses.map((cause) => (
              <li key={cause} className="rounded-[20px] bg-ivory px-5 py-4 text-[15px] leading-snug text-label-primary">
                {cause}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
