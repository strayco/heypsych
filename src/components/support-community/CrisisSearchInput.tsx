import React, { useEffect, useRef } from "react";
import { Search } from "lucide-react";

interface Props {
  value: string;
  onChange: (value: string) => void;
  resultCount: number;
  placeholder?: string;
}

export function CrisisSearchInput({
  value,
  onChange,
  resultCount,
  placeholder = "Search lines, e.g. veterans, LGBTQ, postpartum",
}: Props) {
  const liveRegionRef = useRef<HTMLDivElement>(null);

  // Update ARIA live region when results change
  useEffect(() => {
    if (liveRegionRef.current && value.trim()) {
      const message = resultCount === 0 ? "No results found" : resultCount === 1 ? "1 result found" : `${resultCount} results found`;

      // Small delay to ensure screen readers announce the message
      setTimeout(() => {
        if (liveRegionRef.current) {
          liveRegionRef.current.textContent = message;
        }
      }, 100);
    }
  }, [resultCount, value]);

  return (
    <div className="relative">
      <label htmlFor="crisis-search-input" className="sr-only">
        Search specialized crisis hotlines
      </label>
      <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-label-tertiary" aria-hidden="true" />
      <input
        id="crisis-search-input"
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        className="h-12 w-full rounded-full border border-separator-opaque bg-surface pl-[3.25rem] pr-5 text-[16px] text-label-primary shadow-control placeholder:text-label-tertiary focus:border-evergreen-600 focus:outline-none"
        aria-describedby="crisis-search-live-region"
      />
      {/* ARIA live region for screen reader announcements */}
      <div ref={liveRegionRef} id="crisis-search-live-region" role="status" aria-live="polite" aria-atomic="true" className="sr-only" />
    </div>
  );
}
