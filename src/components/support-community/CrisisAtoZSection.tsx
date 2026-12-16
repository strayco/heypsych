"use client";

import React, { useState, useMemo } from "react";
import Script from "next/script";
import { CrisisSearchInput } from "./CrisisSearchInput";
import { CrisisCategoryFilter } from "./CrisisCategoryFilter";
import { CrisisCard } from "./CrisisCard";
import { InternationalToggle } from "./InternationalToggle";
import { useFuzzySearch } from "@/lib/hooks/useFuzzySearch";
import { Pagination } from "@/components/ui/pagination";

interface Hotline {
  id: string;
  name: string;
  summary: string;
  categories?: string[];
  labels: {
    free?: boolean;
    availability?: string;
    focus?: string[];
    verified?: boolean;
  };
  org: {
    name: string;
    url?: string | null;
  };
  coverage: Array<{
    region: string;
    scope: string;
  }>;
  contacts: Array<{
    region: string;
    channels: {
      call?: Array<{ label: string; value: string | null }>;
      text?: Array<{ label: string; value: string | null }>;
      chat?: Array<{ label: string; value: string | null }>;
      tty?: Array<{ label: string; value: string | null }>;
    };
  }>;
  actions: {
    site_url?: string | null;
    chat_url?: string | null;
    text?: string | null;
    tty?: string | null;
  };
  taxonomy: {
    topics?: string[];
    conditions?: string[];
    identities?: string[];
  };
  search: {
    keywords?: string[];
    aka?: string[];
  };
}

interface Props {
  hotlines: Hotline[];
  page?: number;
}

const ITEMS_PER_PAGE = 30;
/** Lines shown on a phone before "Show all". */
const PHONE_FIRST = 6;

// Category labels mapping
const CATEGORY_LABELS: Record<string, string> = {
  'lgbtq+': 'LGBTQ+',
  'veterans': 'Veterans',
  'military': 'Military',
  'domestic-violence': 'Domestic Violence',
  'sexual-assault': 'Sexual Assault',
  'safety': 'Safety & Assault',
  'youth': 'Youth',
  'indigenous': 'Indigenous',
  'bipoc': 'BIPOC',
  'transgender': 'Transgender',
  'accessibility': 'Accessibility',
  'deaf': 'Deaf/HoH',
  'substance-use': 'Substance Use',
  'addiction': 'Addiction',
  'mental-health': 'Mental Health',
  'eating-disorders': 'Eating Disorders',
  'postpartum': 'Postpartum',
  'maternal': 'Maternal',
  'pregnancy': 'Pregnancy',
  'disaster': 'Disaster',
  'trauma': 'Trauma',
  'peer-support': 'Peer Support',
  'family': 'Family',
  'child-abuse': 'Child Abuse',
  'dating-violence': 'Dating Violence',
  'suicide-prevention': 'Suicide Prevention',
  'emotional-support': 'Emotional Support',
  'international': 'International',
};

/**
 * Generate JSON-LD structured data for SEO
 */
function generateJsonLd(hotlines: Hotline[]) {
  const usHotlines = hotlines.filter((h) => !h.coverage.some((c) => c.region === "INTL"));

  const itemListElement = usHotlines.map((hotline, index) => {
    const orgSchema: any = {
      "@type": "Organization",
      "@id": `https://heypsych.com/crisis/${hotline.id}`,
      name: hotline.name,
      url: hotline.actions.site_url || hotline.org.url,
      description: hotline.summary,
    };

    // Add contact points if available
    const callNumbers = hotline.contacts
      .flatMap((c) => c.channels.call || [])
      .filter((c) => c.value);

    if (callNumbers.length > 0) {
      orgSchema.contactPoint = callNumbers.map((call) => ({
        "@type": "ContactPoint",
        telephone: call.value,
        contactType: "Crisis Hotline",
        areaServed: "US",
        availableLanguage: hotline.actions.site_url ? "en" : undefined,
      }));
    }

    return {
      "@type": "ListItem",
      position: index + 1,
      item: orgSchema,
    };
  });

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "A-Z Specialized Crisis Hotlines",
    description:
      "Comprehensive directory of specialized crisis hotlines for LGBTQ+ individuals, veterans, domestic violence survivors, and other specific communities.",
    numberOfItems: usHotlines.length,
    itemListElement,
  };
}

