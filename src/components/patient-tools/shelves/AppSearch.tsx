"use client";

/**
 * The hub's search: type a name or a word ("sleep", "insurance", "Talkspace")
 * and matching apps appear right under the box, replacing nothing else on the
 * page. Matches name, summary, what it's good for and what you get.
 */

import { useMemo, useState } from "react";
import { CARE_KIND_LABEL, pickOrder, type FinderApp } from "@/domains/patient-tools/finder/model";
import { OptionRow } from "../OptionRow";

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ");

// Words that carry no meaning on their own in a search like "takes my insurance".
const STOP = new Set(["a", "an", "the", "for", "my", "me", "i", "to", "with", "and", "or", "of", "app", "apps", "online", "takes", "take", "uses", "use", "accepts", "help", "that", "who", "can"]);

const WORDS: Record<string, (a: FinderApp) => boolean> = {
  insurance: (a) => a.pay.includes("insurance"),
  free: (a) => a.pay.includes("free"),
  therapist: (a) => a.help.includes("therapist"),
  therapy: (a) => a.help.includes("therapist"),
  medication: (a) => a.help.includes("prescriber"),
  psychiatrist: (a) => a.help.includes("prescriber"),
  coach: (a) => a.help.includes("peer"),
  peer: (a) => a.help.includes("peer"),
};

export function AppSearch({ apps, placeholder }: { apps: FinderApp[]; placeholder: string }) {
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(8);

  const results = useMemo(() => {
    const words = norm(q).split(/\s+/).filter((w) => w && !STOP.has(w));
    if (!words.length) return [];
    const hay = (a: FinderApp) => norm(`${a.name} ${a.line} ${a.summary ?? ""} ${a.goodFor ?? ""} ${CARE_KIND_LABEL[a.kind]} ${a.needs.join(" ")}`);
    const scored = apps
      .filter((a) =>
        words.every((w) => {
          const special = Object.entries(WORDS).find(([k]) => k.startsWith(w) && w.length >= 4)?.[1];
          return hay(a).includes(w) || (special ? special(a) : false);
        })
      )
      .map((a) => ({ a, title: norm(a.name).includes(words.join(" ")) ? 0 : 1 }));
    return scored.sort((x, y) => x.title - y.title || pickOrder(x.a, y.a)).map((x) => x.a);
  }, [apps, q]);

  return (
    <div>
      <label htmlFor="app-search" className="sr-only">
        Search apps and online care
      </label>
      <div className="relative">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="text-label-tertiary pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2">
          <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M16 16l4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          id="app-search"
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setShown(8);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full rounded-full border border-label-primary/25 bg-white py-4 pl-12 pr-5 text-[16px] text-label-primary shadow-elevated placeholder:text-label-tertiary focus:border-evergreen-700 focus:shadow-[0_0_0_4px_rgba(36,97,74,0.12)] focus:outline-none sm:text-[17px]"
        />
      </div>
      {q.trim() && (
        <div className="mt-5" aria-live="polite">
          <p className="text-label-tertiary text-[14px]">
            {results.length === 0
              ? "Nothing by that name. Try a word like sleep, free, or therapist."
              : `${results.length} ${results.length === 1 ? "match" : "matches"}`}
          </p>
          {results.length > 0 && (
            <ul role="list" className="mt-2 divide-y divide-separator border-y border-separator">
              {results.slice(0, shown).map((a) => (
                <li key={a.slug}>
                  <OptionRow app={a} />
                </li>
              ))}
            </ul>
          )}
          {results.length > shown && (
            <button
              type="button"
              onClick={() => setShown((n) => n + 24)}
              className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-white px-5 text-[15px] font-medium text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary"
            >
              Show more
            </button>
          )}
        </div>
      )}
    </div>
  );
}
