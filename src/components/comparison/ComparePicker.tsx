"use client";

/**
 * Choose two to four treatments to compare. Each slot is a combobox over the
 * treatment list (loaded the first time a field is focused): type a name or
 * a brand, move with the arrows, Enter to choose, Escape to close. Compare
 * opens /treatments/compare?items=…, a link that can be shared.
 */

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus, X } from "lucide-react";

interface Option {
  slug: string;
  name: string;
  modality: string;
}

const KIND: Record<string, string> = {
  medication: "Medication",
  therapy: "Therapy",
  interventional: "Procedure",
  supplement: "Supplement",
  alternative: "Complementary",
  investigational: "In research",
};

let manifest: Promise<Option[]> | null = null;
function loadOptions(): Promise<Option[]> {
  manifest ??= fetch("/api/treatments/manifest")
    .then((r) => (r.ok ? r.json() : { treatments: [] }))
    .then((d: { treatments?: Option[] }) => d.treatments ?? [])
    .catch(() => []);
  return manifest;
}

function match(options: Option[], query: string, taken: string[]): Option[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored = options
    .filter((o) => !taken.includes(o.slug))
    .map((o) => {
      const name = o.name.toLowerCase();
      const words = name.split(/[\s(),/-]+/);
      const score = name.startsWith(q) ? 0 : words.some((w) => w.startsWith(q)) ? 1 : name.includes(q) || o.slug.includes(q) ? 2 : 9;
      return { o, score };
    })
    .filter((x) => x.score < 9)
    .sort((a, b) => a.score - b.score || a.o.name.localeCompare(b.o.name));
  return scored.slice(0, 8).map((x) => x.o);
}

function Slot({ index, value, options, taken, onPick, onClear, onFocus }: { index: number; value: Option | null; options: Option[]; taken: string[]; onPick: (o: Option) => void; onClear: () => void; onFocus: () => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const results = useMemo(() => match(options, query, taken), [options, query, taken]);
  const label = index === 0 ? "First treatment" : index === 1 ? "Second treatment" : `Treatment ${index + 1}`;

  if (value) {
    return (
      <div className="flex min-h-14 items-center justify-between gap-3 rounded-[18px] bg-white px-4 py-2 ring-1 ring-evergreen-300">
        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold text-label-tertiary">{label}</p>
          <p className="text-[16px] font-semibold leading-snug text-label-primary">{value.name}</p>
        </div>
        <button type="button" onClick={onClear} aria-label={`Remove ${value.name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-label-tertiary hover:bg-fill-quaternary hover:text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <X aria-hidden className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const choose = (o: Option) => {
    onPick(o);
    setQuery("");
    setOpen(false);
  };

  return (
    <div className="relative">
      <label htmlFor={`${id}-input`} className="sr-only">
        {label}
      </label>
      <input
        id={`${id}-input`}
        type="text"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && results[active] ? `${id}-opt-${active}` : undefined}
        autoComplete="off"
        value={query}
        placeholder={index === 0 ? "A treatment, e.g. Zoloft" : index === 1 ? "Another, e.g. Lexapro or CBT" : "Another treatment"}
        onFocus={() => {
          onFocus();
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && results[active]) {
            e.preventDefault();
            choose(results[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className="hp-field h-14 w-full rounded-[18px] border border-separator-opaque bg-surface px-4 text-[16px] text-label-primary shadow-control placeholder:text-label-tertiary focus:border-evergreen-600 focus:outline-none"
      />
      {open && results.length > 0 && (
        <ul id={`${id}-list`} role="listbox" aria-label={`${label}: suggestions`} className="absolute inset-x-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-[18px] bg-surface py-1.5 shadow-elevated ring-1 ring-separator">
          {results.map((o, i) => (
            <li
              key={o.slug}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(o);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 py-2 text-[15.5px] ${i === active ? "bg-evergreen-50" : ""}`}
            >
              <span className="text-label-primary">{o.name}</span>
              <span className="shrink-0 text-[13px] text-label-tertiary">{KIND[o.modality] ?? ""}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ComparePicker({ initial = [], compact = false }: { initial?: { slug: string; name: string; modality: string }[]; compact?: boolean }) {
  const router = useRouter();
  const [options, setOptions] = useState<Option[]>([]);
  const [picked, setPicked] = useState<(Option | null)[]>(() => {
    const start: (Option | null)[] = initial.slice(0, 4);
    while (start.length < 2) start.push(null);
    return start;
  });
  const loaded = useRef(false);
  const prime = useCallback(() => {
    if (loaded.current) return;
    loaded.current = true;
    loadOptions().then(setOptions);
  }, []);
  useEffect(() => {
    if (initial.length) prime();
  }, [initial.length, prime]);

  const chosen = picked.filter((p): p is Option => p !== null);
  const taken = chosen.map((p) => p.slug);
  const go = () => {
    if (chosen.length >= 2) router.push(`/treatments/compare?items=${chosen.map((c) => c.slug).join(",")}`);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
      aria-label="Choose treatments to compare"
    >
      <div className={`grid gap-3 ${compact ? "md:grid-cols-4" : "md:grid-cols-2"}`}>
        {picked.map((p, i) => (
          <Slot
            key={i}
            index={i}
            value={p}
            options={options}
            taken={taken}
            onFocus={prime}
            onPick={(o) => setPicked((prev) => prev.map((v, j) => (j === i ? o : v)))}
            onClear={() => setPicked((prev) => (prev.length > 2 ? prev.filter((_, j) => j !== i) : prev.map((v, j) => (j === i ? null : v))))}
          />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button
          type="submit"
          disabled={chosen.length < 2}
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-evergreen-800 px-6 text-[15.5px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-700"
        >
          Compare {chosen.length >= 2 ? chosen.length : "two"} <ArrowRight aria-hidden className="h-4 w-4" />
        </button>
        {picked.length < 4 && (
          <button type="button" onClick={() => setPicked((prev) => [...prev, null])} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-evergreen-700 hover:text-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <Plus aria-hidden className="h-4 w-4" /> Add another
          </button>
        )}
      </div>
    </form>
  );
}
