"use client";

/**
 * Symptoms Search Client Component
 *
 * Client-side search enhancement for the symptoms hub.
 * Provides instant search with privacy-safe behavior.
 */

import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, X, AlertTriangle, ArrowRight } from "lucide-react";
import type { SymptomSearchIndexEntry, SymptomSearchResult } from "@/domains/symptoms/types";
import { searchSymptoms, checkForSafetyKeywords } from "@/domains/symptoms";
import { cn } from "@/lib/utils";

interface SymptomsSearchClientProps {
  searchIndex: SymptomSearchIndexEntry[];
  suggestedPrompts: Array<{ text: string; slug: string }>;
}

export function SymptomsSearchClient({
  searchIndex,
  suggestedPrompts,
}: SymptomsSearchClientProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SymptomSearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [showSafetyPanel, setShowSafetyPanel] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);

  // Perform search when query changes
  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      setShowSafetyPanel(false);
      return;
    }

    // Check for safety keywords (local only, no transmission)
    if (checkForSafetyKeywords(query)) {
      setShowSafetyPanel(true);
    } else {
      setShowSafetyPanel(false);
    }

    // Perform search
    const searchResults = searchSymptoms(query, searchIndex, { limit: 6 });
    setResults(searchResults);
    setSelectedIndex(-1);
  }, [query, searchIndex]);

  // Close results when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        resultsRef.current &&
        !resultsRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!isOpen || results.length === 0) {
        if (e.key === "ArrowDown" && query.length > 0) {
          setIsOpen(true);
        }
        return;
      }

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((prev) =>
            prev < results.length - 1 ? prev + 1 : prev
          );
          break;
        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
          break;
        case "Enter":
          e.preventDefault();
          if (selectedIndex >= 0 && results[selectedIndex]) {
            router.push(`/symptoms/${results[selectedIndex].slug}`);
          }
          break;
        case "Escape":
          setIsOpen(false);
          setSelectedIndex(-1);
          break;
      }
    },
    [isOpen, results, selectedIndex, router, query]
  );

  // Handle clear
  const handleClear = () => {
    setQuery("");
    setResults([]);
    setIsOpen(false);
    setShowSafetyPanel(false);
    inputRef.current?.focus();
  };

  return (
    <div className="relative">
      {/* Search Input */}
      <div className="hp-field relative flex h-14 items-center rounded-full border border-separator-opaque bg-surface shadow-control transition-colors focus-within:border-evergreen-600 focus-within:ring-[3px] focus-within:ring-accent/35">
        <Search aria-hidden className="ml-5 h-5 w-5 shrink-0 text-label-tertiary" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="What have you been noticing?"
          aria-label="Describe what you've been noticing"
          className="h-full min-w-0 flex-1 rounded-full bg-transparent px-3 text-[16.5px] text-label-primary placeholder:text-label-tertiary focus:shadow-none! focus:outline-none"
          role="combobox"
          aria-expanded={isOpen && results.length > 0}
          aria-controls="symptom-search-results"
          aria-autocomplete="list"
          aria-activedescendant={
            selectedIndex >= 0 ? `result-${selectedIndex}` : undefined
          }
        />
        {query && (
          <button
            onClick={handleClear}
            className="mr-2 flex h-10 w-10 items-center justify-center rounded-full text-label-tertiary hover:bg-fill-tertiary hover:text-label-secondary"
            aria-label="Clear search"
          >
            <X aria-hidden className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Safety Panel */}
      {showSafetyPanel && (
        <div role="alert" className="mt-4 rounded-[22px] bg-terracotta-50 p-5 ring-1 ring-terracotta-200">
          <div className="flex items-start gap-3">
            <AlertTriangle aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-terracotta-600" />
            <div>
              <p className="font-medium text-label-primary">
                If you&apos;re in crisis or having thoughts of self-harm
              </p>
              <p className="mt-1 text-sm text-label-secondary">
                This tool cannot assess immediate risk. Please reach out for
                support:
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href="tel:988"
                  className="inline-flex min-h-11 items-center rounded-full bg-terracotta-600 px-4 text-[15px] font-semibold text-white hover:bg-terracotta-700"
                >
                  988 Suicide & Crisis Lifeline
                </a>
                <Link
                  href="/resources/support-community/immediate-crisis"
                  className="inline-flex min-h-11 items-center rounded-full bg-surface px-4 text-[15px] font-medium text-label-primary ring-1 ring-terracotta-200 hover:ring-terracotta-300"
                >
                  More crisis resources
                  <ArrowRight aria-hidden className="ml-1 h-4 w-4" />
                </Link>
              </div>
              <p className="mt-3 text-sm text-label-tertiary">
                You can still explore symptom information below.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Search Results */}
      {isOpen && results.length > 0 && (
        <div
          ref={resultsRef}
          id="symptom-search-results"
          role="listbox"
          className="hp-panel-in absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-[22px] border border-separator bg-surface shadow-floating"
        >
          {results.map((result, index) => (
            <Link
              key={result.slug}
              id={`result-${index}`}
              href={`/symptoms/${result.slug}`}
              role="option"
              aria-selected={index === selectedIndex}
              className={cn(
                "flex items-start gap-3 px-5 py-3.5 transition-colors",
                index === selectedIndex ? "bg-evergreen-50" : "hover:bg-ivory"
              )}
              onClick={() => setIsOpen(false)}
            >
              <div className="flex-1">
                <div className="font-medium text-label-primary">
                  {result.name}
                </div>
                <div className="mt-0.5 line-clamp-1 text-sm text-label-secondary">
                  {result.shortDefinition}
                </div>
              </div>
              <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-label-quaternary" />
            </Link>
          ))}
        </div>
      )}

      {/* Empty State */}
      {isOpen && query.length >= 2 && results.length === 0 && !showSafetyPanel && (
        <div
          ref={resultsRef}
          className="hp-panel-in absolute left-0 right-0 z-50 mt-2 rounded-[22px] border border-separator bg-surface px-5 py-6 text-center shadow-floating"
        >
          <p className="text-label-secondary">
            No matching symptoms found for &ldquo;{query}&rdquo;
          </p>
          <p className="mt-1 text-sm text-label-tertiary">
            Try different words, or browse the kinds of experience below
          </p>
        </div>
      )}

      {/* Suggested Prompts */}
      {!query && suggestedPrompts.length > 0 && (
        <div className="mt-5">
          <p className="text-[14px] text-label-tertiary">Or start from how it feels:</p>
          <ul className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
            {suggestedPrompts.map((prompt) => (
              <li key={prompt.slug} className="shrink-0">
                <Link
                  href={`/symptoms/${prompt.slug}`}
                  className="inline-flex min-h-10 items-center rounded-full rounded-bl-md bg-surface px-4 text-[14.5px] text-label-secondary ring-1 ring-separator transition-colors hover:text-evergreen-800 hover:ring-evergreen-300"
                >
                  &ldquo;{prompt.text}&rdquo;
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Screen reader announcement for results count */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {results.length > 0 && (
          <>
            {results.length} result{results.length !== 1 ? "s" : ""} found
          </>
        )}
        {query.length >= 2 && results.length === 0 && "No results found"}
      </div>
    </div>
  );
}
