"use client";

import React, { useState, useEffect, ChangeEvent, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Compass, LayoutGrid, List, MapPin, Phone, Search, SlidersHorizontal, Stethoscope, X } from "lucide-react";
import { logger, analytics } from "@/lib/utils/logger";
import { Illustration } from "@/components/illustrations/Illustration";
import { ProviderResult, ProviderSkeleton } from "@/components/care/ProviderResult";

const STATES: [string, string][] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"], ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["FL", "Florida"], ["GA", "Georgia"],
  ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"],
  ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"],
  ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
  ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"], ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
];

const field =
  "h-12 w-full rounded-[14px] border border-separator-opaque bg-surface px-4 text-[16px] text-label-primary placeholder:text-label-tertiary focus:border-evergreen-700 focus:shadow-[0_0_0_4px_rgba(36,97,74,0.12)] focus:outline-none";
const fieldLabel = "mb-1.5 block text-[13px] font-medium text-label-secondary";

// Transform API data to match component expectations
interface TransformedProvider {
  id: string;
  slug: string;
  data: {
    full_name: string;
    first_name: string;
    last_name: string;
    credentials: string;
    specialties: string[];
    address: {
      city: string;
      state: string;
    };
    phone: string | null;
    accepting_new_patients: boolean | null;
    telehealth_available: boolean | null;
    practice_name?: string;
    bio?: string;
  };
}