export function CrisisAtoZSection({ hotlines, page = 1 }: Props) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  // Phones show the first few lines until asked for all (or a filter is on).
  const [showAllPhone, setShowAllPhone] = useState(false);
  const narrowed = Boolean(searchQuery.trim() || selectedCategory);
  const jsonLd = useMemo(() => generateJsonLd(hotlines), [hotlines]);

  // Separate US and International hotlines
  const { usHotlines, internationalHotlines } = useMemo(() => {
    const us: Hotline[] = [];
    const intl: Hotline[] = [];

    for (const hotline of hotlines) {
      const isInternational = hotline.coverage.some((c) => c.region === "INTL");
      if (isInternational) {
        intl.push(hotline);
      } else {
        us.push(hotline);
      }
    }

    return { usHotlines: us, internationalHotlines: intl };
  }, [hotlines]);

  // Get available categories with counts
  const categories = useMemo(() => {
    const categoryCounts = new Map<string, number>();

    usHotlines.forEach((hotline) => {
      (hotline.categories || []).forEach((cat) => {
        if (cat !== 'international') {
          categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);
        }
      });
    });

    // Add International category with count
    if (internationalHotlines.length > 0) {
      categoryCounts.set('international', internationalHotlines.length);
    }

    return Array.from(categoryCounts.entries())
      .map(([id, count]) => ({
        id,
        label: CATEGORY_LABELS[id] || id,
        count,
      }))
      .sort((a, b) => b.count - a.count);
  }, [usHotlines, internationalHotlines]);

  // Apply fuzzy search to US hotlines
  const searchFilteredUS = useFuzzySearch(usHotlines, searchQuery);

  // Apply category filter and determine what to show
  const { allFilteredHotlines, showInternationalSection } = useMemo(() => {
    // If "International" category is selected, show only international hotlines
    if (selectedCategory === 'international') {
      const filtered = internationalHotlines.filter((hotline) => {
        if (!searchQuery) return true;
        const searchLower = searchQuery.toLowerCase();
        return (
          hotline.name.toLowerCase().includes(searchLower) ||
          hotline.summary.toLowerCase().includes(searchLower)
        );
      });
      return { allFilteredHotlines: filtered, showInternationalSection: false };
    }

    // Apply specialized category filter (if selected) to US hotlines
    const filtered = selectedCategory
      ? searchFilteredUS.filter((h) => h.categories?.includes(selectedCategory))
      : searchFilteredUS;

    // Show international section only when "All" is selected (no category filter)
    return {
      allFilteredHotlines: filtered,
      showInternationalSection: !selectedCategory && internationalHotlines.length > 0
    };
  }, [searchFilteredUS, internationalHotlines, searchQuery, selectedCategory]);

  // Pagination logic
  const { paginatedHotlines, totalPages } = useMemo(() => {
    const startIndex = (page - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    const paginated = allFilteredHotlines.slice(startIndex, endIndex);
    const total = Math.ceil(allFilteredHotlines.length / ITEMS_PER_PAGE);
    return { paginatedHotlines: paginated, totalPages: total };
  }, [allFilteredHotlines, page]);

  return (
    <>
      {/* JSON-LD Structured Data for SEO */}
      <Script
        id="crisis-hotlines-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <section aria-labelledby="specialized-lines">
        <div className="grid gap-x-12 gap-y-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-end">
          <div>
            <h2 id="specialized-lines" className="hp-title text-[30px] sm:text-[38px]">
              Specialized crisis lines
            </h2>
            <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-label-secondary">
              Find specialized support for specific communities, situations, and needs. All hotlines are free and confidential.
            </p>
          </div>
          <CrisisSearchInput value={searchQuery} onChange={setSearchQuery} resultCount={allFilteredHotlines.length} />
        </div>

        <div className="mt-6">
          <CrisisCategoryFilter categories={categories} selectedCategory={selectedCategory} onSelectCategory={setSelectedCategory} />
        </div>

        {paginatedHotlines.length > 0 ? (
          <>
            <ul className="mt-6 grid gap-3 md:grid-cols-2">
              {paginatedHotlines.map((hotline, index) => (
                <li key={hotline.id} className={!showAllPhone && !narrowed && index >= PHONE_FIRST ? "max-sm:hidden" : ""}>
                  <CrisisCard hotline={hotline} />
                </li>
              ))}
            </ul>
            {!showAllPhone && !narrowed && paginatedHotlines.length > PHONE_FIRST && (
              <button
                type="button"
                onClick={() => setShowAllPhone(true)}
                className="mt-4 flex min-h-12 w-full items-center justify-center rounded-full bg-surface text-[15px] font-semibold text-label-primary ring-1 ring-separator-opaque sm:hidden"
              >
                Show all {paginatedHotlines.length} lines
              </button>
            )}

            {totalPages > 1 && (
              <div className="mt-8">
                <Pagination currentPage={page} totalPages={totalPages} baseUrl="/resources/support-community" tabParam="crisis" />
              </div>
            )}
          </>
        ) : (
          <div className="mt-6 rounded-[22px] bg-ivory px-6 py-10 text-center">
            <p className="text-[17px] font-semibold text-label-primary">No hotlines found</p>
            <p className="mt-1 text-[14.5px] text-label-secondary">
              {searchQuery
                ? `No results for "${searchQuery}". Try different keywords or clear filters.`
                : selectedCategory === "international"
                ? "No international hotlines match your search. Try clearing the search."
                : selectedCategory
                ? "No hotlines in this category. Try selecting a different category."
                : "No hotlines available."}
            </p>
            <p className="mt-4 text-[14.5px] text-label-secondary">
              You can always call or text{" "}
              <a href="tel:988" className="font-semibold text-terracotta-800 underline decoration-terracotta-200 underline-offset-4">
                988
              </a>
              .
            </p>
          </div>
        )}

        {/* International Section - Only show when "All" is selected */}
        {showInternationalSection && (
          <div className="mt-12">
            <h2 className="hp-heading text-[26px] sm:text-[30px]">International support</h2>
            <div className="mt-4">
              <InternationalToggle hotlines={internationalHotlines} />
            </div>
          </div>
        )}
      </section>
    </>
  );
}
