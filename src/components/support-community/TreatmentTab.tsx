import React, { useState, useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { Pagination } from "@/components/ui/pagination";
import type { Resource } from "@/lib/types/support-community";
import { ResourceCard } from "./ResourceCard";
import { matchesQuery } from "@/lib/utils/search";

interface Props {
  resources: Resource[];
  page?: number;
}

const ITEMS_PER_PAGE = 30;

export function TreatmentTab({ resources, page = 1 }: Props) {
  const [searchQuery, setSearchQuery] = useState("");

  const { filteredResources, totalResources } = useMemo(() => {
    const filtered = resources.filter((r) => matchesQuery(r, searchQuery));
    return { filteredResources: filtered, totalResources: filtered.length };
  }, [resources, searchQuery]);

  // Pagination logic
  const { paginatedResources, totalPages } = useMemo(() => {
    const startIndex = (page - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    const paginated = filteredResources.slice(startIndex, endIndex);
    const total = Math.ceil(filteredResources.length / ITEMS_PER_PAGE);
    return { paginatedResources: paginated, totalPages: total };
  }, [filteredResources, page]);

  const groupedResources = useMemo(() => {
    const groups: Record<string, Resource[]> = {};
    paginatedResources.forEach((resource) => {
      const category = resource.category || "Other";
      if (!groups[category]) groups[category] = [];
      groups[category].push(resource);
    });
    return groups;
  }, [paginatedResources]);

  return (
    <section aria-labelledby="treatment-title">
      <div className="grid gap-x-12 gap-y-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-end">
        <div>
          <h2 id="treatment-title" className="hp-title text-[30px] sm:text-[38px]">
            Professional treatment resources
          </h2>
          <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-label-secondary">
            Search directories, find treatment centers, and connect with professional care providers.
          </p>
        </div>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-label-tertiary" />
          <input
            type="search"
            placeholder="Search treatment resources and directories"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoComplete="off"
            aria-label="Search treatment resources and directories"
            className="h-12 w-full rounded-full border border-separator-opaque bg-surface pl-[3.25rem] pr-5 text-[16px] text-label-primary shadow-control placeholder:text-label-tertiary focus:border-evergreen-600 focus:outline-none"
          />
        </div>
      </div>

      <Link
        href="/psychiatrists"
        className="group mt-6 flex items-center justify-between gap-4 rounded-[22px] bg-evergreen-50 px-5 py-4 ring-1 ring-evergreen-100 transition-colors hover:bg-evergreen-100 sm:px-6"
      >
        <span>
          <span className="block text-[16px] font-semibold text-label-primary">Find a psychiatrist on HeyPsych</span>
          <span className="mt-0.5 block text-[14px] text-label-secondary">Search a directory of psychiatrists.</span>
        </span>
        <ArrowRight aria-hidden className="h-5 w-5 shrink-0 text-evergreen-700 transition-transform group-hover:translate-x-0.5" />
      </Link>

      {/* Grouped Resources */}
      {Object.entries(groupedResources).map(([category, categoryResources]) => (
        <div key={category} className="mt-10">
          <h3 className="hp-heading text-[24px] sm:text-[26px]">{category}</h3>
          <ul className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {categoryResources.map((resource) => (
              <li key={resource.id}>
                <ResourceCard resource={resource} />
              </li>
            ))}
          </ul>
        </div>
      ))}

      {Object.keys(groupedResources).length === 0 && searchQuery && (
        <div className="mt-6 rounded-[22px] bg-ivory px-6 py-10 text-center">
          <p className="text-[15px] text-label-secondary">No results found for &ldquo;{searchQuery}&rdquo;</p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-8">
          <Pagination currentPage={page} totalPages={totalPages} baseUrl="/resources/support-community" tabParam="treatment" />
        </div>
      )}
    </section>
  );
}