export default function ProvidersPage() {
  const [providers, setProviders] = useState<TransformedProvider[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [stateFilter, setStateFilter] = useState<string>("");
  const [cityFilter, setCityFilter] = useState<string>("");
  const [zipFilter, setZipFilter] = useState<string>("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  // On a phone the location and specialty fields open from "Filters"; on larger screens they always show.
  const [showFilters, setShowFilters] = useState<boolean>(false);

  // Refs to hold current values for synchronous access
  // These are updated synchronously in onChange handlers to avoid React batching issues
  const stateFilterRef = React.useRef<string>("");
  const cityFilterRef = React.useRef<string>("");
  const zipFilterRef = React.useRef<string>("");

  // Track if we're doing a manual search to prevent duplicate fetches
  const isManualSearchRef = React.useRef<boolean>(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const PROVIDERS_PER_PAGE = 50;

  // Active filters state - stores the filters currently applied
  // Start empty - only load providers after user applies filters
  const [activeFilters, setActiveFilters] = useState<Record<string, string | undefined>>({});
  const [hasSearched, setHasSearched] = useState(false);

  // Fetch providers from API with pagination
  const fetchProviders = useCallback(
    async (page = 1, filters = {}) => {
      const fetchStartTime = Date.now();
      logger.debug("🚀 fetchProviders called with:", { page, filters });

      setIsLoading(true);
      try {
        const offset = (page - 1) * PROVIDERS_PER_PAGE;
        const filteredParams = Object.fromEntries(Object.entries(filters).filter(([_, value]) => value));

        const params = new URLSearchParams({
          limit: PROVIDERS_PER_PAGE.toString(),
          offset: offset.toString(),
          ...filteredParams,
        });

        const url = `/api/providers/search?${params}`;
        logger.debug("📡 Fetching URL:", url);

        const response = await fetch(url);

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        logger.debug("📦 API Response:", {
          providersCount: data.providers?.length || 0,
          totalCount: data.totalCount,
          error: data.error,
          timeout: data.timeout,
          message: data.message,
        });

        // Check for timeout (API returns 200 with timeout flag for better UX)
        if (data.timeout) {
          logger.warn("Search timed out or no results found", { message: data.message });
          setProviders([]);
          setTotalCount(0);
          // Don't show alert for timeouts - just display "no results" message
          // The UI will show the "No psychiatrists found" card
          return;
        }

        // Check for API-level errors (other errors)
        if (data.error) {
          logger.error("API returned error:", null, { error: data.error });
          // Show alert for actual errors, not timeouts
          alert("Search failed. Please try again or use different filters.");
          setProviders([]);
          setTotalCount(0);
          return;
        }

        // Check if providers array exists and has data
        if (!data.providers || !Array.isArray(data.providers)) {
          logger.error("Invalid API response structure", null, { data });
          setProviders([]);
          setTotalCount(0);
          return;
        }

        // Transform API response to match component's expected format
        const transformedProviders: TransformedProvider[] = data.providers.map((p: any) => ({
          id: p.slug,
          slug: p.slug,
          data: {
            full_name: `${p.name?.first || ""} ${p.name?.last || ""}`.trim(),
            first_name: p.name?.first || "",
            last_name: p.name?.last || "",
            credentials: p.name?.credential || "",
            specialties: p.specialties || ["general_psychiatry"],
            address: {
              city: p.business?.practiceAddress?.city || "",
              state: p.business?.practiceAddress?.state || "",
            },
            phone: p.business?.phone || null,
            accepting_new_patients: null, // Not available from NPPES
            telehealth_available: null, // Not available from NPPES
            practice_name: p.business?.practiceAddress?.city
              ? `Practice in ${p.business.practiceAddress.city}`
              : undefined,
            bio: undefined,
          },
        }));

        setProviders(transformedProviders);
        setTotalCount(data.totalCount || 0);

        const loadTime = Date.now() - fetchStartTime;
        logger.debug("✅ Set providers:", transformedProviders.length, "Total count:", data.totalCount);

        // Track search analytics
        analytics.trackSearch({
          filters: filteredParams,
          resultsCount: data.totalCount || 0,
          loadTimeMs: loadTime,
        });
      } catch (error) {
        logger.error("Failed to fetch providers", error);
        setProviders([]);
        setTotalCount(0);
      } finally {
        setIsLoading(false);
      }
    },
    [PROVIDERS_PER_PAGE]
  );

  // Fetch providers when page or activeFilters change (including initial mount)
  // Skip if this is a manual search (handleSearch already called fetchProviders)
  useEffect(() => {
    logger.debug("⚡ useEffect triggered:", {
      hasSearched,
      isManualSearch: isManualSearchRef.current,
      currentPage,
      activeFilters,
    });

    if (hasSearched && !isManualSearchRef.current) {
      logger.debug("🔄 useEffect calling fetchProviders");
      fetchProviders(currentPage, activeFilters);
    } else {
      logger.debug("⏭️ useEffect skipped fetch");
    }
    // Reset the manual search flag after the effect runs
    isManualSearchRef.current = false;
  }, [currentPage, activeFilters, fetchProviders, hasSearched]);

  // Handle manual search (for Enter key or Search button)
  const handleSearch = useCallback(() => {
    // Use refs for synchronous reads to avoid React batching issues
    // This ensures we always get the latest values even if state updates are batched
    const filters = {
      q: searchQuery.trim() || undefined,
      state: stateFilterRef.current.trim() || undefined,
      city: cityFilterRef.current.trim() || undefined,
      zip: zipFilterRef.current.trim() || undefined,
      specialization: selectedSpecialties.length > 0 ? selectedSpecialties.join(",") : undefined,
    };

    logger.debug("🔍 Applying filters:", filters);

    // Track filter usage
    if (filters.state) analytics.trackFilterUsage("state", filters.state);
    if (filters.city) analytics.trackFilterUsage("city", filters.city);
    if (filters.specialization) analytics.trackFilterUsage("specialization", filters.specialization);

    // Set flag to prevent useEffect from also fetching
    isManualSearchRef.current = true;

    // Update state for UI consistency
    setActiveFilters(filters);
    setHasSearched(true);
    setCurrentPage(1);

    // Call fetchProviders directly with the filters to avoid React batching delays
    // This ensures the fetch happens immediately with the correct filter values
    fetchProviders(1, filters);
  }, [searchQuery, selectedSpecialties, fetchProviders]);

  // Handle search input change
  const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };

  // Handle Enter key press for immediate search
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSearch();
    }
  };

  // Always show all available specialty options (excluding general_psychiatry since all are general at minimum)
  const allAvailableSpecialties = [
    "child_adolescent",
    "forensic",
    "addiction",
    "geriatric",
  ].sort();

  // Specialty display names
  const specialtyNames: Record<string, string> = {
    general_psychiatry: "General Psychiatry",
    child_adolescent: "Child/Adolescent",
    forensic: "Forensic Psychiatry",
    addiction: "Addiction Psychiatry",
    geriatric: "Geriatric Psychiatry",
    depression: "Depression",
    anxiety: "Anxiety Disorders",
    adhd: "ADHD",
    bipolar: "Bipolar Disorder",
    trauma: "Trauma/PTSD",
    eating_disorders: "Eating Disorders",
    psychotic_disorders: "Psychotic Disorders",
    psychiatry: "General Psychiatry",
  };

  // All filtering is now done server-side - just use providers as-is
  const filteredProviders = providers || [];

  const clearFilters = () => {
    setSelectedSpecialties([]);
    setSearchQuery("");
    setStateFilter("");
    setCityFilter("");
    setZipFilter("");
    // Clear refs synchronously
    stateFilterRef.current = "";
    cityFilterRef.current = "";
    zipFilterRef.current = "";
    setActiveFilters({});
    setHasSearched(false);
    setProviders([]);
    setTotalCount(0);
    setCurrentPage(1);
  };

  // "Try a wider area": keep the state, drop city and ZIP, and search again.
  const widenSearch = () => {
    setCityFilter("");
    setZipFilter("");
    cityFilterRef.current = "";
    zipFilterRef.current = "";
    handleSearch();
  };

  const toggleSpecialty = (specialty: string) =>
    setSelectedSpecialties((prev) => (prev.includes(specialty) ? prev.filter((s) => s !== specialty) : [...prev, specialty]));

  const activeFiltersCount = [
    selectedSpecialties.length > 0,
    searchQuery.length > 0,
    stateFilter.length > 0,
    cityFilter.length > 0,
    zipFilter.length > 0,
  ].filter(Boolean).length;

  const pageCount = Math.ceil(totalCount / PROVIDERS_PER_PAGE);
  const chip = (on: boolean) =>
    `inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
      on ? "bg-evergreen-800 text-white" : "bg-surface text-label-primary ring-1 ring-separator hover:ring-label-tertiary"
    }`;
  const removable =
    "inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-surface pl-3 pr-2 text-[13.5px] text-label-primary ring-1 ring-separator hover:ring-label-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSearch();
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      {/* Opening and search ------------------------------------------------- */}
      <section className="mx-auto max-w-[1320px] px-5 pb-8 pt-8 sm:px-8 sm:pt-12 lg:pt-14">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.75fr)] lg:gap-14">
          <div>
            <h1 className="hp-title hp-rise text-[42px] sm:text-[56px] lg:text-[64px]">Find a psychiatrist</h1>
            <p className="hp-lede hp-rise mt-4 max-w-[40rem] [animation-delay:60ms]">
              Psychiatrists are medical doctors who can diagnose, prescribe medication, and provide ongoing mental health care. Search by name, location, or specialty.
            </p>
            <p className="mt-4 flex items-center gap-2 text-[14px] text-label-secondary">
              <Phone aria-hidden className="h-4 w-4 shrink-0 text-terracotta-600" />
              <span>
                Need help right now?{" "}
                <a href="tel:988" className="font-semibold text-terracotta-800 underline decoration-terracotta-300 underline-offset-4 hover:decoration-terracotta-700">
                  Call or text 988
                </a>{" "}
                in the US, any time.
              </span>
            </p>
          </div>
          <div className="relative hidden aspect-[16/10] overflow-hidden rounded-[30px] bg-terracotta-50 lg:block">
            <Illustration id="find-care" priority className="h-full w-full object-cover object-[64%_50%]" sizes="(min-width: 1024px) 460px, 0px" />
          </div>
        </div>

        <form
          role="search"
          aria-label="Search the psychiatrist directory"
          onSubmit={(e) => {
            e.preventDefault();
            setShowFilters(false);
            handleSearch();
          }}
          className="mt-8 rounded-[28px] bg-white p-4 shadow-elevated ring-1 ring-separator sm:p-6"
        >
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,0.6fr)_auto] lg:items-end">
            <div>
              <label htmlFor="name-search" className={fieldLabel}>
                Name
              </label>
              <div className="relative">
                <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-label-tertiary" />
                <input id="name-search" type="text" placeholder="Search by name" value={searchQuery} onChange={handleSearchChange} onKeyDown={handleSearchKeyDown} className={`${field} pl-11`} />
              </div>
            </div>
            <div className={`${showFilters ? "grid" : "hidden"} gap-3 sm:grid sm:grid-cols-3 lg:contents`}>
              <div>
                <label htmlFor="state-filter" className={fieldLabel}>
                  State
                </label>
                <select
                  id="state-filter"
                  value={stateFilter}
                  onChange={(e) => {
                    const newState = e.target.value;
                    logger.debug("📍 State filter changed to:", newState);
                    setStateFilter(newState);
                    stateFilterRef.current = newState; // Update ref synchronously
                  }}
                  onKeyDown={onEnter}
                  className={field}
                >
                  <option value="">All states</option>
                  {STATES.map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="city-filter" className={fieldLabel}>
                  City
                </label>
                <input
                  id="city-filter"
                  type="text"
                  placeholder="City"
                  value={cityFilter}
                  onChange={(e) => {
                    setCityFilter(e.target.value);
                    cityFilterRef.current = e.target.value; // Update ref synchronously
                  }}
                  className={field}
                />
              </div>
              <div>
                <label htmlFor="zip-filter" className={fieldLabel}>
                  ZIP code
                </label>
                <input
                  id="zip-filter"
                  type="text"
                  inputMode="numeric"
                  placeholder="5 digits"
                  value={zipFilter}
                  onChange={(e) => {
                    // Only allow digits
                    const value = e.target.value.replace(/\D/g, "");
                    setZipFilter(value);
                    zipFilterRef.current = value; // Update ref synchronously
                  }}
                  maxLength={5}
                  className={field}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                aria-expanded={showFilters}
                className="inline-flex h-12 items-center gap-2 rounded-[14px] bg-surface px-4 text-[15px] font-medium text-label-primary ring-1 ring-separator-opaque sm:hidden"
              >
                <SlidersHorizontal aria-hidden className="h-4 w-4" />
                Filters{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ""}
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-[14px] bg-evergreen-700 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-60 lg:flex-none"
              >
                <Search aria-hidden className="h-4 w-4" />
                {isLoading ? "Searching…" : "Search"}
              </button>
            </div>
          </div>

          <div className={`${showFilters ? "flex" : "hidden"} mt-4 flex-wrap items-center gap-2 border-t border-separator pt-4 sm:flex`} role="group" aria-label="Specialties">
            <span className="mr-1 text-[13px] font-medium text-label-secondary">Specialty</span>
            {allAvailableSpecialties.map((specialty) => (
              <button key={specialty} type="button" aria-pressed={selectedSpecialties.includes(specialty)} onClick={() => toggleSpecialty(specialty)} className={chip(selectedSpecialties.includes(specialty))}>
                {specialtyNames[specialty] || specialty}
              </button>
            ))}
            {activeFiltersCount > 0 && (
              <button type="button" onClick={clearFilters} className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-[14px] text-label-secondary hover:text-label-primary">
                <X aria-hidden className="h-4 w-4" />
                Clear all ({activeFiltersCount})
              </button>
            )}
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-label-tertiary">
            Listings come from the national provider registry (NPPES). Check insurance, availability, and telehealth directly with each practice.
          </p>
        </form>
      </section>

      <div className="mx-auto max-w-[1320px] px-5 pb-24 sm:px-8">
        {/* Results summary */}
        {hasSearched && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3" aria-live="polite">
            <p className="text-[15px] text-label-secondary">
              {isLoading ? (
                "Searching the registry…"
              ) : totalCount > 0 ? (
                <>
                  Showing{" "}
                  <span className="font-semibold text-label-primary">
                    {(currentPage - 1) * PROVIDERS_PER_PAGE + 1}–{Math.min(currentPage * PROVIDERS_PER_PAGE, totalCount)}
                  </span>{" "}
                  of <span className="font-semibold text-label-primary">{totalCount.toLocaleString()}</span> psychiatrists
                </>
              ) : (
                "No matches"
              )}
            </p>
            <div className="hidden items-center gap-1 rounded-full bg-fill-quaternary p-1 sm:flex" role="group" aria-label="Layout">
              <button type="button" aria-pressed={viewMode === "grid"} aria-label="Show as a grid" onClick={() => setViewMode("grid")} className={`inline-flex h-9 w-10 items-center justify-center rounded-full ${viewMode === "grid" ? "bg-surface text-label-primary shadow-subtle" : "text-label-secondary"}`}>
                <LayoutGrid aria-hidden className="h-4 w-4" />
              </button>
              <button type="button" aria-pressed={viewMode === "list"} aria-label="Show as a list" onClick={() => setViewMode("list")} className={`inline-flex h-9 w-10 items-center justify-center rounded-full ${viewMode === "list" ? "bg-surface text-label-primary shadow-subtle" : "text-label-secondary"}`}>
                <List aria-hidden className="h-4 w-4" />
              </button>
            </div>
            {activeFiltersCount > 0 && (
              <div className="flex w-full flex-wrap items-center gap-2">
                <span className="text-[13px] text-label-tertiary">Your search:</span>
                {searchQuery && (
                  <button type="button" className={removable} onClick={() => setSearchQuery("")} aria-label={`Remove name: ${searchQuery}`}>
                    “{searchQuery}” <X aria-hidden className="h-3.5 w-3.5" />
                  </button>
                )}
                {stateFilter && (
                  <button type="button" className={removable} aria-label={`Remove state: ${stateFilter}`} onClick={() => { setStateFilter(""); stateFilterRef.current = ""; }}>
                    <MapPin aria-hidden className="h-3.5 w-3.5" /> {stateFilter} <X aria-hidden className="h-3.5 w-3.5" />
                  </button>
                )}
                {cityFilter && (
                  <button type="button" className={removable} aria-label={`Remove city: ${cityFilter}`} onClick={() => { setCityFilter(""); cityFilterRef.current = ""; }}>
                    <MapPin aria-hidden className="h-3.5 w-3.5" /> {cityFilter} <X aria-hidden className="h-3.5 w-3.5" />
                  </button>
                )}
                {zipFilter && (
                  <button type="button" className={removable} aria-label={`Remove ZIP: ${zipFilter}`} onClick={() => { setZipFilter(""); zipFilterRef.current = ""; }}>
                    ZIP {zipFilter} <X aria-hidden className="h-3.5 w-3.5" />
                  </button>
                )}
                {selectedSpecialties.map((specialty) => (
                  <button key={specialty} type="button" className={removable} aria-label={`Remove specialty: ${specialtyNames[specialty]}`} onClick={() => setSelectedSpecialties((prev) => prev.filter((s) => s !== specialty))}>
                    {specialtyNames[specialty]} <X aria-hidden className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Results */}
        {!hasSearched ? (
          <div className="grid gap-3 lg:grid-cols-3">
            <div className="flex flex-col rounded-[26px] bg-evergreen-800 p-6 text-white sm:p-7 lg:col-span-1">
              <Stethoscope aria-hidden className="h-6 w-6 text-botanical-200" />
              <h2 className="hp-heading mt-4 text-[26px] text-white">Search the whole registry</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-white/80">Every psychiatrist listed in NPPES, or narrow it by state, city, ZIP or specialty above.</p>
              <button
                type="button"
                onClick={handleSearch}
                className="mt-6 inline-flex min-h-[48px] w-fit items-center gap-2 rounded-full bg-surface px-5 text-[15px] font-semibold text-evergreen-800 hover:bg-botanical-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-evergreen-800"
              >
                Search all psychiatrists <ArrowRight aria-hidden className="h-4 w-4" />
              </button>
            </div>
            <Link href="/tools/online-psychiatry" className="group flex flex-col rounded-[26px] bg-terracotta-50 p-6 ring-1 ring-transparent transition-shadow hover:ring-terracotta-200 sm:p-7">
              <Phone aria-hidden className="h-6 w-6 text-terracotta-600" />
              <h2 className="hp-heading mt-4 text-[24px]">Prefer to be seen online?</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">Online psychiatry services compared on cost, insurance and what they treat.</p>
              <span className="mt-auto inline-flex items-center gap-1 pt-5 text-[15px] font-medium text-terracotta-800 group-hover:underline">
                Online psychiatry <ArrowRight aria-hidden className="h-4 w-4" />
              </span>
            </Link>
            <Link href="/find-support" className="group flex flex-col rounded-[26px] bg-ivory p-6 ring-1 ring-transparent transition-shadow hover:ring-separator-opaque sm:p-7">
              <Compass aria-hidden className="h-6 w-6 text-label-secondary" />
              <h2 className="hp-heading mt-4 text-[24px]">Not sure a psychiatrist is the right first step?</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-label-secondary">A guided start, in plain language, for you or someone you care about.</p>
              <span className="mt-auto inline-flex items-center gap-1 pt-5 text-[15px] font-medium text-evergreen-700 group-hover:underline">
                Find support <ArrowRight aria-hidden className="h-4 w-4" />
              </span>
            </Link>
          </div>
        ) : isLoading ? (
          <div className={viewMode === "grid" ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3" : "space-y-3"} aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <ProviderSkeleton key={i} />
            ))}
            <span className="sr-only">Searching the registry</span>
          </div>
        ) : filteredProviders.length === 0 ? (
          <div className="rounded-[26px] bg-white p-6 ring-1 ring-separator sm:p-8">
            <h2 className="hp-heading text-[26px]">No psychiatrists found</h2>
            <p className="mt-2 text-[15.5px] text-label-secondary">We couldn&apos;t find any psychiatrists matching your search.</p>
            <ul className="mt-4 space-y-1.5 text-[15px] text-label-secondary">
              <li>Search by state only, instead of a city or ZIP code.</li>
              <li>Clear some filters to widen your search.</li>
              <li>Check the spelling of the city, or try a nearby one.</li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" onClick={clearFilters} className="inline-flex min-h-[44px] items-center rounded-full bg-surface px-5 text-[15px] font-medium text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary">
                Clear all filters
              </button>
              {(cityFilter || zipFilter) && (
                <button type="button" onClick={widenSearch} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-evergreen-700 px-5 text-[15px] font-semibold text-white hover:bg-evergreen-800">
                  <MapPin aria-hidden className="h-4 w-4" /> Try a wider area
                </button>
              )}
            </div>
          </div>
        ) : (
          <ul className={viewMode === "grid" ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3" : "space-y-3"}>
            {filteredProviders.map((provider) => (
              <li key={provider.id}>
                <ProviderResult
                  provider={{
                    slug: provider.slug,
                    name: provider.data.full_name,
                    credentials: provider.data.credentials,
                    specialties: provider.data.specialties,
                    city: provider.data.address.city,
                    state: provider.data.address.state,
                    phone: provider.data.phone,
                  }}
                  layout={viewMode}
                  specialtyLabel={(k) => specialtyNames[k] || k.replace(/^Psychiatry & Neurology, /, "").replace(/_/g, " ")}
                  onCall={() => analytics.trackContact(provider.slug, "phone")}
                  onOpen={() => analytics.trackProfileView(provider.slug)}
                />
              </li>
            ))}
          </ul>
        )}

        {/* Pagination */}
        {hasSearched && totalCount > PROVIDERS_PER_PAGE && (
          <nav aria-label="Pages of results" className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={currentPage === 1 || isLoading}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface px-4 text-[15px] font-medium text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary disabled:opacity-40"
            >
              <ArrowLeft aria-hidden className="h-4 w-4" /> Previous
            </button>
            <span className="px-2 text-[14.5px] text-label-secondary">
              Page {currentPage} of {pageCount} · {totalCount.toLocaleString()} psychiatrists
            </span>
            <button
              type="button"
              disabled={currentPage >= pageCount || isLoading}
              onClick={() => setCurrentPage((p) => p + 1)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface px-4 text-[15px] font-medium text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary disabled:opacity-40"
            >
              Next <ArrowRight aria-hidden className="h-4 w-4" />
            </button>
          </nav>
        )}

        {/* When the right person isn't here */}
        {providers && providers.length > 0 && (
          <aside className="mt-12 flex flex-col gap-4 rounded-[26px] bg-ivory p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div>
              <h2 className="hp-heading text-[24px]">Can&apos;t find the right psychiatrist?</h2>
              <p className="mt-1.5 max-w-[40rem] text-[15px] text-label-secondary">Try a wider area, or start from what you need and we&apos;ll show other ways to get care.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {(cityFilter || zipFilter) && (
                <button type="button" onClick={widenSearch} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-surface px-5 text-[15px] font-medium text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary">
                  <MapPin aria-hidden className="h-4 w-4" /> Try a wider area
                </button>
              )}
              <Link href="/find-support" className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-evergreen-700 px-5 text-[15px] font-semibold text-white hover:bg-evergreen-800">
                Get help finding care <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
